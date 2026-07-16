'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/components/ui/use-toast';
import { courseKeys } from '@/lib/hooks/use-courses';
import { progressKeys } from '@/lib/hooks/use-progress';
import { formatDuration, cn } from '@/lib/utils';
import type {
  Course,
  MissingLessonAction,
  RescanApplyResponse,
  RescanDiffResponse,
  RescanModuleDiff,
} from '@/types';

type Step = 'confirm' | 'scanning' | 'folderMissing' | 'noChanges' | 'diff' | 'applying' | 'result';

interface RescanCourseDialogProps {
  course: Course;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatMaybeDuration(seconds: number | null): string {
  return seconds == null ? 'unknown' : formatDuration(seconds);
}

function willModuleRemain(mod: RescanModuleDiff, action: MissingLessonAction): boolean {
  if (mod.status !== 'removed' || !mod.removedModuleInfo) return false;
  if (action === 'keep') return mod.removedModuleInfo.lessonCount > 0;
  if (action === 'removeAll') return false;
  return mod.removedModuleInfo.anyHasNotesOrBookmarks;
}

export function RescanCourseDialog({ course, open, onOpenChange }: RescanCourseDialogProps) {
  const [step, setStep] = useState<Step>('confirm');
  const [diff, setDiff] = useState<RescanDiffResponse | null>(null);
  const [applyDurationChanges, setApplyDurationChanges] = useState(true);
  const [applyNewLessons, setApplyNewLessons] = useState(true);
  const [missingLessonAction, setMissingLessonAction] = useState<MissingLessonAction>('keep');
  const [renameOverrides, setRenameOverrides] = useState<Set<string>>(new Set());
  const [applyResult, setApplyResult] = useState<RescanApplyResponse | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const resetState = () => {
    setStep('confirm');
    setDiff(null);
    setApplyDurationChanges(true);
    setApplyNewLessons(true);
    setMissingLessonAction('keep');
    setRenameOverrides(new Set());
    setApplyResult(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      onOpenChange(false);
      setTimeout(resetState, 200);
    } else {
      onOpenChange(true);
    }
  };

  const handleStartScan = async () => {
    setStep('scanning');
    try {
      const res = await fetch(`/api/courses/${course.id}/rescan/preview`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to scan course folder');

      const result = data as RescanDiffResponse;
      setDiff(result);

      if (result.folderMissing) {
        setStep('folderMissing');
      } else if (!result.summary.hasAnyChanges) {
        setStep('noChanges');
      } else {
        setStep('diff');
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to scan course folder',
        variant: 'destructive',
      });
      setStep('confirm');
    }
  };

  const toggleRenameOverride = (lessonId: string) => {
    setRenameOverrides((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) next.delete(lessonId);
      else next.add(lessonId);
      return next;
    });
  };

  const handleApply = async () => {
    setStep('applying');
    try {
      const res = await fetch(`/api/courses/${course.id}/rescan/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applyDurationChanges,
          applyNewLessons,
          missingLessonAction,
          renameOverrides: Array.from(renameOverrides).map((lessonId) => ({
            lessonId,
            treatAs: 'removeAndAdd' as const,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Failed to apply rescan');

      const result = data as RescanApplyResponse;
      setApplyResult(result);
      setStep('result');

      queryClient.invalidateQueries({ queryKey: courseKeys.modules(course.id) });
      queryClient.invalidateQueries({ queryKey: courseKeys.detail(course.slug) });
      queryClient.invalidateQueries({ queryKey: courseKeys.lists() });
      queryClient.invalidateQueries({ queryKey: ['course-notes-bookmarks', course.id] });
      queryClient.invalidateQueries({ queryKey: progressKeys.course(course.id) });

      toast({
        title: result.partial ? 'Rescan applied with some errors' : 'Rescan complete',
        description: `${result.lessonsCreated} added · ${result.lessonsRenamed} renamed · ${result.lessonsDurationUpdated} durations updated · ${result.lessonsRemoved} removed`,
        variant: result.partial ? 'destructive' : undefined,
      });
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to apply rescan',
        variant: 'destructive',
      });
      setStep('diff');
    }
  };

  // ── Steps ──────────────────────────────────────────────────────────────

  const renderConfirm = () => (
    <>
      <DialogHeader>
        <DialogTitle>Re-scan Course</DialogTitle>
        <DialogDescription>
          This will update lesson durations and check for new or removed lessons. Notes will not
          be affected. No lessons will be removed without your explicit confirmation.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={() => handleOpenChange(false)}>
          Cancel
        </Button>
        <Button onClick={handleStartScan}>Continue</Button>
      </DialogFooter>
    </>
  );

  const renderScanning = () => (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Scanning course folder…</p>
    </div>
  );

  const renderFolderMissing = () => (
    <>
      <DialogHeader>
        <DialogTitle>Re-scan Course</DialogTitle>
      </DialogHeader>
      <div className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
        Course folder not found at <span className="font-mono break-all">{course.folderPath}</span>{' '}
        — cannot rescan.
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => handleOpenChange(false)}>
          Close
        </Button>
      </DialogFooter>
    </>
  );

  const renderNoChanges = () => (
    <>
      <DialogHeader>
        <DialogTitle>Re-scan Course</DialogTitle>
      </DialogHeader>
      <div className="py-6 text-center text-sm text-muted-foreground">
        No changes found — the course folder matches what&apos;s already in your library.
      </div>
      <DialogFooter>
        <Button onClick={() => handleOpenChange(false)}>Close</Button>
      </DialogFooter>
    </>
  );

  const renderDiff = () => {
    if (!diff) return null;
    const { summary } = diff;

    const wouldChangeDurations = applyDurationChanges && summary.durationChanges > 0;
    const wouldAddLessons = applyNewLessons && (summary.newLessons > 0 || summary.newModules > 0);
    const wouldRemoveLessons = missingLessonAction !== 'keep' && summary.removedLessons > 0;
    const wouldRename = summary.renamedLessons > 0;
    const applyDisabled = !wouldChangeDurations && !wouldAddLessons && !wouldRemoveLessons && !wouldRename;

    const visibleModules = diff.modules.filter(
      (mod) => mod.status !== 'unchanged' || mod.lessons.some((l) => l.type !== 'unchanged')
    );

    return (
      <>
        <DialogHeader>
          <DialogTitle>Review Changes</DialogTitle>
          <DialogDescription>
            Choose which changes to apply, then confirm below.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[45vh] pr-2">
          <div className="space-y-3 py-1">
            {visibleModules.map((mod) => (
              <div key={mod.folderPath} className="border rounded-md p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{mod.title}</span>
                  {mod.status === 'new' && <Badge>New module</Badge>}
                  {mod.status === 'removed' && (
                    <Badge variant="outline" className="text-destructive border-destructive">
                      Removed from disk
                    </Badge>
                  )}
                </div>

                {mod.status === 'removed' && (
                  <p className="text-xs text-muted-foreground">
                    {willModuleRemain(mod, missingLessonAction)
                      ? 'This module will remain in your library, no longer linked to a folder.'
                      : 'This module and all its lessons will be removed.'}
                  </p>
                )}

                <div className="space-y-1.5 pl-2 border-l">
                  {mod.lessons
                    .filter((l) => l.type !== 'unchanged')
                    .map((lesson) => {
                      if (lesson.type === 'durationChanged') {
                        return (
                          <div key={lesson.lessonId} className="text-sm flex items-center gap-2">
                            <span className="truncate">{lesson.title}</span>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              {formatDuration(lesson.oldDuration)} → {formatDuration(lesson.newDuration)}
                            </span>
                          </div>
                        );
                      }
                      if (lesson.type === 'new') {
                        return (
                          <div key={lesson.filePath} className="text-sm flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">New</Badge>
                            <span className="truncate">{lesson.title}</span>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              {formatMaybeDuration(lesson.duration)}
                            </span>
                          </div>
                        );
                      }
                      if (lesson.type === 'removed') {
                        return (
                          <div key={lesson.lessonId} className="text-sm flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-xs text-destructive border-destructive">
                              Missing
                            </Badge>
                            <span className="truncate">{lesson.title}</span>
                            {(lesson.hasNotes || lesson.hasBookmarks) && (
                              <Badge variant="outline" className="text-xs">
                                {[lesson.hasNotes && 'notes', lesson.hasBookmarks && 'bookmarks']
                                  .filter(Boolean)
                                  .join(' & ')}
                              </Badge>
                            )}
                          </div>
                        );
                      }
                      if (lesson.type === 'renamed') {
                        const overridden = renameOverrides.has(lesson.lessonId);
                        return (
                          <div key={lesson.lessonId} className="text-sm space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className="text-xs">
                                {overridden ? 'Treat as remove + add' : `Renamed (${Math.round(lesson.confidence * 100)}%)`}
                              </Badge>
                              <span className="truncate">
                                {lesson.oldTitle} → {lesson.newTitle}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="text-xs text-muted-foreground hover:text-foreground underline ml-1"
                              onClick={() => toggleRenameOverride(lesson.lessonId)}
                            >
                              {overridden ? 'Undo — treat as rename instead' : 'Not a rename? Treat as remove + add instead'}
                            </button>
                          </div>
                        );
                      }
                      return null;
                    })}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center gap-2">
            <Checkbox
              id="rescan-apply-duration"
              checked={applyDurationChanges}
              onCheckedChange={(v) => setApplyDurationChanges(v === true)}
              disabled={summary.durationChanges === 0}
            />
            <Label htmlFor="rescan-apply-duration" className="text-sm font-normal cursor-pointer">
              Update lesson durations ({summary.durationChanges} changed)
            </Label>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="rescan-apply-new"
              checked={applyNewLessons}
              onCheckedChange={(v) => setApplyNewLessons(v === true)}
              disabled={summary.newLessons === 0 && summary.newModules === 0}
            />
            <Label htmlFor="rescan-apply-new" className="text-sm font-normal cursor-pointer">
              Add new lessons ({summary.newLessons} found
              {summary.newModules > 0 ? `, ${summary.newModules} new module(s)` : ''})
            </Label>
          </div>

          {summary.removedLessons > 0 && (
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">
                Missing lessons ({summary.removedLessons} no longer found on disk)
              </Label>
              <div className="space-y-1.5 pl-1">
                {(
                  [
                    ['keep', 'Keep them in the library (no deletion)'],
                    ['removeNoteFree', 'Remove only lessons with no notes or bookmarks'],
                    ['removeAll', 'Remove all missing lessons, including their notes and bookmarks'],
                  ] as Array<[MissingLessonAction, string]>
                ).map(([action, label]) => (
                  <label key={action} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      name="rescan-missing-lesson-action"
                      value={action}
                      checked={missingLessonAction === action}
                      onChange={() => setMissingLessonAction(action)}
                      className="h-4 w-4"
                    />
                    <span className={cn(action === 'removeAll' && 'text-destructive')}>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={applyDisabled}>
            Apply Changes
          </Button>
        </DialogFooter>
      </>
    );
  };

  const renderApplying = () => (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Applying changes…</p>
    </div>
  );

  const renderResult = () => {
    if (!applyResult) return null;
    return (
      <>
        <DialogHeader>
          <DialogTitle>{applyResult.partial ? 'Rescan applied with some errors' : 'Rescan complete'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm">
          <ul className="space-y-1 list-disc pl-4">
            <li>{applyResult.lessonsCreated} lesson(s) added</li>
            <li>{applyResult.lessonsRenamed} lesson(s) renamed</li>
            <li>{applyResult.lessonsDurationUpdated} duration(s) updated</li>
            <li>
              {applyResult.lessonsRemoved} lesson(s) removed
              {applyResult.notesDeleted + applyResult.bookmarksDeleted > 0
                ? ` (${applyResult.notesDeleted} notes, ${applyResult.bookmarksDeleted} bookmarks deleted)`
                : ''}
            </li>
            {applyResult.modulesCreated > 0 && <li>{applyResult.modulesCreated} module(s) added</li>}
            {applyResult.modulesDeleted > 0 && <li>{applyResult.modulesDeleted} module(s) removed</li>}
            {applyResult.modulesOrphaned > 0 && (
              <li>{applyResult.modulesOrphaned} module(s) kept but no longer linked to a folder</li>
            )}
          </ul>
          {applyResult.partial && (
            <div className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-destructive space-y-1">
              <strong>Some changes could not be applied:</strong>
              <ul className="list-disc pl-4">
                {applyResult.errors.map((e, i) => (
                  <li key={i}>
                    {e.stage}: {e.target} — {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => handleOpenChange(false)}>Close</Button>
        </DialogFooter>
      </>
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        {step === 'confirm' && renderConfirm()}
        {step === 'scanning' && renderScanning()}
        {step === 'folderMissing' && renderFolderMissing()}
        {step === 'noChanges' && renderNoChanges()}
        {step === 'diff' && renderDiff()}
        {step === 'applying' && renderApplying()}
        {step === 'result' && renderResult()}
      </DialogContent>
    </Dialog>
  );
}
