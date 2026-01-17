import type { UserAccount, Package, PlaylistSource, CustomGroup, AgeRating } from './types';

export const users: UserAccount[] = [
  { id: 'usr_1', name: 'Alice Johnson', email: 'alice@example.com', status: 'active', assignedPackageIds: ['pkg_1', 'pkg_2'], lastSeen: '2 hours ago', avatarUrl: 'https://i.pravatar.cc/150?u=alice' },
  { id: 'usr_2', name: 'Bob Williams', email: 'bob@example.com', status: 'active', assignedPackageIds: ['pkg_3'], lastSeen: '5 hours ago', avatarUrl: 'https://i.pravatar.cc/150?u=bob' },
  { id: 'usr_3', name: 'Charlie Brown', email: 'charlie@example.com', status: 'blocked', assignedPackageIds: ['pkg_1'], lastSeen: '1 day ago', avatarUrl: 'https://i.pravatar.cc/150?u=charlie' },
  { id: 'usr_4', name: 'Diana Prince', email: 'diana@example.com', status: 'active', assignedPackageIds: ['pkg_1', 'pkg_2', 'pkg_3'], lastSeen: '20 minutes ago', avatarUrl: 'https://i.pravatar.cc/150?u=diana' },
];

export const packages: Package[] = [
  { id: 'pkg_1', name: 'Basic TV', kind: 'tv', status: 'enabled', customGroupIds: ['cg_1', 'cg_2'] },
  { id: 'pkg_2', name: 'Premium Movies', kind: 'movie', status: 'enabled', customGroupIds: ['cg_3', 'cg_4'] },
  { id: 'pkg_3', name: 'Kids Entertainment', kind: 'mixed', status: 'disabled', customGroupIds: ['cg_5', 'cg_6'] },
];

export const playlists: PlaylistSource[] = [
    { id: 'pl_1', name: 'Main Provider', type: 'm3u', url: 'https://iptv-provider.com/playlist.m3u', lastImported: '2024-07-28 10:00 UTC', status: 'success', channelCount: 120, movieCount: 450, showCount: 80 },
    { id: 'pl_2', name: 'Backup Source', type: 'm3u', url: 'https://another-provider.net/main.m3u', lastImported: '2024-07-28 11:30 UTC', status: 'failed', channelCount: 0, movieCount: 0, showCount: 0 },
];

export const ageRatings: AgeRating[] = ['JUNIOR', 'TODDLER', 'KIDS', 'TEEN', 'ADULT'];

export const customGroups: CustomGroup[] = [
    { id: 'cg_1', name: 'News Channels', kind: 'tv', ageRating: 'ADULT', mappedOriginalGroupIds: ['og_1'] },
    { id: 'cg_2', name: 'General Entertainment', kind: 'tv', ageRating: 'TEEN', mappedOriginalGroupIds: ['og_2'] },
    { id: 'cg_3', name: 'Action & Thriller', kind: 'movie', ageRating: 'ADULT', mappedOriginalGroupIds: ['og_3'] },
    { id: 'cg_4', name: 'Family Movies', kind: 'movie', ageRating: 'KIDS', mappedOriginalGroupIds: ['og_4'] },
    { id: 'cg_5', name: 'Preschool TV', kind: 'show', ageRating: 'JUNIOR', mappedOriginalGroupIds: ['og_5'] },
    { id: 'cg_6', name: 'Kids & Family Shows', kind: 'show', ageRating: 'KIDS', mappedOriginalGroupIds: ['og_6'] },
];
