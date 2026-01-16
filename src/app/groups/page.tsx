'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { originalGroups as initialOriginalGroups, customGroups as initialCustomGroups, ageRatings } from '@/lib/data';
import type { OriginalGroup, CustomGroup } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { GripVertical, Plus, CheckCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

const ageRatingColors: { [key: string]: string } = {
  JUNIOR: 'bg-green-500/20 text-green-300',
  TODDLER: 'bg-blue-500/20 text-blue-300',
  KIDS: 'bg-cyan-500/20 text-cyan-300',
  TEEN: 'bg-yellow-500/20 text-yellow-300',
  ADULT: 'bg-red-500/20 text-red-300',
};

export default function GroupsPage() {
  const [originalGroups, setOriginalGroups] = useState<OriginalGroup[]>(initialOriginalGroups);
  const [customGroups, setCustomGroups] = useState<CustomGroup[]>(initialCustomGroups);
  const [selectedOriginal, setSelectedOriginal] = useState<OriginalGroup | null>(null);

  const groupKinds: { id: OriginalGroup['kind']; label: string }[] = [
    { id: 'tv', label: 'TV' },
    { id: 'movie', label: 'Movies' },
    { id: 'show', label: 'Shows' },
  ];

  const handleAssign = (customGroupId: string) => {
    if (!selectedOriginal) return;

    setCustomGroups(current =>
      current.map(cg => {
        if (cg.id === customGroupId && !cg.mappedOriginalGroupIds.includes(selectedOriginal.id)) {
          return {
            ...cg,
            mappedOriginalGroupIds: [...cg.mappedOriginalGroupIds, selectedOriginal.id],
          };
        }
        return cg;
      })
    );
  };

  const handleUnassign = (customGroupId: string, originalGroupId: string) => {
    setCustomGroups(current =>
      current.map(cg => {
        if (cg.id === customGroupId) {
          return {
            ...cg,
            mappedOriginalGroupIds: cg.mappedOriginalGroupIds.filter(id => id !== originalGroupId),
          };
        }
        return cg;
      })
    );
  };

  const handleCreateGroup = (name: string, ageRating: CustomGroup['ageRating']) => {
    const newGroup: CustomGroup = {
      id: `cg_${Date.now()}`,
      name,
      ageRating,
      kind: selectedOriginal?.kind || 'tv',
      mappedOriginalGroupIds: selectedOriginal ? [selectedOriginal.id] : [],
    };
    setCustomGroups(current => [...current, newGroup]);
  };


  return (
    <div className="space-y-8">
      <PageHeader title="Groups" description="Map original groups from your playlists to custom groups with age ratings." />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Original Groups */}
        <Card>
          <CardHeader>
            <CardTitle>Original Groups</CardTitle>
            <CardDescription>Select a group to start mapping.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="tv" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                {groupKinds.map(kind => (
                  <TabsTrigger key={kind.id} value={kind.id}>{kind.label}</TabsTrigger>
                ))}
              </TabsList>
              {groupKinds.map(kind => (
                <TabsContent key={kind.id} value={kind.id} className="pt-4">
                  <div className="space-y-2">
                    {originalGroups.filter(g => g.kind === kind.id).map((group) => (
                      <button
                        key={group.id}
                        onClick={() => setSelectedOriginal(group)}
                        className={cn(
                          "group flex w-full items-center justify-between rounded-md border p-3 text-left transition-colors",
                          selectedOriginal?.id === group.id
                            ? "border-primary bg-primary/10 ring-2 ring-primary"
                            : "hover:bg-accent/50"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <GripVertical className="h-5 w-5 text-muted-foreground/50" />
                          <span>{group.title}</span>
                        </div>
                        {selectedOriginal?.id === group.id && (
                          <CheckCircle className="h-5 w-5 text-primary" />
                        )}
                      </button>
                    ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        {/* Custom Groups */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Custom Groups</CardTitle>
              <CardDescription>Your organized, age-rated groups.</CardDescription>
            </div>
            <Button size="sm">
              <Plus className="mr-2 h-4 w-4" /> New Group
            </Button>
          </CardHeader>
          <CardContent className="max-h-[600px] space-y-4 overflow-y-auto">
            {customGroups.map((group) => {
               const isMapped = selectedOriginal && group.mappedOriginalGroupIds.includes(selectedOriginal.id);
              return (
              <Card key={group.id} className={cn("bg-card/50 transition-shadow", isMapped && "shadow-lg shadow-primary/20")}>
                <CardHeader className="flex-row items-center justify-between p-4">
                  <CardTitle className="text-base font-medium">{group.name}</CardTitle>
                  <div className="w-32">
                    <Select defaultValue={group.ageRating}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Age Rating" />
                      </SelectTrigger>
                      <SelectContent>
                        {ageRatings.map(rating => (
                           <SelectItem key={rating} value={rating} className="text-xs">
                             {rating.charAt(0) + rating.slice(1).toLowerCase()}
                           </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Mapped from:</p>
                    <div className="flex flex-wrap gap-2">
                      {group.mappedOriginalGroupIds.map((id) => {
                        const original = originalGroups.find(og => og.id === id);
                        return original ? (
                            <Badge key={id} variant="secondary" className="pr-1">
                                {original.title}
                                <button onClick={() => handleUnassign(group.id, id)} className="ml-1 rounded-full p-0.5 hover:bg-destructive/50">
                                    <Plus className="h-3 w-3 rotate-45"/>
                                </button>
                            </Badge>
                        ) : null;
                      })}
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                   <Button 
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={!selectedOriginal || isMapped}
                    onClick={() => handleAssign(group.id)}
                   >
                      <Plus className="mr-2 h-4 w-4" />
                      {isMapped ? 'Already Mapped' : selectedOriginal ? `Assign "${selectedOriginal.title}"` : 'Select an original group'}
                    </Button>
                </CardFooter>
              </Card>
            )})}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
