'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MoreVertical, Plus, RefreshCw, Trash2, XCircle, Pencil, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { playlists as initialPlaylists, initialContentByPlaylist } from '@/lib/data';
import type { PlaylistSource, ContentItem } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { PlaylistDialog } from './components/playlist-dialog';
import { importPlaylist } from './actions';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';


export default function PlaylistsPage() {
  const { firestore, isUserLoading } = useFirebase();

  const playlistsQuery = useMemoFirebase(
    () => (firestore && !isUserLoading ? collection(firestore, 'playlistSources') : null),
    [firestore, isUserLoading]
  );
  const { data: playlists, isLoading: isLoadingPlaylists } = useCollection<PlaylistSource>(playlistsQuery);
  const isLoading = isUserLoading || isLoadingPlaylists;

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<PlaylistSource | null>(null);

  const { toast } = useToast();

  useEffect(() => {
    // Seed initial data if the collection is empty
    if (firestore && !isLoadingPlaylists && playlists && playlists.length === 0) {
      const batch = writeBatch(firestore);
      initialPlaylists.forEach(p => {
        const docRef = doc(firestore, 'playlistSources', p.id);
        batch.set(docRef, p);
      });
      Object.entries(initialContentByPlaylist).forEach(([playlistId, contentItems]) => {
        contentItems.forEach(item => {
          const docRef = doc(firestore, 'content', item.id);
          batch.set(docRef, item);
        });
      });
      batch.commit();
    }
  }, [firestore, isLoadingPlaylists, playlists]);

  const handleOpenDialog = (playlist?: PlaylistSource) => {
    setEditingPlaylist(playlist || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingPlaylist(null);
    setIsDialogOpen(false);
  };

  const processImportResult = async (playlistId: string, result: { success: boolean; error?: string; content?: ContentItem[] }) => {
    if (!firestore) return;

    if (result.success && result.content) {
        const importedContent = result.content;
        const channels = importedContent.filter(c => c.type === 'tv').length;
        const movies = importedContent.filter(c => c.type === 'movie').length;
        const shows = importedContent.filter(c => c.type === 'show').length;

        toast({
            title: "Import Successful",
            description: `Found ${channels} channels, ${movies} movies, and ${shows} shows. Content sync has started.`,
        });
        
        // Batch delete old content and add new content in the background
        (async () => {
          try {
            const batch = writeBatch(firestore);
            const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
            const oldContentSnapshot = await getDocs(oldContentQuery);
            oldContentSnapshot.forEach(doc => batch.delete(doc.ref));

            importedContent.forEach(item => {
                const contentDocRef = doc(firestore, 'content', item.id);
                batch.set(contentDocRef, item);
            });
            await batch.commit();

            // Update playlist doc on successful completion
            const playlistDocRef = doc(firestore, 'playlistSources', playlistId);
            setDocumentNonBlocking(playlistDocRef, {
                status: 'success',
                lastImported: new Date().toLocaleString(),
                channelCount: channels,
                movieCount: movies,
                showCount: shows,
            }, { merge: true });

          } catch (e: any) {
            console.error("Error during background content sync: ", e);
            // Update status to failed on error
            const playlistDocRef = doc(firestore, 'playlistSources', playlistId);
            setDocumentNonBlocking(playlistDocRef, {
                status: 'failed',
                lastImported: new Date().toLocaleString(),
            }, { merge: true });
            toast({
                variant: "destructive",
                title: "Sync Error",
                description: "Failed to save updated content to the database.",
            });
          }
        })();

    } else {
        const playlistDocRef = doc(firestore, 'playlistSources', playlistId);
        setDocumentNonBlocking(playlistDocRef, {
            status: 'failed',
            lastImported: new Date().toLocaleString(),
        }, { merge: true });
        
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
    if (!firestore) return;
    
    let playlistToProcess: PlaylistSource;

    handleCloseDialog();
    
    if (id) { // Editing
      const existingPlaylist = playlists?.find(p => p.id === id)!;
      playlistToProcess = { ...existingPlaylist, ...playlistData, status: 'pending' };
      const playlistDocRef = doc(firestore, 'playlistSources', id);
      setDocumentNonBlocking(playlistDocRef, playlistToProcess, { merge: true });

    } else { // Creating
      const newId = `pl_${Date.now()}`;
      playlistToProcess = {
        ...playlistData,
        id: newId,
        lastImported: 'N/A', status: 'pending', channelCount: 0, movieCount: 0, showCount: 0,
      };
      const playlistDocRef = doc(firestore, 'playlistSources', newId);
      setDocumentNonBlocking(playlistDocRef, playlistToProcess, { merge: false });
    }
    
    const result = await importPlaylist(playlistToProcess);
    await processImportResult(playlistToProcess.id, result);
  };
  
  const handleDeletePlaylist = async (id: string) => {
    if (!firestore) return;

    deleteDocumentNonBlocking(doc(firestore, 'playlistSources', id));

    // Batch delete content associated with the playlist
    try {
      const batch = writeBatch(firestore);
      const contentQuery = query(collection(firestore, 'content'), where('playlistId', '==', id));
      const contentSnapshot = await getDocs(contentQuery);
      contentSnapshot.forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    } catch(e) {
      console.error("Error deleting content for playlist: ", e);
    }
  }

  const handleReimport = async (id: string) => {
    if (!firestore || !playlists) return;

    const playlistToReimport = playlists.find(p => p.id === id);
    if (!playlistToReimport) return;

    const playlistDocRef = doc(firestore, 'playlistSources', id);
    setDocumentNonBlocking(playlistDocRef, { status: 'pending', channelCount: 0, movieCount: 0, showCount: 0, lastImported: 'Importing...' }, { merge: true });
    
    const result = await importPlaylist(playlistToReimport);
    await processImportResult(id, result);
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
        {isLoading && Array.from({ length: 3 }).map((_, i) => <Card key={i}><CardHeader><CardTitle>Loading...</CardTitle></CardHeader><CardContent><Loader2 className="h-8 w-8 animate-spin" /></CardContent></Card>)}
        {!isLoading && playlists?.map((playlist) => (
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
         {!isLoading && (
            <Card className="flex items-center justify-center border-2 border-dashed">
                <Button variant="ghost" className="h-full w-full" onClick={() => handleOpenDialog()}>
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Plus className="h-8 w-8" />
                        <span className="text-sm font-medium">Import New Playlist</span>
                    </div>
                </Button>
            </Card>
         )}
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
