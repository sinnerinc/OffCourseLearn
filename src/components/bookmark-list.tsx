'use client';

import React from 'react';
import { Bookmark, Plus, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDuration, cn } from '@/lib/utils';
import type { Bookmark as BookmarkType } from '@/types';

interface BookmarkListProps {
  bookmarks: BookmarkType[];
  onAddBookmark: () => void;
  onEdit: (bookmark: BookmarkType) => void;
  onDelete: (bookmarkId: string) => void;
  onSeek: (timestamp: number) => void;
  className?: string;
}

export function BookmarkList({
  bookmarks,
  onAddBookmark,
  onEdit,
  onDelete,
  onSeek,
  className,
}: BookmarkListProps) {
  const sortedBookmarks = [...bookmarks].sort((a, b) => a.timestamp - b.timestamp);

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <Bookmark className="h-4 w-4" />
          Bookmarks
        </h3>

        <Button variant="outline" size="sm" onClick={onAddBookmark}>
          <Plus className="h-4 w-4 mr-1" />
          Add
        </Button>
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
                className="flex items-start gap-2 p-2 rounded-md hover:bg-muted group"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 font-mono text-xs"
                  onClick={() => onSeek(bookmark.timestamp)}
                >
                  {formatDuration(bookmark.timestamp)}
                </Button>

                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => onSeek(bookmark.timestamp)}
                >
                  <div className="text-sm truncate hover:text-primary">{bookmark.label}</div>
                  {bookmark.note && (
                    <div className="text-xs text-muted-foreground truncate">{bookmark.note}</div>
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => onEdit(bookmark)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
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
