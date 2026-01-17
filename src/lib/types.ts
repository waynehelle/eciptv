export type AgeRating = 'JUNIOR' | 'TODDLER' | 'KIDS' | 'TEEN' | 'ADULT';

export type UserAccount = {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'blocked';
  assignedPackageIds: string[];
  lastSeen: string;
  avatarUrl: string;
};

export type UserProfile = {
  id: string;
  name: string;
  ageGroup: AgeRating;
  hasPin: boolean;
};

export type PlaylistSource = {
  id: string;
  name: string;
  type: 'm3u' | 'xtream';
  url?: string;
  host?: string;
  username?: string;
  password?: string;
  lastImported: string;
  status: 'success' | 'failed' | 'pending';
  progress?: number;
  channelCount: number;
  movieCount: number;
  showCount: number;
};

export type OriginalGroup = {
  id: string;
  title: string;
  sourceId: string;
  kind: 'tv' | 'movie' | 'show';
};

export type CustomGroup = {
  id: string;
  name: string;
  kind: 'tv' | 'movie' | 'show';
  ageRating: AgeRating;
  mappedOriginalGroupIds: string[];
};

export type ContentItem = {
  id: string;
  playlistId: string;
  type: 'tv' | 'movie' | 'show';
  title: string;
  description: string;
  posterUrl: string;
  groupId: string | null;
  originalGroupTitle: string;
};

export type Package = {
  id: string;
  name: string;
  kind: 'tv' | 'movie' | 'show' | 'mixed';
  status: 'enabled' | 'disabled';
  customGroupIds: string[];
};

export type AdminActivity = {
  id: string;
  adminName: string;
  adminEmail: string;
  action: string;
  actionType: 'created' | 'updated' | 'deleted';
  target: string;
  date: string;
};

export type Stats = {
  totalUsers: number;
  newUsersThisMonth: number;
  activeStreams: number;
  totalPackages: number;
  tvPackages: number;
  moviePackages: number;
  importIssues: number;
};
