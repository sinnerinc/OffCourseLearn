'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCurrentUser } from '@/lib/hooks/use-auth';

interface LessonDetails {
  title: string;
  filePath: string;
  fileExists: boolean;
  fileSize: number | null;
  mimeType: string;
  duration: number | null;
  safariCompatible: boolean;
}

interface LessonDetailsDialogProps {
  lessonId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLessonUpdated?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function LessonDetailsDialog({ lessonId, open, onOpenChange, onLessonUpdated }: LessonDetailsDialogProps) {
  const { isAdmin } = useCurrentUser();
  const [details, setDetails] = useState<LessonDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Title editing
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);

  // File path editing
  const [editingPath, setEditingPath] = useState(false);
  const [pathDraft, setPathDraft] = useState('');
  const [savingPath, setSavingPath] = useState(false);

  const pathInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || !lessonId) return;
    setLoading(true);
    setError(null);
    setDetails(null);
    setEditingTitle(false);
    setEditingPath(false);
    fetch(`/api/lessons/${lessonId}/details`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setDetails(data);
        setTitleDraft(data.title);
        setPathDraft(data.filePath);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open, lessonId]);

  useEffect(() => {
    if (editingPath && pathInputRef.current) {
      pathInputRef.current.focus();
      pathInputRef.current.select();
    }
  }, [editingPath]);

  const saveTitle = async () => {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === details?.title) {
      setEditingTitle(false);
      setTitleDraft(details?.title ?? '');
      return;
    }
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDetails((d) => d ? { ...d, title: trimmed } : d);
      setEditingTitle(false);
      onLessonUpdated?.();
    } catch {
      setTitleDraft(details?.title ?? '');
      setEditingTitle(false);
    } finally {
      setSavingTitle(false);
    }
  };

  const savePath = async () => {
    const trimmed = pathDraft.trim();
    if (!trimmed || trimmed === details?.filePath) {
      setEditingPath(false);
      setPathDraft(details?.filePath ?? '');
      return;
    }
    setSavingPath(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: trimmed }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // Re-fetch details so fileExists / fileSize refresh
      const detailsRes = await fetch(`/api/lessons/${lessonId}/details`);
      if (detailsRes.ok) {
        const data = await detailsRes.json();
        setDetails(data);
        setPathDraft(data.filePath);
      }
      setEditingPath(false);
      onLessonUpdated?.();
    } catch {
      setPathDraft(details?.filePath ?? '');
      setEditingPath(false);
    } finally {
      setSavingPath(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Lesson Details</DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-destructive py-4">
            <XCircle className="h-4 w-4 shrink-0" />
            <span className="text-sm">Failed to load details: {error}</span>
          </div>
        )}

        {details && (
          <TooltipProvider>
            <dl className="space-y-4 text-sm">

              {/* Title */}
              <div>
                <dt className="text-muted-foreground mb-1">Title</dt>
                <dd>
                  {editingTitle ? (
                    <input
                      className="w-full bg-transparent border-b border-primary outline-none text-sm py-0.5"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onBlur={saveTitle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); saveTitle(); }
                        if (e.key === 'Escape') { setTitleDraft(details.title); setEditingTitle(false); }
                      }}
                      disabled={savingTitle}
                      autoFocus
                    />
                  ) : (
                    <span
                      className={isAdmin ? 'cursor-pointer hover:text-primary' : undefined}
                      title={isAdmin ? 'Click to edit' : undefined}
                      onClick={isAdmin ? () => { setTitleDraft(details.title); setEditingTitle(true); } : undefined}
                    >
                      {details.title}
                    </span>
                  )}
                </dd>
              </div>

              {/* File path */}
              <div>
                <dt className="text-muted-foreground mb-1 flex items-center gap-2">
                  File path
                  {!editingPath && isAdmin && (
                    <button
                      className="text-xs text-primary hover:underline"
                      onClick={() => { setPathDraft(details.filePath); setEditingPath(true); }}
                    >
                      (modify)
                    </button>
                  )}
                </dt>
                {editingPath ? (
                  <dd className="space-y-2">
                    <Input
                      ref={pathInputRef}
                      className="font-mono text-xs h-8"
                      value={pathDraft}
                      onChange={(e) => setPathDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') savePath();
                        if (e.key === 'Escape') { setPathDraft(details.filePath); setEditingPath(false); }
                      }}
                      disabled={savingPath}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" className="h-7 text-xs" onClick={savePath} disabled={savingPath}>
                        {savingPath ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Save'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => { setPathDraft(details.filePath); setEditingPath(false); }}
                        disabled={savingPath}
                      >
                        Cancel
                      </Button>
                    </div>
                  </dd>
                ) : (
                  <dd className="font-mono text-xs break-all bg-muted px-2 py-1.5 rounded flex items-start gap-2">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="shrink-0 mt-0.5">
                          {details.fileExists ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-destructive" />
                          )}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {details.fileExists ? 'File exists' : 'File not found on disk'}
                      </TooltipContent>
                    </Tooltip>
                    {details.filePath}
                  </dd>
                )}
              </div>

              {details.fileSize !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">File size</dt>
                  <dd>{formatBytes(details.fileSize)}</dd>
                </div>
              )}

              {!!details.duration && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Duration</dt>
                  <dd>{formatDuration(details.duration)}</dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt className="text-muted-foreground">Format</dt>
                <dd className="font-mono">{details.mimeType}</dd>
              </div>

              {!details.fileExists && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive text-xs">
                  The video file was not found at the stored path. The file may have been moved or deleted.
                </div>
              )}

              {!details.safariCompatible && details.fileExists && (
                <div className="rounded-md border border-yellow-500/50 bg-yellow-500/10 px-3 py-2 text-yellow-700 dark:text-yellow-400 text-xs">
                  This file format ({details.mimeType}) is not supported by Safari. To watch on iPad, convert the file to MP4 (H.264).
                </div>
              )}
            </dl>
          </TooltipProvider>
        )}
      </DialogContent>
    </Dialog>
  );
}
