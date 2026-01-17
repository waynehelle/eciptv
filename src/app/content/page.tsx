'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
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

import { playlists as initialPlaylists, initialContentByPlaylist, customGroups as initialCustomGroups, ageRatings } from '@/lib/data';
import type { PlaylistSource, ContentItem, CustomGroup, AgeRating } from '@/lib/types';
import useLocalStorage from '@/hooks/use-local-storage';

import { ContentDataTable } from './components/data-table';
import { columns } from './components/columns';

export default function ContentPage() {
  const [playlists] = useLocalStorage<PlaylistSource[]>('playlists', initialPlaylists);
  const [content, setContent] = useLocalStorage<{ [key: string]: ContentItem[] }>('contentByPlaylist', initialContentByPlaylist);
  const [customGroups, setCustomGroups] = useLocalStorage<CustomGroup[]>('customGroups', initialCustomGroups);
  
  const [rowSelection, setRowSelection] = useState({});
  const [activeTab, setActiveTab] = useState('');
  
  useEffect(() => {
    if (playlists.length > 0) {
      // If active tab is no longer in playlists, or if no active tab is set, default to the first playlist.
      if (!activeTab || !playlists.some(p => p.id === activeTab)) {
        setActiveTab(playlists[0].id);
        setRowSelection({}); // Reset selection when playlist changes
      }
    } else {
      // If there are no playlists, clear the active tab.
      setActiveTab('');
    }
  }, [playlists, activeTab]);

  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isCreateGroupDialogOpen, setIsCreateGroupDialogOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // New group state
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupAgeRating, setNewGroupAgeRating] = useState<AgeRating>('ADULT');
  const [newGroupKind, setNewGroupKind] = useState<CustomGroup['kind']>('tv');

  const selectedContentIds = Object.keys(rowSelection).filter(key => rowSelection[key as keyof typeof rowSelection]);
  
  const handleAssignToGroup = () => {
    if (!selectedGroupId || selectedContentIds.length === 0) return;
    
    const newContent = { ...content };
    for (const playlistId in newContent) {
      newContent[playlistId] = newContent[playlistId].map(item =>
        selectedContentIds.includes(item.id)
          ? { ...item, groupId: selectedGroupId }
          : item
      );
    }
    setContent(newContent);
    
    setRowSelection({});
    setIsAssignDialogOpen(false);
    setSelectedGroupId(null);
  };

  const handleCreateAndAssignGroup = () => {
    if (!newGroupName) return;
    const newGroup: CustomGroup = {
      id: `cg_${Date.now()}`,
      name: newGroupName,
      ageRating: newGroupAgeRating,
      kind: newGroupKind,
      mappedOriginalGroupIds: [],
    };
    setCustomGroups(prev => [...prev, newGroup]);
    
    const newContent = { ...content };
    for (const playlistId in newContent) {
      newContent[playlistId] = newContent[playlistId].map(item =>
        selectedContentIds.includes(item.id)
          ? { ...item, groupId: newGroup.id }
          : item
      );
    }
    setContent(newContent);

    setRowSelection({});
    setIsCreateGroupDialogOpen(false);
    setNewGroupName('');
  }

  const getGroupedContentForPlaylist = useCallback((playlistId: string) => {
    const playlistContent = content[playlistId] || [];
    return {
      tv: playlistContent.filter(c => c.type === 'tv'),
      movie: playlistContent.filter(c => c.type === 'movie'),
      show: playlistContent.filter(c => c.type === 'show'),
    };
  }, [content]);

  const memoizedColumns = useMemo(() => columns(customGroups), [customGroups]);

  const groupedContentByPlaylist = useMemo(() => {
    const grouped: { [key: string]: { tv: ContentItem[], movie: ContentItem[], show: ContentItem[] } } = {};
    for (const playlist of playlists) {
        grouped[playlist.id] = getGroupedContentForPlaylist(playlist.id);
    }
    return grouped;
  }, [playlists, getGroupedContentForPlaylist]);
  

  if (playlists.length === 0) {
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

      <Tabs value={activeTab} onValueChange={(value) => { setRowSelection({}); setActiveTab(value); }} className="w-full">
        <TabsList>
          {playlists.map(playlist => (
            <TabsTrigger key={playlist.id} value={playlist.id}>{playlist.name}</TabsTrigger>
          ))}
        </TabsList>
        {playlists.map(playlist => {
          const contentForPlaylist = groupedContentByPlaylist[playlist.id] || { tv: [], movie: [], show: [] };
          return (
            <TabsContent key={playlist.id} value={playlist.id} className="space-y-6">
              {(contentForPlaylist.tv.length > 0 || contentForPlaylist.movie.length > 0 || contentForPlaylist.show.length > 0) ? (
                  <Tabs defaultValue="tv" className="w-full" onValueChange={() => setRowSelection({})}>
                      <TabsList>
                          <TabsTrigger value="tv">TV ({contentForPlaylist.tv.length})</TabsTrigger>
                          <TabsTrigger value="movie">Movies ({contentForPlaylist.movie.length})</TabsTrigger>
                          <TabsTrigger value="show">Shows ({contentForPlaylist.show.length})</TabsTrigger>
                      </TabsList>
                      <TabsContent value="tv">
                          <ContentDataTable columns={memoizedColumns} data={contentForPlaylist.tv} rowSelection={rowSelection} setRowSelection={setRowSelection} />
                      </TabsContent>
                      <TabsContent value="movie">
                          <ContentDataTable columns={memoizedColumns} data={contentForPlaylist.movie} rowSelection={rowSelection} setRowSelection={setRowSelection} />
                      </TabsContent>
                      <TabsContent value="show">
                          <ContentDataTable columns={memoizedColumns} data={contentForPlaylist.show} rowSelection={rowSelection} setRowSelection={setRowSelection} />
                      </TabsContent>
                  </Tabs>
              ) : (
                  <div className="flex h-64 items-center justify-center rounded-lg border-2 border-dashed">
                      <p className="text-muted-foreground">No content found for this playlist.</p>
                  </div>
              )}
            </TabsContent>
          )
        })}
      </Tabs>
      
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Content to Group</DialogTitle>
            <DialogDescription>
              Select an existing group to assign the {selectedContentIds.length} selected items to.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select onValueChange={setSelectedGroupId}>
                <SelectTrigger>
                    <SelectValue placeholder="Select a group..." />
                </SelectTrigger>
                <SelectContent>
                    {customGroups.map(group => (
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
                        {ageRatings.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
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
