'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PlaylistSource } from '@/lib/types';

interface PlaylistDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (playlist: Omit<PlaylistSource, 'id' | 'lastImported' | 'status' | 'channelCount' | 'movieCount' | 'showCount'>, id?: string) => void;
  playlist?: PlaylistSource | null;
}

export function PlaylistDialog({ isOpen, onClose, onSave, playlist }: PlaylistDialogProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (playlist) {
        setName(playlist.name);
        setUrl(playlist.url);
      } else {
        setName('');
        setUrl('');
      }
    }
  }, [playlist, isOpen]);

  const handleSave = () => {
    if (name && url) {
      onSave({ name, url }, playlist?.id);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{playlist ? 'Edit Playlist' : 'Import Playlist'}</DialogTitle>
          <DialogDescription>
            {playlist ? 'Update the details for your playlist.' : 'Add a new M3U playlist by entering its name and URL.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="name" className="text-right">
              Name
            </Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="col-span-3"
              placeholder="e.g., My IPTV Provider"
            />
          </div>
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="url" className="text-right">
              URL
            </Label>
            <Input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="col-span-3"
              placeholder="https://provider.com/playlist.m3u"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>Save Playlist</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
