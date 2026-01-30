'use client';

import React, { useState } from 'react';
import { Bookmark, Plus, Trash2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { formatDuration, cn } from '@/lib/utils';
import type { Bookmark as BookmarkType } from '@/types';

interface BookmarkListProps {
  bookmarks: BookmarkType[];
  currentTime?: number;
  onAdd: (timestamp: number, label: string) => void;
  onDelete: (bookmarkId: string) => void;
  onSeek: (timestamp: number) => void;
  className?: string;
}

export function BookmarkList({
  bookmarks,
  currentTime = 0,
  onAdd,
  onDelete,
  onSeek,
  className,
}: BookmarkListProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');

  const sortedBookmarks = [...bookmarks].sort((a, b) => a.timestamp - b.timestamp);

  const handleAdd = () => {
    if (newLabel.trim()) {
      onAdd(currentTime, newLabel.trim());
      setNewLabel('');
      setIsDialogOpen(false);
    }
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <Bookmark className="h-4 w-4" />
          Bookmarks
        </h3>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Bookmark</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>Timestamp: {formatDuration(currentTime)}</span>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bookmark-label">Label</Label>
                <Input
                  id="bookmark-label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Enter bookmark label..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleAdd();
                    }
                  }}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAdd} disabled={!newLabel.trim()}>
                Add Bookmark
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {sortedBookmarks.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          No bookmarks yet. Add one to mark important moments.
        </p>
      ) : (
        <ScrollArea className="max-h-[300px]">
          <div className="space-y-2">
            {sortedBookmarks.map((bookmark) => (
              <div
                key={bookmark.id}
                className="flex items-center gap-2 p-2 rounded-md hover:bg-muted group"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 font-mono text-xs"
                  onClick={() => onSeek(bookmark.timestamp)}
                >
                  {formatDuration(bookmark.timestamp)}
                </Button>

                <span
                  className="flex-1 text-sm truncate cursor-pointer hover:text-primary"
                  onClick={() => onSeek(bookmark.timestamp)}
                >
                  {bookmark.label}
                </span>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                  onClick={() => onDelete(bookmark.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
