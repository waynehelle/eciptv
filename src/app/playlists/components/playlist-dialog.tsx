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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { PlaylistSource } from '@/lib/types';

interface PlaylistDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (playlist: Omit<PlaylistSource, 'id' | 'lastImported' | 'status' | 'channelCount' | 'movieCount' | 'showCount'>, id?: string) => void;
  playlist?: PlaylistSource | null;
}

export function PlaylistDialog({ isOpen, onClose, onSave, playlist }: PlaylistDialogProps) {
  const [playlistType, setPlaylistType] = useState<'m3u' | 'xtream'>('m3u');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [host, setHost] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (playlist) {
        setPlaylistType(playlist.type);
        setName(playlist.name);
        if (playlist.type === 'm3u') {
          setUrl(playlist.url || '');
        } else {
          setHost(playlist.host || '');
          setUsername(playlist.username || '');
          setPassword(playlist.password || '');
        }
      } else {
        // Reset to default for new playlist
        setPlaylistType('m3u');
        setName('');
        setUrl('');
        setHost('');
        setUsername('');
        setPassword('');
      }
    }
  }, [playlist, isOpen]);

  const handleSave = () => {
    if (playlistType === 'm3u') {
      if (name && url) {
        onSave({ type: 'm3u', name, url }, playlist?.id);
        onClose();
      }
    } else { // xtream
      if (name && host && username && password) {
        onSave({ type: 'xtream', name, host, username, password }, playlist?.id);
        onClose();
      }
    }
  };

  const isSaveDisabled = () => {
    if (!name) return true;
    if (playlistType === 'm3u' && !url) return true;
    if (playlistType === 'xtream' && (!host || !username || !password)) return true;
    return false;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{playlist ? 'Edit Playlist' : 'Import Playlist'}</DialogTitle>
          <DialogDescription>
            {playlist ? 'Update the details for your playlist.' : 'Add a new playlist by selecting a type and entering the details.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right">
              Type
            </Label>
            <div className="col-span-3">
              <Select value={playlistType} onValueChange={(v) => setPlaylistType(v as 'm3u' | 'xtream')} disabled={!!playlist}>
                  <SelectTrigger>
                      <SelectValue placeholder="Select playlist type" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="m3u">M3U Playlist</SelectItem>
                      <SelectItem value="xtream">Xtream Codes</SelectItem>
                  </SelectContent>
              </Select>
            </div>
          </div>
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

          {playlistType === 'm3u' && (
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
          )}

          {playlistType === 'xtream' && (
            <>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="host" className="text-right">
                  Host
                </Label>
                <Input
                  id="host"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  className="col-span-3"
                  placeholder="http://provider.com:8080"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="username" className="text-right">
                  Username
                </Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="col-span-3"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="password" className="text-right">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="col-span-3"
                />
              </div>
            </>
          )}

        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaveDisabled()}>Save Playlist</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
