'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { UserAccount, Package as PackageType } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { UserActions } from './user-actions';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';


export const columns: ColumnDef<UserAccount>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => {
        const user = row.original;
        const nameInitial = user.name.charAt(0);
        return (
            <div className="flex items-center gap-3">
                 <Avatar>
                    <AvatarImage src={user.avatarUrl} alt={user.name} />
                    <AvatarFallback>{nameInitial}</AvatarFallback>
                </Avatar>
                <div>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-sm text-muted-foreground">{user.email}</div>
                </div>
            </div>
        )
    }
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = row.getValue('status') as string;
      return (
        <Badge variant={status === 'active' ? 'default' : 'destructive'} className='bg-opacity-20 text-foreground'>
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'assignedPackageIds',
    header: 'Packages',
    cell: ({ row }) => {
      const { firestore, isUserLoading } = useFirebase();
      const packagesQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'packages') : null), [firestore, isUserLoading]);
      const { data: packages, isLoading } = useCollection<PackageType>(packagesQuery);
      
      const packageIds = row.getValue('assignedPackageIds') as string[];
      
      if (isLoading || isUserLoading || !packages) {
        return <Badge variant="outline">Loading...</Badge>;
      }

      const userPackages = packages.filter(p => packageIds.includes(p.id));
      
      return (
        <div className="flex flex-wrap gap-1">
          {userPackages.length > 0 ? userPackages.map(p => <Badge key={p.id} variant="outline">{p.name}</Badge>) : <span className="text-xs text-muted-foreground">No packages</span>}
        </div>
      )
    },
  },
  {
    accessorKey: 'lastSeen',
    header: 'Last Seen',
  },
  {
    id: 'actions',
    cell: ({ row }) => <UserActions user={row.original} />,
  },
];
