'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MoreVertical, Plus, RefreshCw, Trash2, XCircle, Pencil, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import type { PlaylistSource } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { PlaylistDialog } from './components/playlist-dialog';
import { importPlaylist } from '@/lib/importer';
import { runContentSync } from '@/lib/sync-process';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';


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
  
  const [isReimportAlertOpen, setIsReimportAlertOpen] = useState(false);
  const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState(false);
  const [isClearAllAlertOpen, setIsClearAllAlertOpen] = useState(false);
  const [playlistToActOn, setPlaylistToActOn] = useState<PlaylistSource | null>(null);


  const handleOpenDialog = (playlist?: PlaylistSource) => {
    setEditingPlaylist(playlist || null);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setEditingPlaylist(null);
    setIsDialogOpen(false);
  };

  const handleClearAllData = async () => {
    if (!firestore) return;

    toast({ title: 'Clearing all data...', description: 'This may take a few moments.' });

    try {
        // Abort any ongoing syncs
        Object.values(syncControllers).forEach(controller => controller.abort());
        setSyncControllers({});

        const collectionsToClear = ['playlistSources', 'content', 'originalGroups', 'customGroups', 'groupMappings'];
        
        for (const collectionName of collectionsToClear) {
            const collectionRef = collection(firestore, collectionName);
            const snapshot = await getDocs(collectionRef);
            if (snapshot.empty) continue;

            const batchSize = 499;
            for (let i = 0; i < snapshot.docs.length; i += batchSize) {
                const batch = writeBatch(firestore);
                const chunk = snapshot.docs.slice(i, i + batchSize);
                chunk.forEach(d => batch.delete(d.ref));
                await batch.commit();
            }
        }
        
        toast({ title: 'Success!', description: 'All playlist, content, and group data has been cleared.' });

    } catch (e: any) {
        console.error('Error clearing all data:', e);
        toast({
            variant: 'destructive',
            title: 'An error occurred',
            description: e.message || 'Could not clear all data.',
        });
    } finally {
        setIsClearAllAlertOpen(false);
    }
  }

  const runSync = async (playlist: PlaylistSource, controller: AbortController, previousStatus: PlaylistSource['status']) => {
    const playlistDocRef = doc(firestore!, 'playlistSources', playlist.id);
     try {
      const result = await importPlaylist(playlist, controller.signal);
      const stats = await runContentSync(firestore!, playlist.id, result, controller.signal);
      toast({
        title: `Sync for ${playlist.name} complete!`,
        description: `Found ${stats.channels} channels, ${stats.movies} movies, and ${stats.shows} shows.`,
      });
    } catch (e: any) {
      if (e.name === 'AbortError' || e.message === 'Cancelled') {
        setDocumentNonBlocking(playlistDocRef, { status: previousStatus, progress: null }, { merge: true });
        toast({ title: `Sync for ${playlist.name} was cancelled.` });
      } else {
        console.error("Sync failed:", e);
        setDocumentNonBlocking(playlistDocRef, {
            status: 'failed',
            lastImported: new Date().toLocaleString(),
            progress: null,
        }, { merge: true });
        toast({
            variant: "destructive",
            title: "Sync Error",
            description: e.message || `An unknown error occurred during sync for ${playlist.name}.`,
        });
      }
    } finally {
      setSyncControllers(prev => {
          const next = { ...prev };
          delete next[playlist.id];
          return next;
      });
    }
  }

  const handleSavePlaylist = async (
    playlistData: Omit<PlaylistSource, 'id' | 'lastImported' | 'status' | 'channelCount' | 'movieCount' | 'showCount' | 'progress'>,
    id?: string
  ) => {
    if (!firestore) return;
    
    let playlistToProcess: PlaylistSource;
    let previousStatus: PlaylistSource['status'] = 'success';

    handleCloseDialog();
    
    if (id) {
      const existingPlaylist = playlists?.find(p => p.id === id);
      if (!existingPlaylist) return;
      previousStatus = existingPlaylist.status === 'pending' ? 'failed' : existingPlaylist.status;
      playlistToProcess = { ...existingPlaylist, ...playlistData, status: 'pending', progress: 0 };
      const playlistDocRef = doc(firestore, 'playlistSources', id);
      setDocumentNonBlocking(playlistDocRef, { ...playlistData, status: 'pending', progress: 0 }, { merge: true });
    } else {
      const newId = `pl_${Date.now()}`;
      playlistToProcess = {
        ...playlistData,
        id: newId,
        lastImported: 'N/A', status: 'pending', channelCount: 0, movieCount: 0, showCount: 0, progress: 0
      };
      const playlistDocRef = doc(firestore, 'playlistSources', newId);
      setDocumentNonBlocking(playlistDocRef, playlistToProcess, { merge: false });
    }
    
    const controller = new AbortController();
    setSyncControllers(prev => ({ ...prev, [playlistToProcess.id]: controller }));
    
    runSync(playlistToProcess, controller, previousStatus);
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

    if (syncControllers[id]) {
      toast({
        title: 'Sync Already in Progress',
        description: 'Please stop the current sync before starting a new one.',
      });
      return;
    }

    const controller = new AbortController();
    setSyncControllers(prev => ({ ...prev, [id]: controller }));

    const playlistDocRef = doc(firestore, 'playlistSources', id);
    const previousStatus = playlistToReimport.status === 'pending' ? 'failed' : playlistToReimport.status;
    setDocumentNonBlocking(playlistDocRef, { status: 'pending', progress: 0 }, { merge: true });
    
    runSync(playlistToReimport, controller, previousStatus);
  }

  const handleStopSync = (id: string) => {
    const controller = syncControllers[id];
    if (controller) {
      controller.abort();
      toast({ title: 'Cancelling sync...' });
    } else if (firestore) {
      const playlistDocRef = doc(firestore, 'playlistSources', id);
      setDocumentNonBlocking(playlistDocRef, { status: 'failed', progress: null }, { merge: true });
      toast({
        variant: 'destructive',
        title: 'Sync Force Stopped',
        description: 'The sync was stuck and has been marked as failed. You can now re-import.',
      });
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Playlists" description="Manage your M3U and Xtream playlist sources.">
        <div className="flex items-center gap-2">
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="mr-2 h-4 w-4" />
              Import Playlist
            </Button>
            <Button variant="destructive" onClick={() => setIsClearAllAlertOpen(true)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
            </Button>
        </div>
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
                    <DropdownMenuItem onClick={() => { setPlaylistToActOn(playlist); setIsReimportAlertOpen(true); }}>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      <span>Re-import</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleOpenDialog(playlist)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      <span>Edit</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive" onClick={() => { setPlaylistToActOn(playlist); setIsDeleteAlertOpen(true); }}>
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
         {!isLoading && (!playlists || playlists.length === 0) && (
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
      <AlertDialog open={isReimportAlertOpen} onOpenChange={setIsReimportAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Re-import "{playlistToActOn?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete all existing content for this playlist and replace it with the latest content from the source. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPlaylistToActOn(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (playlistToActOn) {
                handleReimport(playlistToActOn.id);
              }
              setPlaylistToActOn(null);
            }}>
              Confirm & Re-import
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={isDeleteAlertOpen} onOpenChange={setIsDeleteAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{playlistToActOn?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the playlist and all of its associated content. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPlaylistToActOn(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              className={cn(buttonVariants({ variant: "destructive" }))}
              onClick={() => {
                if (playlistToActOn) {
                  handleDeletePlaylist(playlistToActOn.id);
                }
                setPlaylistToActOn(null);
              }}>
              Confirm & Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={isClearAllAlertOpen} onOpenChange={setIsClearAllAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action will permanently delete ALL playlists, content, and associated groups from your database. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIsClearAllAlertOpen(false)}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              className={cn(buttonVariants({ variant: "destructive" }))}
              onClick={handleClearAllData}>
              Yes, delete everything
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
