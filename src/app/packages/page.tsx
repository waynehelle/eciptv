import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { customGroups, packages } from '@/lib/data';
import { Clapperboard, MoreVertical, Package, Plus, Tv } from 'lucide-react';

export default function PackagesPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Packages" description="Create and manage content packages for your users.">
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Package
        </Button>
      </PageHeader>
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => (
          <Card key={pkg.id}>
            <CardHeader>
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            {pkg.kind === 'tv' && <Tv className="h-6 w-6" />}
                            {pkg.kind === 'movie' && <Clapperboard className="h-6 w-6" />}
                            {pkg.kind === 'mixed' && <Package className="h-6 w-6" />}
                            {pkg.kind === 'show' && <Clapperboard className="h-6 w-6" />}
                        </div>
                        <div>
                            <CardTitle className="font-headline text-lg">{pkg.name}</CardTitle>
                            <CardDescription>{pkg.kind.charAt(0).toUpperCase() + pkg.kind.slice(1)} Package</CardDescription>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-muted-foreground mb-2">Included Groups:</p>
                <div className="flex flex-wrap gap-2">
                    {pkg.customGroupIds.map((id) => {
                        const group = customGroups.find(g => g.id === id);
                        return group ? <Badge key={id} variant="secondary">{group.name}</Badge> : null;
                    })}
                </div>
            </CardContent>
            <CardFooter className="flex items-center justify-between">
                 <div className="text-sm text-muted-foreground">
                    {pkg.customGroupIds.length} groups
                 </div>
                 <div className="flex items-center gap-2">
                    <Switch id={`status-${pkg.id}`} defaultChecked={pkg.status === 'enabled'}/>
                    <label htmlFor={`status-${pkg.id}`} className="text-sm font-medium">
                        {pkg.status === 'enabled' ? 'Enabled' : 'Disabled'}
                    </label>
                 </div>
            </CardFooter>
          </Card>
        ))}
        <Card className="flex items-center justify-center border-2 border-dashed">
            <Button variant="ghost" className="h-full w-full">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Plus className="h-8 w-8" />
                    <span className="text-sm font-medium">Create New Package</span>
                </div>
            </Button>
        </Card>
      </div>
    </div>
  );
}
