'use client';

import * as React from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Checkbox } from '@/components/ui/checkbox';
import Image from 'next/image';
import type { ContentItem } from '@/lib/types';

interface GroupedContentListProps {
  content: ContentItem[];
  rowSelection: Record<string, boolean>;
  onRowSelectionChange: (updater: React.SetStateAction<Record<string, boolean>>) => void;
}

export function GroupedContentList({ content, rowSelection, onRowSelectionChange }: GroupedContentListProps) {
  const groupedContent = React.useMemo(() => {
    return content.reduce((acc, item) => {
      const groupTitle = item.originalGroupTitle || 'Uncategorized';
      if (!acc[groupTitle]) {
        acc[groupTitle] = [];
      }
      acc[groupTitle].push(item);
      return acc;
    }, {} as Record<string, ContentItem[]>);
  }, [content]);

  const sortedGroupTitles = React.useMemo(() => Object.keys(groupedContent).sort(), [groupedContent]);

  const handleGroupCheckedChange = (groupTitle: string, checked: boolean) => {
    const groupItemIds = groupedContent[groupTitle].map(item => item.id);
    onRowSelectionChange(prev => {
      const newSelection = { ...prev };
      if (checked) {
        groupItemIds.forEach(id => {
          newSelection[id] = true;
        });
      } else {
        groupItemIds.forEach(id => {
          delete newSelection[id];
        });
      }
      return newSelection;
    });
  };

  const handleItemCheckedChange = (itemId: string, checked: boolean) => {
    onRowSelectionChange(prev => {
        const newSelection = { ...prev };
        if (checked) {
            newSelection[itemId] = true;
        } else {
            delete newSelection[itemId];
        }
        return newSelection;
    });
  };

  const selectedItemsInTab = Object.keys(rowSelection).filter(id => content.some(c => c.id === id && rowSelection[id])).length;
  
  return (
    <div>
        <Accordion type="multiple" className="w-full border-b">
        {sortedGroupTitles.map(groupTitle => {
            const groupItems = groupedContent[groupTitle];
            const allInGroupSelected = groupItems.every(item => rowSelection[item.id]);
            const someInGroupSelected = !allInGroupSelected && groupItems.some(item => rowSelection[item.id]);

            return (
            <AccordionItem value={groupTitle} key={groupTitle}>
                <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3 w-full">
                    <Checkbox
                    id={`group-select-${groupTitle}`}
                    checked={someInGroupSelected ? 'indeterminate' : allInGroupSelected}
                    onCheckedChange={(checked) => handleGroupCheckedChange(groupTitle, !!checked)}
                    onClick={(e) => e.stopPropagation()} // prevent accordion from toggling
                    aria-label={`Select all in ${groupTitle}`}
                    />
                    <label htmlFor={`group-select-${groupTitle}`} className="font-medium cursor-pointer" onClick={(e) => e.stopPropagation()}>
                    {groupTitle} ({groupItems.length})
                    </label>
                </div>
                </AccordionTrigger>
                <AccordionContent>
                <div className="flex flex-col gap-2 pl-8">
                    {groupItems.map(item => (
                    <div key={item.id} className="flex items-center gap-3 rounded-md p-2 hover:bg-muted">
                        <Checkbox
                        id={`item-select-${item.id}`}
                        checked={!!rowSelection[item.id]}
                        onCheckedChange={(checked) => handleItemCheckedChange(item.id, !!checked)}
                        aria-label={`Select ${item.title}`}
                        />
                        <Image 
                        src={item.posterUrl}
                        alt={item.title}
                        width={40}
                        height={item.type === 'tv' ? 30 : 60}
                        className="rounded-md object-cover bg-muted"
                        unoptimized
                        />
                        <label htmlFor={`item-select-${item.id}`} className="font-medium cursor-pointer flex-1">{item.title}</label>
                    </div>
                    ))}
                </div>
                </AccordionContent>
            </AccordionItem>
            );
        })}
        </Accordion>
         <div className="flex items-center justify-end space-x-2 py-4">
            <div className="flex-1 text-sm text-muted-foreground">
                {selectedItemsInTab} of{' '}
                {content.length} row(s) selected.
            </div>
        </div>
    </div>
  );
}
