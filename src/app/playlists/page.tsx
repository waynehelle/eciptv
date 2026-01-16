import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Clock, MoreVertical, Plus, RefreshCw, Trash2, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { playlists } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export default function PlaylistsPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Playlists" description="Manage your M3U playlist sources.">
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Import Playlist
        </Button>
      </PageHeader>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {playlists.map((playlist) => (
          <Card key={playlist.id}>
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle className="font-headline text-lg">Playlist Source</CardTitle>
                <CardDescription className="truncate text-xs">{playlist.url}</CardDescription>
              </div>
               <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    <span>Re-import</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2 text-sm">
                <span className="text-muted-foreground">Status:</span>
                <Badge variant={playlist.status === 'success' ? 'default' : playlist.status === 'failed' ? 'destructive' : 'secondary'} className="bg-opacity-20 text-foreground">
                  {playlist.status === 'success' && <CheckCircle className="mr-1 h-3 w-3 text-green-400" />}
                  {playlist.status === 'failed' && <XCircle className="mr-1 h-3 w-3 text-destructive" />}
                  {playlist.status === 'pending' && <Clock className="mr-1 h-3 w-3 text-yellow-400" />}
                  {playlist.status.charAt(0).toUpperCase() + playlist.status.slice(1)}
                </Badge>
              </div>
              <div className="text-sm text-muted-foreground">
                Last Imported: {playlist.lastImported}
              </div>
            </CardContent>
            <CardFooter className="grid grid-cols-3 gap-2 text-center text-sm">
              <div>
                <div className="font-semibold">{playlist.channelCount}</div>
                <div className="text-xs text-muted-foreground">Channels</div>
              </div>
               <div>
                <div className="font-semibold">{playlist.movieCount}</div>
                <div className="text-xs text-muted-foreground">Movies</div>
              </div>
               <div>
                <div className="font-semibold">{playlist.showCount}</div>
                <div className="text-xs text-muted-foreground">Shows</div>
              </div>
            </CardFooter>
          </Card>
        ))}
         <Card className="flex items-center justify-center border-2 border-dashed">
            <Button variant="ghost" className="h-full w-full">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Plus className="h-8 w-8" />
                    <span className="text-sm font-medium">Import New Playlist</span>
                </div>
            </Button>
        </Card>
      </div>
    </div>
  );
}
