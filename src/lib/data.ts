import type { UserAccount, Package, PlaylistSource, OriginalGroup, CustomGroup, ContentItem, AdminActivity, Stats, AgeRating } from './types';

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

export const originalGroups: OriginalGroup[] = [
    { id: 'og_1', title: 'UK News', sourceId: 'pl_1', kind: 'tv' },
    { id: 'og_2', title: 'USA Entertainment', sourceId: 'pl_1', kind: 'tv' },
    { id: 'og_3', title: 'Action Movies', sourceId: 'pl_1', kind: 'movie' },
    { id: 'og_4', title: 'Comedy Movies', sourceId: 'pl_1', kind: 'movie' },
    { id: 'og_5', title: 'Cartoons', sourceId: 'pl_1', kind: 'show' },
    { id: 'og_6', title: 'Kids Shows', sourceId: 'pl_1', kind: 'show' },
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

export const initialContentByPlaylist: { [key: string]: ContentItem[] } = {
  'pl_1': [
    { id: 'mov_1', playlistId: 'pl_1', type: 'movie', title: 'Galaxy Quest', description: 'A sci-fi adventure.', posterUrl: 'https://picsum.photos/seed/1/400/600', groupId: 'cg_4', originalGroupTitle: 'Comedy Movies' },
    { id: 'mov_2', playlistId: 'pl_1', type: 'movie', title: 'Night Crawler', description: 'A dark thriller.', posterUrl: 'https://picsum.photos/seed/2/400/600', groupId: 'cg_3', originalGroupTitle: 'Action Movies' },
    { id: 'tv_1', playlistId: 'pl_1', type: 'tv', title: 'Paw Patrol', description: 'Pups to the rescue!', posterUrl: 'https://picsum.photos/seed/3/400/300', groupId: 'cg_5', originalGroupTitle: 'Kids Shows' },
    { id: 'tv_2', playlistId: 'pl_1', type: 'tv', title: 'Global News Today', description: '24/7 news coverage.', posterUrl: 'https://picsum.photos/seed/4/400/300', groupId: 'cg_1', originalGroupTitle: 'UK News' },
    { id: 'show_1', playlistId: 'pl_1', type: 'show', title: 'The Office', description: 'A comedy series.', posterUrl: 'https://picsum.photos/seed/5/400/600', groupId: null, originalGroupTitle: 'USA Entertainment' },
    { id: 'mov_3', playlistId: 'pl_1', type: 'movie', title: 'The Matrix', description: 'A sci-fi classic.', posterUrl: 'https://picsum.photos/seed/6/400/600', groupId: null, originalGroupTitle: 'Action Movies' },
  ],
  'pl_2': [],
};


export const recentActivities: AdminActivity[] = [
  { id: 'act_1', adminName: 'Admin', adminEmail: 'admin@streamweaver.com', action: 'Created User', actionType: 'created', target: 'diana@example.com', date: '20 minutes ago' },
  { id: 'act_2', adminName: 'Admin', adminEmail: 'admin@streamweaver.com', action: 'Blocked User', actionType: 'updated', target: 'charlie@example.com', date: '45 minutes ago' },
  { id: 'act_3', adminName: 'Admin', adminEmail: 'admin@streamweaver.com', action: 'Updated Package', actionType: 'updated', target: 'Kids Entertainment', date: '2 hours ago' },
  { id: 'act_4', adminName: 'Admin', adminEmail: 'admin@streamweaver.com', action: 'Imported Playlist', actionType: 'created', target: 'pl_1', date: '3 hours ago' },
  { id: 'act_5', adminName: 'Admin', adminEmail: 'admin@streamweaver.com', action: 'Deleted User', actionType: 'deleted', target: 'olduser@example.com', date: '1 day ago' },
];

export const stats: Stats = {
    totalUsers: 134,
    newUsersThisMonth: 12,
    activeStreams: 88,
    totalPackages: 3,
    tvPackages: 1,
    moviePackages: 2,
    importIssues: 1
};
