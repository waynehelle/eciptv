
import { parse } from 'iptv-playlist-parser';
import type { PlaylistSource, ContentItem } from '@/lib/types';
import { PlaceHolderImages } from './placeholder-images';

function isValidHttpUrl(string: string | undefined | null): boolean {
    if (!string) return false;
    let url;
    try {
        url = new URL(string);
    } catch (_) {
        return false;
    }
    return url.protocol === 'http:' || url.protocol === 'https:';
}

const getPlaceholder = (type: 'tv' | 'movie' | 'show', seed: string): string => {
    let candidates: {id: string, imageUrl: string}[];
    if (type === 'tv') {
        candidates = PlaceHolderImages.filter(p => p.id.startsWith('channel-'));
    } else if (type === 'movie') {
        candidates = PlaceHolderImages.filter(p => p.id.startsWith('movie-'));
    } else { // show
        candidates = PlaceHolderImages.filter(p => p.id.startsWith('show-'));
    }

    if (candidates.length === 0) {
        // Fallback if no specific placeholders are found
        return `https://picsum.photos/seed/${seed}/400/600`;
    }
    
    // Simple hash function to deterministically pick an image based on the seed
    const hashCode = (s: string) => s.split('').reduce((a,b) => (((a << 5) - a) + b.charCodeAt(0))|0, 0)
    const index = Math.abs(hashCode(seed)) % candidates.length;
    
    return candidates[index].imageUrl;
}


async function fetchData(url: string, options: RequestInit = {}): Promise<string> {
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(url)}`;
  const response = await fetch(proxyUrl, { cache: 'no-store', ...options });
  if (!response.ok) {
    throw new Error(`Failed to fetch data from ${url} via proxy. Status: ${response.status}`);
  }
  return response.text();
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
    const proxyUrl = `/api/proxy?url=${encodeURIComponent(url)}`;
    const response = await fetch(proxyUrl, { cache: 'no-store', ...options });
    if (!response.ok) {
      throw new Error(`Failed to fetch JSON from ${url} via proxy. Status: ${response.status}`);
    }
    // Some Xtream APIs return non-json for errors, so we check content-type
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") !== -1) {
        return response.json();
    } else {
        const text = await response.text();
        throw new Error(`Received non-JSON response from upstream server ${url}: ${text}`);
    }
}

function parseM3u(playlistContent: string, playlistId: string): ContentItem[] {
  const result = parse(playlistContent);
  const videoExtensions = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm'];

  if (!result || !Array.isArray(result.items)) {
    throw new Error('Failed to parse M3U playlist. The format may be invalid.');
  }

  return result.items.filter(Boolean).map((item, index) => {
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

    const rawId = item.tvg?.id || item.url || index;
    // Firestore document IDs must not contain forward slashes and should not be overly long.
    let safeId = String(rawId).replace(/\//g, '_');
    if (safeId.length > 500) {
        // If the ID is excessively long (e.g., a long URL), truncate it and add a hash of the full ID
        // to reduce collision probability while keeping it manageable.
        const hash = (s: string) => s.split('').reduce((a,b) => (((a << 5) - a) + b.charCodeAt(0))|0, 0);
        safeId = `${safeId.substring(0, 480)}_${hash(safeId)}`;
    }

    const finalId = `${playlistId}_${safeId}`;
    const poster = item.tvg?.logo;
    
    return {
      id: finalId,
      playlistId: playlistId,
      type: type,
      title: item.name || 'Untitled',
      description: item.name || 'No description available.',
      posterUrl: isValidHttpUrl(poster) ? poster! : getPlaceholder(type, finalId),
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
  const liveCategoriesResult = await fetchJson<any>(`${baseUrl}&action=get_live_categories`, { signal });
  const liveCategories = Array.isArray(liveCategoriesResult) ? liveCategoriesResult : [];

  const vodCategoriesResult = await fetchJson<any>(`${baseUrl}&action=get_vod_categories`, { signal });
  const vodCategories = Array.isArray(vodCategoriesResult) ? vodCategoriesResult : [];

  const seriesCategoriesResult = await fetchJson<any>(`${baseUrl}&action=get_series_categories`, { signal });
  const seriesCategories = Array.isArray(seriesCategoriesResult) ? seriesCategoriesResult : [];


  const liveCategoryMap = new Map(liveCategories.map(c => [c.category_id, c.category_name]));
  const vodCategoryMap = new Map(vodCategories.map(c => [c.category_id, c.category_name]));
  const seriesCategoryMap = new Map(seriesCategories.map(c => [c.category_id, c.category_name]));

  const liveStreamsResult = await fetchJson<any>(`${baseUrl}&action=get_live_streams`, { signal });
  const liveStreams = Array.isArray(liveStreamsResult) ? liveStreamsResult : [];
  const channels: ContentItem[] = liveStreams.map(item => {
      const finalId = `${playlist.id}_${item.stream_id}`;
      const poster = item.stream_icon;
      return {
        id: finalId,
        playlistId: playlist.id,
        type: 'tv',
        title: item.name || 'Untitled Channel',
        description: item.name || 'No description available.',
        posterUrl: isValidHttpUrl(poster) ? poster! : getPlaceholder('tv', finalId),
        groupId: null,
        originalGroupTitle: liveCategoryMap.get(item.category_id) || 'Uncategorized',
    }
  });

  const vodStreamsResult = await fetchJson<any>(`${baseUrl}&action=get_vod_streams`, { signal });
  const vodStreams = Array.isArray(vodStreamsResult) ? vodStreamsResult : [];
  const movies: ContentItem[] = vodStreams.map(item => {
    const finalId = `${playlist.id}_${item.stream_id}`;
    const poster = item.stream_icon;
    return {
        id: finalId,
        playlistId: playlist.id,
        type: 'movie',
        title: item.name || 'Untitled Movie',
        description: item.name || 'No description available.',
        posterUrl: isValidHttpUrl(poster) ? poster! : getPlaceholder('movie', finalId),
        groupId: null,
        originalGroupTitle: vodCategoryMap.get(item.category_id) || 'Uncategorized',
    }
  });

  const seriesStreamsResult = await fetchJson<any>(`${baseUrl}&action=get_series`, { signal });
  const seriesStreams = Array.isArray(seriesStreamsResult) ? seriesStreamsResult : [];
  const shows: ContentItem[] = seriesStreams.map(item => {
    const finalId = `${playlist.id}_${item.series_id}`;
    const poster = item.cover;
    return {
        id: finalId,
        playlistId: playlist.id,
        type: 'show',
        title: item.name || 'Untitled Show',
        description: item.name || 'No description available.',
        posterUrl: isValidHttpUrl(poster) ? poster! : getPlaceholder('show', finalId),
        groupId: null,
        originalGroupTitle: seriesCategoryMap.get(item.category_id) || 'Uncategorized',
    }
  });
  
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
