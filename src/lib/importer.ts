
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
        const text = await response.text();
        throw new Error(`Received non-JSON response from ${url}: ${text}`);
    }
}

function parseM3u(playlistContent: string, playlistId: string): ContentItem[] {
  const result = parse(playlistContent);
  const videoExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'];

  if (!result || !Array.isArray(result.items)) {
    throw new Error('Failed to parse M3U playlist. The format may be invalid.');
  }

  return result.items.map((item, index) => {
    let type: 'tv' | 'movie' | 'show' = 'tv';
    const groupTitle = item.group?.title?.toLowerCase() || '';
    const url = (item.url || '').toLowerCase();
    const name = item.name || '';

    // 1. Check group title first, as it's often the most reliable indicator.
    if (groupTitle.includes('movie') || groupTitle.includes('vod')) {
        type = 'movie';
    } else if (groupTitle.includes('series') || groupTitle.includes('show')) {
        type = 'show';
    } else {
        // 2. If group title is not decisive, check for video file extensions in the URL.
        const hasVideoExtension = videoExtensions.some(ext => url.endsWith(ext));
        if (hasVideoExtension) {
            // Check for season/episode patterns (e.g., S01E01, 1x01) to identify shows.
            if (/[Ss]\d{1,2}[Ee]\d{1,2}|\d{1,2}[xX]\d{1,2}/.test(name)) {
                type = 'show';
            } else {
                type = 'movie'; // Assume movie if it has a video extension but no show pattern.
            }
        }
        // 3. If no extension, it's most likely a live TV stream, so we stick with the 'tv' default.
    }
    
    return {
      id: `${playlistId}_${item.tvg?.id || item.url || index}`,
      playlistId: playlistId,
      type: type,
      title: item.name || 'Untitled',
      description: item.name || 'No description available.',
      posterUrl: item.tvg?.logo || `https://picsum.photos/seed/${playlistId}${index}/400/600`,
      groupId: null,
      originalGroupTitle: item.group?.title || 'Uncategorized',
    };
  });
}

async function getXtreamContent(playlist: PlaylistSource, signal?: AbortSignal): Promise<ContentItem[]> {
  if (!playlist.host || !playlist.username || !playlist.password) {
    throw new Error('Missing Xtream Codes credentials');
  }
  const baseUrl = `${playlist.host}/player_api.php?username=${playlist.username}&password=${playlist.password}`;

  // Fetch categories first
  const liveCategories = await fetchJson<any[]>(`${baseUrl}&action=get_live_categories`, { signal }) || [];
  const vodCategories = await fetchJson<any[]>(`${baseUrl}&action=get_vod_categories`, { signal }) || [];
  const seriesCategories = await fetchJson<any[]>(`${baseUrl}&action=get_series_categories`, { signal }) || [];

  const liveCategoryMap = new Map(liveCategories.map(c => [c.category_id, c.category_name]));
  const vodCategoryMap = new Map(vodCategories.map(c => [c.category_id, c.category_name]));
  const seriesCategoryMap = new Map(seriesCategories.map(c => [c.category_id, c.category_name]));

  const liveStreams = await fetchJson<any[]>(`${baseUrl}&action=get_live_streams`, { signal });
  const channels: ContentItem[] = (liveStreams || []).map(item => ({
    id: `${playlist.id}_${item.stream_id}`,
    playlistId: playlist.id,
    type: 'tv',
    title: item.name,
    description: item.name,
    posterUrl: item.stream_icon || `https://picsum.photos/seed/${playlist.id}${item.stream_id}/400/300`,
    groupId: null,
    originalGroupTitle: liveCategoryMap.get(item.category_id) || 'Uncategorized',
  }));

  const vodStreams = await fetchJson<any[]>(`${baseUrl}&action=get_vod_streams`, { signal });
  const movies: ContentItem[] = (vodStreams || []).map(item => ({
    id: `${playlist.id}_${item.stream_id}`,
    playlistId: playlist.id,
    type: 'movie',
    title: item.name,
    description: item.name,
    posterUrl: item.stream_icon || `https://picsum.photos/seed/${playlist.id}${item.stream_id}/400/600`,
    groupId: null,
    originalGroupTitle: vodCategoryMap.get(item.category_id) || 'Uncategorized',
  }));

  const seriesStreams = await fetchJson<any[]>(`${baseUrl}&action=get_series`, { signal });
  const shows: ContentItem[] = (seriesStreams || []).map(item => ({
    id: `${playlist.id}_${item.series_id}`,
    playlistId: playlist.id,
    type: 'show',
    title: item.name,
    description: item.name,
    posterUrl: item.cover || `https://picsum.photos/seed/${playlist.id}${item.series_id}/400/600`,
    groupId: null,
    originalGroupTitle: seriesCategoryMap.get(item.category_id) || 'Uncategorized',
  }));
  
  return [...channels, ...movies, ...shows];
}

export async function importPlaylist(playlist: PlaylistSource, signal?: AbortSignal): Promise<{
  success: boolean;
  error?: string;
  content?: ContentItem[];
}> {
  try {
    let content: ContentItem[] = [];

    if (playlist.type === 'm3u' && playlist.url) {
      const m3uContent = await fetchData(playlist.url, { signal });
      content = parseM3u(m3uContent, playlist.id);
    } else if (playlist.type === 'xtream') {
      content = await getXtreamContent(playlist, signal);
    } else {
      throw new Error('Invalid playlist type or missing URL/credentials.');
    }
    
    if (content.length === 0) {
      return { success: false, error: 'Playlist is empty or could not be parsed.' };
    }

    return { success: true, content };
  } catch (error: any) {
    console.error(`Import failed for playlist ${playlist.id}:`, error);
    // Rethrow abort errors so they can be caught by the caller
    if (error.name === 'AbortError' || error.message === 'Cancelled') {
        throw error;
    }
    return { success: false, error: error.message || 'An unknown error occurred during import.' };
  }
}
