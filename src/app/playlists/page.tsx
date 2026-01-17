'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MoreVertical, Plus, RefreshCw, Trash2, XCircle, Pencil, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { playlists as initialPlaylists, initialContentByPlaylist } from '@/lib/data';
import type { PlaylistSource, ContentItem } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import useLocalStorage from '@/hooks/use-local-storage';
import { useToast } from '@/hooks/use-toast';
import { PlaylistDialog } from './components/playlist-dialog';
import { importPlaylist } from './actions';

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useLocalStorage<PlaylistSource[]>('playlists', initialPlaylists);
  const [content, setContent] = useLocalStorage<{ [key: string]: ContentItem[] }>('contentByPlaylist', initialContentByPlaylist);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<PlaylistSource | null>(null);

  const { toast } = useToast();

  const handleOpenDialog = (playlist?: PlaylistSource) => {
    setEditingPlaylist(playlist || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingPlaylist(null);
    setIsDialogOpen(false);
  };

  const processImportResult = (playlistId: string, result: { success: boolean; error?: string; content?: ContentItem[] }) => {
    if (result.success && result.content) {
        const importedContent = result.content;
        const channels = importedContent.filter(c => c.type === 'tv').length;
        const movies = importedContent.filter(c => c.type === 'movie').length;
        const shows = importedContent.filter(c => c.type === 'show').length;

        setPlaylists(prev => prev.map(p => 
            p.id === playlistId
            ? { ...p, status: 'success', lastImported: new Date().toLocaleString(), channelCount: channels, movieCount: movies, showCount: shows } 
            : p
        ));
        
        setContent(prev => ({...prev, [playlistId]: importedContent}));

        toast({
            title: "Import Successful",
            description: `Imported ${channels} channels, ${movies} movies, and ${shows} shows.`,
        });
    } else {
        setPlaylists(prev => prev.map(p => 
            p.id === playlistId
            ? { ...p, status: 'failed', lastImported: new Date().toLocaleString() } 
            : p
        ));
        
        toast({
            variant: "destructive",
            title: "Import Failed",
            description: result.error || "An unknown error occurred.",
        });
    }
  }

  const handleSavePlaylist = async (
    playlistData: Omit<PlaylistSource, 'id' | 'lastImported' | 'status' | 'channelCount' | 'movieCount' | 'showCount'>,
    id?: string
  ) => {
    
    let playlistToProcess: PlaylistSource;

    handleCloseDialog();
    
    if (id) { // Editing
      const existingPlaylist = playlists.find(p => p.id === id)!;
      playlistToProcess = { ...existingPlaylist, ...playlistData, status: 'pending' };
      setPlaylists(prev => prev.map(p => p.id === id ? playlistToProcess : p));
    } else { // Creating
      playlistToProcess = {
        ...playlistData,
        id: `pl_${Date.now()}`,
        lastImported: 'N/A', status: 'pending', channelCount: 0, movieCount: 0, showCount: 0,
      };
      setPlaylists(prev => [...prev, playlistToProcess]);
    }
    
    const result = await importPlaylist(playlistToProcess);
    processImportResult(playlistToProcess.id, result);
  };
  
  const handleDeletePlaylist = (id: string) => {
    setPlaylists(playlists.filter(p => p.id !== id));
    setContent(prev => {
      const newState = { ...prev };
      delete newState[id];
      return newState;
    });
  }

  const handleReimport = async (id: string) => {
    const playlistToReimport = playlists.find(p => p.id === id);
    if (!playlistToReimport) return;

    setPlaylists(prev => prev.map(p => p.id === id ? { ...p, status: 'pending', channelCount: 0, movieCount: 0, showCount: 0, lastImported: 'Importing...' } : p));
    
    const result = await importPlaylist(playlistToReimport);
    processImportResult(id, result);
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Playlists" description="Manage your M3U and Xtream playlist sources.">
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" />
          Import Playlist
        </Button>
      </PageHeader>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {playlists.map((playlist) => (
          <Card key={playlist.id}>
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle className="font-headline text-lg">{playlist.name}</CardTitle>
                <CardDescription className="text-xs capitalize">
                  {playlist.type === 'm3u' ? 'M3U Playlist' : 'Xtream Codes'}
                </CardDescription>
              </div>
               <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8" disabled={playlist.status === 'pending'}>
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleReimport(playlist.id)}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    <span>Re-import</span>
                  </DropdownMenuItem>
                   <DropdownMenuItem onClick={() => handleOpenDialog(playlist)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    <span>Edit</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-destructive" onClick={() => handleDeletePlaylist(playlist.id)}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2 text-sm">
                <span className="text-muted-foreground">Status:</span>
                <Badge variant={playlist.status === 'success' ? 'default' : playlist.status === 'failed' ? 'destructive' : 'secondary'}>
                  {playlist.status === 'success' && <CheckCircle className="mr-1 h-3 w-3 text-green-400" />}
                  {playlist.status === 'failed' && <XCircle className="mr-1 h-3 w-3 text-destructive" />}
                  {playlist.status === 'pending' && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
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
            <Button variant="ghost" className="h-full w-full" onClick={() => handleOpenDialog()}>
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Plus className="h-8 w-8" />
                    <span className="text-sm font-medium">Import New Playlist</span>
                </div>
            </Button>
        </Card>
      </div>
       <PlaylistDialog 
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        onSave={handleSavePlaylist}
        playlist={editingPlaylist}
      />
    </div>
  );
}
