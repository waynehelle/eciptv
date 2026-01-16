'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { customGroups as initialCustomGroups, ageRatings } from '@/lib/data';
import type { CustomGroup } from '@/lib/types';
import { Plus } from 'lucide-react';
import useLocalStorage from '@/hooks/use-local-storage';
import { Label } from '@/components/ui/label';

export default function GroupsPage() {
  const [customGroups, setCustomGroups] = useLocalStorage<CustomGroup[]>('customGroups', initialCustomGroups);

  const handleAgeRatingChange = (groupId: string, newAgeRating: CustomGroup['ageRating']) => {
    setCustomGroups(
      customGroups.map(cg => cg.id === groupId ? { ...cg, ageRating: newAgeRating } : cg)
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Custom Groups" description="Create and manage your custom, age-rated content groups.">
         <Button onClick={() => alert('Creating new groups is handled on the Content page.')}>
            <Plus className="mr-2 h-4 w-4" /> New Group
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {customGroups.map((group) => (
          <Card key={group.id}>
            <CardHeader>
              <CardTitle>{group.name}</CardTitle>
              <CardDescription>{group.kind.charAt(0).toUpperCase() + group.kind.slice(1)} Group</CardDescription>
            </CardHeader>
            <CardContent>
              <Label>Age Rating</Label>
              <Select
                value={group.ageRating}
                onValueChange={(value: CustomGroup['ageRating']) => handleAgeRatingChange(group.id, value)}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="Age Rating" />
                </SelectTrigger>
                <SelectContent>
                  {ageRatings.map(rating => (
                    <SelectItem key={rating} value={rating}>
                      {rating.charAt(0) + rating.slice(1).toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        ))}
        <Card className="flex items-center justify-center border-2 border-dashed">
            <Button variant="ghost" className="h-full w-full" onClick={() => alert('Creating new groups is handled on the Content page.')}>
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Plus className="h-8 w-8" />
                    <span className="text-sm font-medium">Create New Group</span>
                </div>
            </Button>
        </Card>
      </div>
    </div>
  );
}
