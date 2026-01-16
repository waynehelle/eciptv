'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { ContentItem, CustomGroup } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import Image from 'next/image';

export const columns = (customGroups: CustomGroup[]): ColumnDef<ContentItem>[] => [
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
        onClick={(e) => e.stopPropagation()}
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: 'title',
    header: 'Title',
    cell: ({ row }) => {
      const item = row.original;
      return (
        <div className="flex items-center gap-3">
            <Image 
                src={item.posterUrl}
                alt={item.title}
                width={40}
                height={60}
                className="rounded-md object-cover bg-muted"
                unoptimized
            />
          <span className="font-medium">{item.title}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'type',
    header: 'Type',
     cell: ({ row }) => {
      const type = row.getValue('type') as string;
      return <Badge variant="outline">{type.charAt(0).toUpperCase() + type.slice(1)}</Badge>
     }
  },
  {
    accessorKey: 'groupId',
    header: 'Assigned Group',
    cell: ({ row }) => {
      const groupId = row.getValue('groupId') as string | null;
      if (!groupId) {
        return <span className="text-muted-foreground">Not Assigned</span>;
      }
      const group = customGroups.find(g => g.id === groupId);
      return group ? <Badge variant="secondary">{group.name}</Badge> : <span className="text-muted-foreground">Unknown Group</span>;
    },
  },
];
