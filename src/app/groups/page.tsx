import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { originalGroups, customGroups, ageRatings } from '@/lib/data';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, GripVertical, Plus } from 'lucide-react';

const ageRatingColors: { [key: string]: string } = {
  JUNIOR: 'bg-green-500/20 text-green-300',
  TODDLER: 'bg-blue-500/20 text-blue-300',
  KIDS: 'bg-cyan-500/20 text-cyan-300',
  TEEN: 'bg-yellow-500/20 text-yellow-300',
  ADULT: 'bg-red-500/20 text-red-300',
};


export default function GroupsPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Groups" description="Map original groups from your playlists to custom groups with age ratings." />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Original Groups */}
        <Card>
          <CardHeader>
            <CardTitle>Original Groups</CardTitle>
            <CardDescription>Groups automatically imported from your playlists.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {originalGroups.map((group) => (
              <div key={group.id} className="group flex items-center justify-between rounded-md border p-3">
                <div className="flex items-center gap-3">
                    <GripVertical className="h-5 w-5 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" />
                    <span>{group.title}</span>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground/50 transition-transform group-hover:translate-x-1" />
              </div>
            ))}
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
          <CardContent className="space-y-4">
            {customGroups.map((group) => (
              <Card key={group.id} className="bg-card/50">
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
                        return original ? <Badge key={id} variant="secondary">{original.title}</Badge> : null;
                      })}
                       <Button variant="ghost" size="icon" className="h-6 w-6">
                        <Plus className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
