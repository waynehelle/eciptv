'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MoreVertical, Plus, RefreshCw, Trash2, XCircle, Pencil, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { playlists as initialPlaylists } from '@/lib/data';
import type { PlaylistSource, ContentItem } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { PlaylistDialog } from './components/playlist-dialog';
import { importPlaylist } from './actions';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Progress } from '@/components/ui/progress';


export default function PlaylistsPage() {
  const { firestore, isUserLoading } = useFirebase();
  const { toast } = useToast();

  const playlistsQuery = useMemoFirebase(
    () => (firestore && !isUserLoading ? collection(firestore, 'playlistSources') : null),
    [firestore, isUserLoading]
  );
  const { data: playlists, isLoading: isLoadingPlaylists } = useCollection<PlaylistSource>(playlistsQuery);
  const isLoading = isUserLoading || isLoadingPlaylists;

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<PlaylistSource | null>(null);
  const [syncControllers, setSyncControllers] = useState<Record<string, AbortController>>({});

  useEffect(() => {
    if (firestore && !isLoadingPlaylists && playlists && playlists.length === 0) {
      const batch = writeBatch(firestore);
      initialPlaylists.forEach(p => {
        const docRef = doc(firestore, 'playlistSources', p.id);
        batch.set(docRef, p);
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

  const processImportResult = async (playlistId: string, result: { success: boolean; error?: string; content?: ContentItem[] }, signal: AbortSignal, previousStatus: PlaylistSource['status']) => {
    if (!firestore) {
      setSyncControllers(prev => { const next = {...prev}; delete next[playlistId]; return next; });
      return;
    }
    
    const playlistDocRef = doc(firestore, 'playlistSources', playlistId);

    if (signal.aborted) {
        setDocumentNonBlocking(playlistDocRef, { status: previousStatus, progress: null }, { merge: true });
        return; // No finally block needed here as the caller's finally will run
    }

    if (!result.success || !result.content) {
        setDocumentNonBlocking(playlistDocRef, {
            status: 'failed',
            lastImported: new Date().toLocaleString(),
            progress: null,
        }, { merge: true });
        
        toast({
            variant: "destructive",
            title: "Import Failed",
            description: result.error || "An unknown error occurred.",
        });
        setSyncControllers(prev => { const next = {...prev}; delete next[playlistId]; return next; });
        return;
    }

    const importedContent = result.content;
    const channels = importedContent.filter(c => c.type === 'tv').length;
    const movies = importedContent.filter(c => c.type === 'movie').length;
    const shows = importedContent.filter(c => c.type === 'show').length;

    toast({
        title: "Import Successful",
        description: `Found ${channels} channels, ${movies} movies, and ${shows} shows. Content sync has started.`,
    });
    
    (async () => {
      try {
        if (signal.aborted) throw new Error('Cancelled');
        const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
        const oldContentSnapshot = await getDocs(oldContentQuery);
        if (signal.aborted) throw new Error('Cancelled');
        const oldDocs = oldContentSnapshot.docs;

        const totalSteps = oldDocs.length + importedContent.length;
        
        const updateProgress = (currentSteps: number) => {
          if (signal.aborted) return;
          const progress = totalSteps > 0 ? (currentSteps / totalSteps) * 100 : 100;
          setDocumentNonBlocking(playlistDocRef, { progress }, { merge: true });
        };
        
        updateProgress(0);

        const batchSize = 499;

        const commitInParallelChunks = async (createBatchPromises: (() => Promise<void>)[], onProgress: (completedCount: number) => void) => {
            const promiseChunks: (() => Promise<void>)[][] = [];
            for (let i = 0; i < createBatchPromises.length; i += 5) {
                promiseChunks.push(createBatchPromises.slice(i, i + 5));
            }
            
            let completedOperations = 0;
            for (const chunk of promiseChunks) {
                if (signal.aborted) throw new Error('Cancelled');
                await Promise.all(chunk.map(p => p()));
                completedOperations += chunk.length * batchSize;
                onProgress(completedOperations);
            }
        };

        const deleteBatchPromises: (() => Promise<void>)[] = [];
        if (oldDocs.length > 0) {
          for (let i = 0; i < oldDocs.length; i += batchSize) {
            const batch = writeBatch(firestore);
            const chunk = oldDocs.slice(i, i + batchSize);
            chunk.forEach(d => batch.delete(d.ref));
            deleteBatchPromises.push(() => batch.commit());
          }
        }
        await commitInParallelChunks(deleteBatchPromises, (completed) => updateProgress(Math.min(completed, oldDocs.length)));

        if (signal.aborted) throw new Error('Cancelled');
        updateProgress(oldDocs.length);

        const createBatchPromises: (() => Promise<void>)[] = [];
        if (importedContent.length > 0) {
          for (let i = 0; i < importedContent.length; i += batchSize) {
              const batch = writeBatch(firestore);
              const chunk = importedContent.slice(i, i + batchSize);
              chunk.forEach(item => {
                  const contentDocRef = doc(firestore, 'content', item.id);
                  batch.set(contentDocRef, item);
              });
              createBatchPromises.push(() => batch.commit());
          }
        }
        await commitInParallelChunks(createBatchPromises, (completed) => updateProgress(oldDocs.length + Math.min(completed, importedContent.length)));
        
        if (signal.aborted) throw new Error('Cancelled');
        updateProgress(totalSteps);

        setDocumentNonBlocking(playlistDocRef, {
            status: 'success',
            lastImported: new Date().toLocaleString(),
            channelCount: channels,
            movieCount: movies,
            showCount: shows,
            progress: null,
        }, { merge: true });

      } catch (e: any) {
        if (e.message === 'Cancelled') {
             setDocumentNonBlocking(playlistDocRef, { status: previousStatus, progress: null }, { merge: true });
             toast({ title: `Sync for playlist was cancelled.` });
        } else {
            console.error("Error during background content sync: ", e);
            setDocumentNonBlocking(playlistDocRef, {
                status: 'failed',
                lastImported: new Date().toLocaleString(),
                progress: null,
            }, { merge: true });
            toast({
                variant: "destructive",
                title: "Sync Error",
                description: "Failed to save updated content to the database.",
            });
        }
      } finally {
        setSyncControllers(prev => {
            const next = { ...prev };
            delete next[playlistId];
            return next;
        });
      }
    })();
  }

  const handleSavePlaylist = async (
    playlistData: Omit<PlaylistSource, 'id' | 'lastImported' | 'status' | 'channelCount' | 'movieCount' | 'showCount'>,
    id?: string
  ) => {
    if (!firestore) return;
    
    let playlistToProcess: PlaylistSource;
    let previousStatus: PlaylistSource['status'] = 'success'; // Default for new playlists

    handleCloseDialog();
    
    if (id) {
      const existingPlaylist = playlists?.find(p => p.id === id);
      if (!existingPlaylist) return;
      previousStatus = existingPlaylist.status;
      playlistToProcess = { ...existingPlaylist, ...playlistData, status: 'pending' };
      const playlistDocRef = doc(firestore, 'playlistSources', id);
      setDocumentNonBlocking(playlistDocRef, playlistToProcess, { merge: true });

    } else {
      const newId = `pl_${Date.now()}`;
      playlistToProcess = {
        ...playlistData,
        id: newId,
        lastImported: 'N/A', status: 'pending', channelCount: 0, movieCount: 0, showCount: 0,
      };
      const playlistDocRef = doc(firestore, 'playlistSources', newId);
      setDocumentNonBlocking(playlistDocRef, playlistToProcess, { merge: false });
    }
    
    const controller = new AbortController();
    setSyncControllers(prev => ({ ...prev, [playlistToProcess.id]: controller }));

    const result = await importPlaylist(playlistToProcess);
    processImportResult(playlistToProcess.id, result, controller.signal, previousStatus);
  };
  
  const handleDeletePlaylist = async (id: string) => {
    if (!firestore) return;

    if (syncControllers[id]) {
      syncControllers[id].abort();
    }

    deleteDocumentNonBlocking(doc(firestore, 'playlistSources', id));

    try {
      const contentQuery = query(collection(firestore, 'content'), where('playlistId', '==', id));
      const contentSnapshot = await getDocs(contentQuery);
      
      const batchSize = 499;
      const docs = contentSnapshot.docs;
      for (let i = 0; i < docs.length; i += batchSize) {
        const batch = writeBatch(firestore);
        const chunk = docs.slice(i, i + batchSize);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
    } catch(e) {
      console.error("Error deleting content for playlist: ", e);
    }
  }

  const handleReimport = async (id: string) => {
    if (!firestore || !playlists) return;

    const playlistToReimport = playlists.find(p => p.id === id);
    if (!playlistToReimport) return;

    const controller = new AbortController();
    setSyncControllers(prev => ({ ...prev, [id]: controller }));

    const playlistDocRef = doc(firestore, 'playlistSources', id);
    setDocumentNonBlocking(playlistDocRef, { status: 'pending' }, { merge: true });
    
    const result = await importPlaylist(playlistToReimport);
    processImportResult(id, result, controller.signal, playlistToReimport.status);
  }

  const handleStopSync = (id: string) => {
    const controller = syncControllers[id];
    if (controller) {
      controller.abort();
      toast({ title: 'Cancelling sync...' });
    }
  };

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
              {playlist.status === 'pending' ? (
                <Button variant="destructive" size="sm" onClick={() => handleStopSync(playlist.id)}>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin"/>
                    Stop Sync
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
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
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {playlist.status === 'pending' && playlist.progress != null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-muted-foreground">
                    <span>Syncing content...</span>
                    <span>{playlist.progress.toFixed(0)}%</span>
                  </div>
                  <Progress value={playlist.progress} className="w-full h-2" />
                </div>
              )}
              <div className="flex items-center space-x-2 text-sm">
                <span className="text-muted-foreground">Status:</span>
                <Badge variant={playlist.status === 'success' ? 'default' : playlist.status === 'failed' ? 'destructive' : 'secondary'}>
                  {playlist.status === 'success' && <CheckCircle className="mr-1 h-3 w-3 text-green-400" />}
                  {playlist.status === 'failed' && <XCircle className="mr-1 h-3 w-3" />}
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
