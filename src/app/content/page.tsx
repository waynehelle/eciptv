'use client';

import { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { RefreshCw, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { importPlaylist } from '../playlists/actions';

import { GroupedContentList } from './components/grouped-content-list';
import type { PlaylistSource, ContentItem, CustomGroup, AgeRating } from '@/lib/types';
import { useFirebase, useCollection, useMemoFirebase, setDocumentNonBlocking } from '@/firebase';
import { collection, doc, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { Progress } from '@/components/ui/progress';

export default function ContentPage() {
  const { firestore, isUserLoading } = useFirebase();
  const { toast } = useToast();
  
  const [syncController, setSyncController] = useState<AbortController | null>(null);

  const playlistsQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'playlistSources') : null), [firestore, isUserLoading]);
  const { data: playlists, isLoading: isLoadingPlaylists } = useCollection<PlaylistSource>(playlistsQuery);

  const customGroupsQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'customGroups') : null), [firestore, isUserLoading]);
  const { data: customGroups, isLoading: isLoadingCustomGroups } = useCollection<CustomGroup>(customGroupsQuery);
  
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('');
  
  const contentQuery = useMemoFirebase(() => {
    if (!firestore || !selectedPlaylistId || isUserLoading) return null;
    return query(collection(firestore, 'content'), where('playlistId', '==', selectedPlaylistId));
  }, [firestore, selectedPlaylistId, isUserLoading]);
  const { data: content, isLoading: isLoadingContent } = useCollection<ContentItem>(contentQuery);
  
  const [rowSelection, setRowSelection] = useState({});

  const selectedPlaylist = useMemo(() => {
    return playlists?.find(p => p.id === selectedPlaylistId);
  }, [playlists, selectedPlaylistId]);

  const isSyncing = selectedPlaylist?.status === 'pending';
  
  useEffect(() => {
    if (playlists && playlists.length > 0) {
      if (!selectedPlaylistId || !playlists.some(p => p.id === selectedPlaylistId)) {
        setSelectedPlaylistId(playlists[0].id);
        setRowSelection({});
      }
    } else {
      setSelectedPlaylistId('');
    }
  }, [playlists, selectedPlaylistId]);
  
  useEffect(() => {
    setRowSelection({});
  }, [selectedPlaylistId]);

  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isCreateGroupDialogOpen, setIsCreateGroupDialogOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupAgeRating, setNewGroupAgeRating] = useState<AgeRating>('ADULT');
  const [newGroupKind, setNewGroupKind] = useState<CustomGroup['kind']>('tv');

  const selectedContentIds = Object.keys(rowSelection).filter(key => rowSelection[key as keyof typeof rowSelection]);
  
  const handleAssignToGroup = async () => {
    if (!firestore || !selectedGroupId || selectedContentIds.length === 0) return;
    
    const batch = writeBatch(firestore);
    selectedContentIds.forEach(id => {
        const docRef = doc(firestore, 'content', id);
        batch.update(docRef, { groupId: selectedGroupId });
    });
    await batch.commit();
    
    setRowSelection({});
    setIsAssignDialogOpen(false);
    setSelectedGroupId(null);
  };

  const handleCreateAndAssignGroup = async () => {
    if (!firestore || !newGroupName) return;

    const newGroupId = `cg_${Date.now()}`;
    const newGroup: CustomGroup = {
      id: newGroupId,
      name: newGroupName,
      ageRating: newGroupAgeRating,
      kind: newGroupKind,
      mappedOriginalGroupIds: [],
    };
    
    const groupDocRef = doc(firestore, 'customGroups', newGroupId);
    setDocumentNonBlocking(groupDocRef, newGroup, {});
    
    const batch = writeBatch(firestore);
    selectedContentIds.forEach(id => {
        const docRef = doc(firestore, 'content', id);
        batch.update(docRef, { groupId: newGroupId });
    });
    await batch.commit();

    setRowSelection({});
    setIsCreateGroupDialogOpen(false);
    setNewGroupName('');
    // After creating, set it as selected in the assign dialog
    setTimeout(() => {
        setIsAssignDialogOpen(true);
        setSelectedGroupId(newGroupId);
    }, 100)
  }

  const groupedContent = useMemo(() => {
    const playlistContent = content || [];
    return {
      tv: playlistContent.filter(c => c.type === 'tv'),
      movie: playlistContent.filter(c => c.type === 'movie'),
      show: playlistContent.filter(c => c.type === 'show'),
    };
  }, [content]);
  
  const processImportResult = async (playlistId: string, result: { success: boolean; error?: string; content?: ContentItem[] }, signal: AbortSignal, previousStatus: PlaylistSource['status']) => {
    if (!firestore) {
      setSyncController(null);
      return;
    }
    
    const playlistDocRef = doc(firestore, 'playlistSources', playlistId);

    if (signal.aborted) {
        setDocumentNonBlocking(playlistDocRef, { status: previousStatus, progress: null }, { merge: true });
        setSyncController(null);
        return;
    }

    if (!result.success || !result.content) {
        setDocumentNonBlocking(playlistDocRef, {
            status: 'failed',
            lastImported: new Date().toLocaleString(),
            progress: null,
        }, { merge: true });
        
        toast({
            variant: "destructive",
            title: "Sync Failed",
            description: result.error || "An unknown error occurred.",
        });
        setSyncController(null);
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
             toast({ title: "Sync Cancelled" });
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
        setSyncController(null);
      }
    })();
  }

  const handleSync = async () => {
    if (!selectedPlaylistId || !playlists || !firestore) return;

    const playlistToSync = playlists.find(p => p.id === selectedPlaylistId);
    if (!playlistToSync || isSyncing) return;

    const controller = new AbortController();
    setSyncController(controller);

    const playlistDocRef = doc(firestore, 'playlistSources', selectedPlaylistId);
    setDocumentNonBlocking(playlistDocRef, { status: 'pending', progress: 0 }, { merge: true });
    
    const result = await importPlaylist(playlistToSync);
    processImportResult(selectedPlaylistId, result, controller.signal, playlistToSync.status);
  };
  
  const handleStopSync = () => {
    if (syncController) {
      syncController.abort();
      toast({ title: "Stopping sync..." });
    }
  };
  
  const isLoadingInitialData = isUserLoading || isLoadingPlaylists;

  if (isLoadingInitialData) {
    return (
        <div className="space-y-8">
            <PageHeader title="Content Management" description="Organize and assign content from your playlists to custom groups." />
            <div className="flex h-64 items-center justify-center rounded-lg border-2 border-dashed">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        </div>
    )
  }

  if (!playlists || playlists.length === 0) {
    return (
        <div className="space-y-8">
            <PageHeader title="Content Management" description="Organize and assign content from your playlists to custom groups." />
            <div className="flex h-64 items-center justify-center rounded-lg border-2 border-dashed">
                <p className="text-muted-foreground">No playlists found. Please import a playlist first.</p>
            </div>
        </div>
    )
  }
  
  return (
    <div className="space-y-8">
      <PageHeader title="Content Management" description="Organize and assign content from your playlists to custom groups.">
        <Button
          onClick={() => setIsAssignDialogOpen(true)}
          disabled={selectedContentIds.length === 0}
        >
          Assign Selected ({selectedContentIds.length}) to Group
        </Button>
      </PageHeader>

      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <Select value={selectedPlaylistId} onValueChange={setSelectedPlaylistId} disabled={isSyncing}>
            <SelectTrigger className="w-full max-w-xs">
              <SelectValue placeholder="Select a playlist..." />
            </SelectTrigger>
            <SelectContent>
              {playlists.map(playlist => (
                <SelectItem key={playlist.id} value={playlist.id}>{playlist.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant={isSyncing ? "destructive" : "outline"} onClick={isSyncing ? handleStopSync : handleSync} disabled={!selectedPlaylistId}>
            {isSyncing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            {isSyncing ? 'Stop Sync' : 'Sync Content'}
          </Button>
        </div>

        {isSyncing && selectedPlaylist?.progress !== null && typeof selectedPlaylist?.progress !== 'undefined' && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium text-muted-foreground">
              <span>Syncing content...</span>
              <span>{selectedPlaylist.progress.toFixed(0)}%</span>
            </div>
            <Progress value={selectedPlaylist.progress} className="w-full" />
          </div>
        )}
      </div>

      {selectedPlaylistId && (
        (isLoadingContent || isUserLoading) ? (
            <div className="flex h-64 items-center justify-center rounded-lg border-2 border-dashed">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        ) : (content && (content.length > 0)) ? (
            <Tabs defaultValue="tv" className="w-full" onValueChange={() => setRowSelection({})}>
                <TabsList>
                    <TabsTrigger value="tv">TV ({groupedContent.tv.length})</TabsTrigger>
                    <TabsTrigger value="movie">Movies ({groupedContent.movie.length})</TabsTrigger>
                    <TabsTrigger value="show">Shows ({groupedContent.show.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="tv">
                  <GroupedContentList content={groupedContent.tv} rowSelection={rowSelection} onRowSelectionChange={setRowSelection} />
                </TabsContent>
                <TabsContent value="movie">
                  <GroupedContentList content={groupedContent.movie} rowSelection={rowSelection} onRowSelectionChange={setRowSelection} />
                </TabsContent>
                <TabsContent value="show">
                  <GroupedContentList content={groupedContent.show} rowSelection={rowSelection} onRowSelectionChange={setRowSelection} />
                </TabsContent>
            </Tabs>
        ) : (
            <div className="flex h-64 items-center justify-center rounded-lg border-2 border-dashed">
                <p className="text-muted-foreground">No content found for this playlist. Try syncing.</p>
            </div>
        )
      )}
      
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Content to Group</DialogTitle>
            <DialogDescription>
              Select an existing group to assign the {selectedContentIds.length} selected items to.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select onValueChange={setSelectedGroupId} value={selectedGroupId || ''}>
                <SelectTrigger>
                    <SelectValue placeholder="Select a group..." />
                </SelectTrigger>
                <SelectContent>
                    {customGroups?.map(group => (
                        <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
          </div>
          <DialogFooter className="sm:justify-between">
             <Button variant="outline" onClick={() => { setIsAssignDialogOpen(false); setIsCreateGroupDialogOpen(true); }}>
              Create New Group
            </Button>
            <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setIsAssignDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleAssignToGroup} disabled={!selectedGroupId}>Assign</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCreateGroupDialogOpen} onOpenChange={setIsCreateGroupDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create and Assign New Group</DialogTitle>
            <DialogDescription>
              Create a new custom group and assign the {selectedContentIds.length} selected items to it.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
                <Label htmlFor="new-group-name">Group Name</Label>
                <Input id="new-group-name" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="e.g., Kids Movies"/>
            </div>
             <div className="space-y-2">
                <Label>Content Type</Label>
                <Select value={newGroupKind} onValueChange={(v) => setNewGroupKind(v as CustomGroup['kind'])}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="tv">TV</SelectItem>
                        <SelectItem value="movie">Movie</SelectItem>
                        <SelectItem value="show">Show</SelectItem>
                    </SelectContent>
                </Select>
             </div>
             <div className="space-y-2">
                <Label>Age Rating</Label>
                <Select value={newGroupAgeRating} onValueChange={(v) => setNewGroupAgeRating(v as CustomGroup['ageRating'])}>
                    <SelectTrigger><SelectValue/></SelectTrigger>
                    <SelectContent>
                        {['JUNIOR', 'TODDLER', 'KIDS', 'TEEN', 'ADULT'].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    </SelectContent>
                </Select>
             </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateGroupDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateAndAssignGroup}>Create and Assign</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
