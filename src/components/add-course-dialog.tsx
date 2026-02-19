'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ChevronRight, FolderOpen, Loader2, ArrowUp, ArrowDown } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { useTags } from '@/lib/hooks/use-courses';
import type {
  BrowseFoldersResponse,
  BrowseFolderEntry,
  PreviewCourseResponse,
  Tag,
} from '@/types';

// ─── Local preview state types ────────────────────────────────────────────────

interface PreviewLesson {
  id: string;
  title: string;
  filePath: string;
}

interface PreviewModule {
  id: string;
  title: string;
  folderPath: string;
  lessons: PreviewLesson[];
}

interface PreviewCourse {
  folderPath: string;
  title: string;
  tags: string[];
  modules: PreviewModule[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function moveItem<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const next = i + dir;
  if (next < 0 || next >= arr.length) return arr;
  const copy = [...arr];
  [copy[i], copy[next]] = [copy[next], copy[i]];
  return copy;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface AddCourseDialogProps {
  onSuccess?: () => void;
  children?: React.ReactNode;
}

type Step = 'browse' | 'scanning' | 'preview' | 'saving';

export function AddCourseDialog({ onSuccess, children }: AddCourseDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<Step>('browse');

  // Browse state
  const [browseData, setBrowseData] = useState<BrowseFoldersResponse | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);

  // Preview/edit state
  const [preview, setPreview] = useState<PreviewCourse | null>(null);

  const { toast } = useToast();
  const { data: allTags } = useTags();

  // ── Browse ──────────────────────────────────────────────────────────────────

  const fetchBrowse = useCallback(async (path?: string) => {
    setBrowseLoading(true);
    try {
      const url = path
        ? `/api/folders/browse?path=${encodeURIComponent(path)}`
        : '/api/folders/browse';
      const res = await fetch(url);
      const data: BrowseFoldersResponse = await res.json();
      if (!res.ok) throw new Error((data as any).error || 'Failed to browse');
      setBrowseData(data);
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to browse folders',
        variant: 'destructive',
      });
    } finally {
      setBrowseLoading(false);
    }
  }, [toast]);

  // Load root when dialog opens
  useEffect(() => {
    if (isOpen && step === 'browse' && !browseData) {
      fetchBrowse();
    }
  }, [isOpen, step, browseData, fetchBrowse]);

  const handleNavigate = (path: string) => {
    fetchBrowse(path);
  };

  const handleSelectFolder = async (folderPath: string) => {
    setStep('scanning');

    try {
      const res = await fetch('/api/courses/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderPath }),
      });
      const data: PreviewCourseResponse = await res.json();

      if (!res.ok) throw new Error((data as any).error || 'Failed to scan folder');

      // Convert to editable state with stable IDs
      setPreview({
        folderPath: data.folderPath,
        title: data.title,
        tags: [],
        modules: data.modules.map((m, mi) => ({
          id: `m-${mi}`,
          title: m.title,
          folderPath: m.folderPath,
          lessons: m.lessons.map((l, li) => ({
            id: `m-${mi}-l-${li}`,
            title: l.title,
            filePath: l.filePath,
          })),
        })),
      });

      setStep('preview');
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to scan folder',
        variant: 'destructive',
      });
      setStep('browse');
    }
  };

  // ── Preview editing ─────────────────────────────────────────────────────────

  const toggleTag = (tagId: string) => {
    if (!preview) return;
    setPreview((p) =>
      p
        ? {
            ...p,
            tags: p.tags.includes(tagId)
              ? p.tags.filter((t) => t !== tagId)
              : [...p.tags, tagId],
          }
        : p
    );
  };

  const updateModuleTitle = (moduleIndex: number, value: string) => {
    if (!preview) return;
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      modules[moduleIndex] = { ...modules[moduleIndex], title: value };
      return { ...p, modules };
    });
  };

  const moveModule = (index: number, dir: -1 | 1) => {
    if (!preview) return;
    setPreview((p) => (p ? { ...p, modules: moveItem(p.modules, index, dir) } : p));
  };

  const updateLessonTitle = (moduleIndex: number, lessonIndex: number, value: string) => {
    if (!preview) return;
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      const lessons = [...modules[moduleIndex].lessons];
      lessons[lessonIndex] = { ...lessons[lessonIndex], title: value };
      modules[moduleIndex] = { ...modules[moduleIndex], lessons };
      return { ...p, modules };
    });
  };

  const moveLesson = (moduleIndex: number, lessonIndex: number, dir: -1 | 1) => {
    if (!preview) return;
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      modules[moduleIndex] = {
        ...modules[moduleIndex],
        lessons: moveItem(modules[moduleIndex].lessons, lessonIndex, dir),
      };
      return { ...p, modules };
    });
  };

  // ── Save ────────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!preview) return;
    setStep('saving');

    try {
      const body = {
        folderPath: preview.folderPath,
        title: preview.title,
        tags: preview.tags,
        modules: preview.modules.map((m, mi) => ({
          title: m.title,
          folderPath: m.folderPath,
          sortOrder: mi + 1,
          lessons: m.lessons.map((l, li) => ({
            title: l.title,
            filePath: l.filePath,
            sortOrder: li + 1,
          })),
        })),
      };

      const res = await fetch('/api/courses/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to create course');

      toast({
        title: 'Course added',
        description: `Added "${data.course.title}" with ${data.modulesCount} modules and ${data.lessonsCount} lessons`,
      });

      handleClose();
      onSuccess?.();
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to add course',
        variant: 'destructive',
      });
      setStep('preview');
    }
  };

  // ── Dialog open/close ───────────────────────────────────────────────────────

  const handleClose = () => {
    setIsOpen(false);
    // Reset after animation
    setTimeout(() => {
      setStep('browse');
      setBrowseData(null);
      setPreview(null);
    }, 200);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) handleClose();
    else setIsOpen(true);
  };

  // ── Breadcrumb ──────────────────────────────────────────────────────────────

  const renderBreadcrumb = () => {
    if (!browseData) return null;

    const { basePath, currentPath } = browseData;
    const relative = currentPath.startsWith(basePath)
      ? currentPath.slice(basePath.length)
      : currentPath;

    const segments = relative.split('/').filter(Boolean);

    return (
      <div className="flex items-center gap-1 text-sm text-muted-foreground flex-wrap mb-3">
        <button
          className="hover:text-foreground font-medium"
          onClick={() => handleNavigate(basePath)}
        >
          root
        </button>
        {segments.map((seg, i) => {
          const segPath = basePath + '/' + segments.slice(0, i + 1).join('/');
          return (
            <React.Fragment key={segPath}>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <button
                className="hover:text-foreground"
                onClick={() => handleNavigate(segPath)}
              >
                {seg}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const renderBrowseStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Add Course</DialogTitle>
      </DialogHeader>

      {renderBreadcrumb()}

      {browseData?.parentPath && (
        <Button
          variant="ghost"
          size="sm"
          className="mb-2 -ml-1"
          onClick={() => handleNavigate(browseData.parentPath!)}
        >
          <ArrowUp className="h-4 w-4 mr-1" />
          Up
        </Button>
      )}

      <ScrollArea className="max-h-[60vh] pr-2">
        {browseLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : browseData?.entries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No subfolders found in this directory.
          </p>
        ) : (
          <div className="space-y-1">
            {browseData?.entries.map((entry: BrowseFolderEntry) => (
              <div
                key={entry.path}
                className="flex items-center gap-2 px-2 py-2 rounded-md hover:bg-muted/50 group"
              >
                <FolderOpen className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="flex-1 text-sm font-medium truncate">{entry.name}</span>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {entry.subfolderCount > 0 && `${entry.subfolderCount} folders`}
                  {entry.subfolderCount > 0 && entry.videoCount > 0 && ' · '}
                  {entry.videoCount > 0 && `${entry.videoCount} videos`}
                </span>
                {entry.subfolderCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleNavigate(entry.path)}
                  >
                    Browse
                    <ChevronRight className="h-3 w-3 ml-1" />
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => handleSelectFolder(entry.path)}
                >
                  Add as Course
                </Button>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <DialogFooter className="mt-4">
        <Button variant="outline" onClick={handleClose}>
          Cancel
        </Button>
      </DialogFooter>
    </>
  );

  const renderScanningStep = () => (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Scanning folder…</p>
    </div>
  );

  const renderPreviewStep = () => {
    if (!preview) return null;

    return (
      <>
        <DialogHeader>
          <DialogTitle>Review &amp; Add Course</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Course title */}
          <div className="space-y-2">
            <Label htmlFor="course-title">Course Title</Label>
            <Input
              id="course-title"
              value={preview.title}
              onChange={(e) => setPreview((p) => (p ? { ...p, title: e.target.value } : p))}
            />
          </div>

          {/* Tags */}
          {allTags && allTags.length > 0 && (
            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag: Tag) => (
                  <label key={tag.id} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={preview.tags.includes(tag.id)}
                      onCheckedChange={() => toggleTag(tag.id)}
                    />
                    <Badge
                      variant="outline"
                      style={{ borderColor: tag.color, color: tag.color }}
                    >
                      {tag.name}
                    </Badge>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Modules & Lessons */}
          <div className="space-y-2">
            <Label>Modules &amp; Lessons</Label>
            <ScrollArea className="max-h-[50vh] pr-2">
              <div className="space-y-3">
                {preview.modules.map((mod, mi) => (
                  <div key={mod.id} className="border rounded-md p-3 space-y-2">
                    {/* Module row */}
                    <div className="flex items-center gap-2">
                      <Input
                        className="h-8 text-sm font-medium"
                        value={mod.title}
                        onChange={(e) => updateModuleTitle(mi, e.target.value)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        disabled={mi === 0}
                        onClick={() => moveModule(mi, -1)}
                        aria-label="Move module up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        disabled={mi === preview.modules.length - 1}
                        onClick={() => moveModule(mi, 1)}
                        aria-label="Move module down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </Button>
                    </div>

                    {/* Lessons */}
                    <div className="space-y-1 pl-4 border-l">
                      {mod.lessons.map((lesson, li) => (
                        <div key={lesson.id} className="flex items-center gap-2">
                          <Input
                            className="h-7 text-xs"
                            value={lesson.title}
                            onChange={(e) => updateLessonTitle(mi, li, e.target.value)}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0"
                            disabled={li === 0}
                            onClick={() => moveLesson(mi, li, -1)}
                            aria-label="Move lesson up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0"
                            disabled={li === mod.lessons.length - 1}
                            onClick={() => moveLesson(mi, li, 1)}
                            aria-label="Move lesson down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button
            variant="outline"
            onClick={() => setStep('browse')}
          >
            ← Back
          </Button>
          <Button onClick={handleSave}>Add Course</Button>
        </DialogFooter>
      </>
    );
  };

  const renderSavingStep = () => (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Saving course…</p>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children || (
          <Button>
            <FolderOpen className="h-4 w-4 mr-2" />
            Add Course
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        {step === 'browse' && renderBrowseStep()}
        {step === 'scanning' && renderScanningStep()}
        {step === 'preview' && renderPreviewStep()}
        {step === 'saving' && renderSavingStep()}
      </DialogContent>
    </Dialog>
  );
}
