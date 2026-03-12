'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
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

interface LessonDetails {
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

export function LessonDetailsDialog({ lessonId, open, onOpenChange }: LessonDetailsDialogProps) {
  const [details, setDetails] = useState<LessonDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !lessonId) return;
    setLoading(true);
    setError(null);
    setDetails(null);
    fetch(`/api/lessons/${lessonId}/details`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setDetails(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open, lessonId]);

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
              <div>
                <dt className="text-muted-foreground mb-1">File path</dt>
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
