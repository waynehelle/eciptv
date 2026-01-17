'use client';
import { useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Activity,
  Users,
  Package,
  Clapperboard,
  Tv,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { UserAccount, Package as PackageType, PlaylistSource, AdminActivity } from '@/lib/types';
import { recentActivities } from '@/lib/data'; // Keep using mock data for now

export default function DashboardPage() {
  const { firestore, isUserLoading } = useFirebase();

  const usersQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'users') : null), [firestore, isUserLoading]);
  const { data: users, isLoading: isLoadingUsers } = useCollection<UserAccount>(usersQuery);

  const packagesQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'packages') : null), [firestore, isUserLoading]);
  const { data: packages, isLoading: isLoadingPackages } = useCollection<PackageType>(packagesQuery);
  
  const playlistsQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'playlistSources') : null), [firestore, isUserLoading]);
  const { data: playlists, isLoading: isLoadingPlaylists } = useCollection<PlaylistSource>(playlistsQuery);

  const stats = useMemo(() => {
    return {
      totalUsers: users?.length ?? 0,
      newUsersThisMonth: users?.length ?? 0, // Placeholder
      activeStreams: 0, // Placeholder
      totalPackages: packages?.length ?? 0,
      tvPackages: packages?.filter(p => p.kind === 'tv' || p.kind === 'mixed').length ?? 0,
      moviePackages: packages?.filter(p => p.kind === 'movie' || p.kind === 'mixed').length ?? 0,
      importIssues: playlists?.filter(p => p.status === 'failed').length ?? 0,
    }
  }, [users, packages, playlists]);

  const isLoading = isUserLoading || isLoadingUsers || isLoadingPackages || isLoadingPlaylists;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <div className="text-2xl font-bold">{stats.totalUsers}</div>}
            <p className="text-xs text-muted-foreground">
              +{stats.newUsersThisMonth} this month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Active Streams
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <div className="text-2xl font-bold">{stats.activeStreams}</div>}
            <p className="text-xs text-muted-foreground">
              Across all users
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Packages</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <div className="text-2xl font-bold">{stats.totalPackages}</div>}
            <div className="flex space-x-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Tv className="h-3 w-3" />
                <span>{stats.tvPackages} TV</span>
              </div>
              <div className="flex items-center gap-1">
                <Clapperboard className="h-3 w-3" />
                <span>{stats.moviePackages} VOD</span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Import Issues
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <div className="text-2xl font-bold text-destructive">{stats.importIssues}</div>}
            <p className="text-xs text-muted-foreground">
              In last 24 hours
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Admin Activity</CardTitle>
          <CardDescription>An audit log of recent administrative actions.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admin</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead className="text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivities.map((activity) => (
                <TableRow key={activity.id}>
                  <TableCell>
                    <div className="font-medium">{activity.adminName}</div>
                    <div className="hidden text-sm text-muted-foreground md:inline">
                      {activity.adminEmail}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={activity.actionType === 'created' ? 'default' : activity.actionType === 'deleted' ? 'destructive' : 'secondary'}>{activity.action}</Badge>
                  </TableCell>
                  <TableCell>{activity.target}</TableCell>
                  <TableCell className="text-right">
                    {activity.date}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
