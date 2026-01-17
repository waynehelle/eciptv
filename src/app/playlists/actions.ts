'use server';

import { parse } from 'iptv-playlist-parser';
import type { PlaylistSource, ContentItem } from '@/lib/types';

async function fetchData(url: string, options: RequestInit = {}): Promise<string> {
  const response = await fetch(url, { cache: 'no-store', ...options });
  if (!response.ok) {
    throw new Error(`Failed to fetch data from ${url}. Status: ${response.status}`);
  }
  return response.text();
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(url, { cache: 'no-store', ...options });
    if (!response.ok) {
      throw new Error(`Failed to fetch JSON from ${url}. Status: ${response.status}`);
    }
    // Some Xtream APIs return non-json for errors, so we check content-type
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") !== -1) {
        return response.json();
    } else {
        throw new Error(`Received non-JSON response from ${url}`);
    }
}

function parseM3u(playlistContent: string, playlistId: string): ContentItem[] {
  const result = parse(playlistContent);
  return result.items.map((item, index) => {
    let type: 'tv' | 'movie' | 'show' = 'tv';
    const groupTitle = item.group.title?.toLowerCase() || '';
    if (groupTitle.includes('movie')) {
        type = 'movie';
    } else if (groupTitle.includes('series') || groupTitle.includes('show')) {
        type = 'show';
    }
    
    return {
      id: `${playlistId}_${item.tvg.id || item.url || index}`,
      playlistId: playlistId,
      type: type,
      title: item.name || 'Untitled',
      description: item.name || 'No description available.',
      posterUrl: item.tvg.logo || `https://picsum.photos/seed/${playlistId}${index}/400/600`,
      groupId: null,
    };
  });
}

async function getXtreamContent(playlist: PlaylistSource): Promise<ContentItem[]> {
  if (!playlist.host || !playlist.username || !playlist.password) {
    throw new Error('Missing Xtream Codes credentials');
  }
  const baseUrl = `${playlist.host}/player_api.php?username=${playlist.username}&password=${playlist.password}`;

  const liveStreams = await fetchJson<any[]>(`${baseUrl}&action=get_live_streams`);
  const channels: ContentItem[] = (liveStreams || []).map(item => ({
    id: `${playlist.id}_${item.stream_id}`,
    playlistId: playlist.id,
    type: 'tv',
    title: item.name,
    description: item.name,
    posterUrl: item.stream_icon || `https://picsum.photos/seed/${playlist.id}${item.stream_id}/400/300`,
    groupId: null,
  }));

  const vodStreams = await fetchJson<any[]>(`${baseUrl}&action=get_vod_streams`);
  const movies: ContentItem[] = (vodStreams || []).map(item => ({
    id: `${playlist.id}_${item.stream_id}`,
    playlistId: playlist.id,
    type: 'movie',
    title: item.name,
    description: item.name,
    posterUrl: item.stream_icon || `https://picsum.photos/seed/${playlist.id}${item.stream_id}/400/600`,
    groupId: null,
  }));

  const seriesStreams = await fetchJson<any[]>(`${baseUrl}&action=get_series`);
  const shows: ContentItem[] = (seriesStreams || []).map(item => ({
    id: `${playlist.id}_${item.series_id}`,
    playlistId: playlist.id,
    type: 'show',
    title: item.name,
    description: item.name,
    posterUrl: item.cover || `https://picsum.photos/seed/${playlist.id}${item.series_id}/400/600`,
    groupId: null,
  }));
  
  return [...channels, ...movies, ...shows];
}

export async function importPlaylist(playlist: PlaylistSource): Promise<{
  success: boolean;
  error?: string;
  content?: ContentItem[];
}> {
  try {
    let content: ContentItem[] = [];

    if (playlist.type === 'm3u' && playlist.url) {
      const m3uContent = await fetchData(playlist.url);
      content = parseM3u(m3uContent, playlist.id);
    } else if (playlist.type === 'xtream') {
      content = await getXtreamContent(playlist);
    } else {
      throw new Error('Invalid playlist type or missing URL/credentials.');
    }
    
    if (content.length === 0) {
      return { success: false, error: 'Playlist is empty or could not be parsed.' };
    }

    return { success: true, content };
  } catch (error: any) {
    console.error(`Import failed for playlist ${playlist.id}:`, error);
    return { success: false, error: error.message || 'An unknown error occurred during import.' };
  }
}
