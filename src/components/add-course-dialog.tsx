'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronRight, FolderOpen, Loader2, ArrowUp, ChevronDown, GripVertical, Wand2 } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { DialogTrigger } from '@/components/ui/dialog';
import { CourseDetailsForm, emptyCourseDetailsForm } from '@/components/course-details-form';
import { InlineEdit, keepDialogOpenWhileEditing } from '@/components/inline-edit';
import { RenameOptionsPanel } from '@/components/rename-options-panel';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { applyRenameOptions, editRenamedTitle, DEFAULT_RENAME_OPTIONS } from '@/lib/rename-scheme';
import { cn } from '@/lib/utils';
import type {
  BrowseFoldersResponse,
  BrowseFolderEntry,
  PreviewCourseResponse,
} from '@/types';
import type { CourseDetailsFormValue } from '@/components/course-details-form';

// ─── Local preview state types ────────────────────────────────────────────────

interface PreviewLesson {
  id: string;
  title: string;
  filePath: string;
  keepFormatting?: boolean; // see rename-scheme.ts
}

interface PreviewModule {
  id: string;
  title: string;
  folderPath: string;
  lessons: PreviewLesson[];
  collapsed: boolean;
  keepFormatting?: boolean;
}

interface PreviewCourse {
  folderPath: string;
  title: string;
  details: CourseDetailsFormValue;
  modules: PreviewModule[];
}

// ─── SortableLesson ───────────────────────────────────────────────────────────

function SortableLesson({
  lesson,
  onTitleChange,
}: {
  lesson: PreviewLesson;
  onTitleChange: (v: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lesson.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('flex items-center gap-2 py-1', isDragging && 'opacity-40')}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab text-muted-foreground hover:text-foreground flex-shrink-0 touch-none"
        tabIndex={-1}
      >
        <GripVertical className="h-3 w-3" />
      </button>
      <InlineEdit value={lesson.title} onChange={onTitleChange} />
    </div>
  );
}

// ─── SortableModule ───────────────────────────────────────────────────────────

function SortableModule({
  mod,
  moduleIndex,
  onTitleChange,
  onToggleCollapse,
  onLessonTitleChange,
  onLessonReorder,
}: {
  mod: PreviewModule;
  moduleIndex: number;
  onTitleChange: (v: string) => void;
  onToggleCollapse: () => void;
  onLessonTitleChange: (lessonIndex: number, v: string) => void;
  onLessonReorder: (oldIndex: number, newIndex: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: mod.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  const lessonSensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleLessonDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = mod.lessons.findIndex((l) => l.id === active.id);
    const newIndex = mod.lessons.findIndex((l) => l.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onLessonReorder(oldIndex, newIndex);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('border rounded-md p-3', isDragging && 'opacity-40 shadow-lg')}
    >
      <div className="flex items-center gap-2">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab text-muted-foreground hover:text-foreground flex-shrink-0 touch-none"
          tabIndex={-1}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <InlineEdit value={mod.title} onChange={onTitleChange} className="font-medium" />
        <span className="text-xs text-muted-foreground flex-shrink-0">
          {mod.lessons.length} lessons
        </span>
        <button
          onClick={onToggleCollapse}
          className="flex-shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={mod.collapsed ? 'Expand module' : 'Collapse module'}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform', !mod.collapsed && 'rotate-180')} />
        </button>
      </div>

      {!mod.collapsed && (
        <DndContext
          sensors={lessonSensors}
          collisionDetection={closestCenter}
          onDragEnd={handleLessonDragEnd}
        >
          <SortableContext items={mod.lessons.map((l) => l.id)} strategy={verticalListSortingStrategy}>
            <div className="mt-2 pl-4 border-l space-y-0.5">
              {mod.lessons.map((lesson, li) => (
                <SortableLesson
                  key={lesson.id}
                  lesson={lesson}
                  onTitleChange={(v) => onLessonTitleChange(li, v)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

type Step = 'browse' | 'scanning' | 'preview' | 'saving';
type PreviewPanel = 'structure' | 'details';

interface AddCourseDialogProps {
  onSuccess?: () => void;
  children?: React.ReactNode;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AddCourseDialog({ onSuccess, children }: AddCourseDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<Step>('browse');
  const [previewPanel, setPreviewPanel] = useState<PreviewPanel>('structure');

  // Browse state
  const [browseData, setBrowseData] = useState<BrowseFoldersResponse | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);

  // Preview/edit state
  const [preview, setPreview] = useState<PreviewCourse | null>(null);

  // Quick rename: titles in `preview` stay as scanned, `shownModules` has the
  // options applied and is what gets displayed and saved.
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameOptions, setRenameOptions] = useState(DEFAULT_RENAME_OPTIONS);
  const shownModules = useMemo(
    () => applyRenameOptions(preview?.modules ?? [], renameOptions),
    [preview?.modules, renameOptions]
  );

  const { toast } = useToast();

  const moduleSensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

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

  useEffect(() => {
    if (isOpen && step === 'browse' && !browseData) {
      fetchBrowse();
    }
  }, [isOpen, step, browseData, fetchBrowse]);

  const handleNavigate = (path: string) => { fetchBrowse(path); };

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

      setPreview({
        folderPath: data.folderPath,
        title: data.title,
        details: emptyCourseDetailsForm(),
        modules: data.modules.map((m, mi) => ({
          id: `m-${mi}`,
          title: m.title,
          folderPath: m.folderPath,
          collapsed: false,
          lessons: m.lessons.map((l, li) => ({
            id: `m-${mi}-l-${li}`,
            title: l.title,
            filePath: l.filePath,
          })),
        })),
      });

      setRenameOptions(DEFAULT_RENAME_OPTIONS);
      setStep('preview');
      setPreviewPanel('structure');
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to scan folder',
        variant: 'destructive',
      });
      setStep('browse');
    }
  };

  // ── Preview mutations ────────────────────────────────────────────────────────

  const updateModuleTitle = (moduleIndex: number, value: string) => {
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      modules[moduleIndex] = {
        ...modules[moduleIndex],
        ...editRenamedTitle(shownModules[moduleIndex].title, value, renameOptions, renameOptions.numberModules),
      };
      return { ...p, modules };
    });
  };

  const toggleModuleCollapsed = (moduleIndex: number) => {
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      modules[moduleIndex] = { ...modules[moduleIndex], collapsed: !modules[moduleIndex].collapsed };
      return { ...p, modules };
    });
  };

  const setAllCollapsed = (collapsed: boolean) => {
    setPreview((p) =>
      p ? { ...p, modules: p.modules.map((m) => ({ ...m, collapsed })) } : p
    );
  };

  const updateLessonTitle = (moduleIndex: number, lessonIndex: number, value: string) => {
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      const lessons = [...modules[moduleIndex].lessons];
      lessons[lessonIndex] = {
        ...lessons[lessonIndex],
        ...editRenamedTitle(
          shownModules[moduleIndex].lessons[lessonIndex].title,
          value,
          renameOptions,
          renameOptions.numberLessons !== 'none'
        ),
      };
      modules[moduleIndex] = { ...modules[moduleIndex], lessons };
      return { ...p, modules };
    });
  };

  const reorderModules = (oldIndex: number, newIndex: number) => {
    setPreview((p) =>
      p ? { ...p, modules: arrayMove(p.modules, oldIndex, newIndex) } : p
    );
  };

  const reorderLessons = (moduleIndex: number, oldIndex: number, newIndex: number) => {
    setPreview((p) => {
      if (!p) return p;
      const modules = [...p.modules];
      modules[moduleIndex] = {
        ...modules[moduleIndex],
        lessons: arrayMove(modules[moduleIndex].lessons, oldIndex, newIndex),
      };
      return { ...p, modules };
    });
  };

  const handleModuleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !preview) return;
    const oldIndex = preview.modules.findIndex((m) => m.id === active.id);
    const newIndex = preview.modules.findIndex((m) => m.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      reorderModules(oldIndex, newIndex);
    }
  };

  // ── Save ────────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!preview) return;
    setStep('saving');
    try {
      const { details } = preview;
      const body = {
        folderPath: preview.folderPath,
        title: preview.title,
        tags: details.tags,
        description: details.description || undefined,
        source: details.source || undefined,
        originalUrl: details.originalUrl || undefined,
        cost: details.isFree ? 0 : (details.cost !== '' ? Number(details.cost) : undefined),
        currency: !details.isFree && details.currency ? details.currency : undefined,
        availableTill: details.availableTill || undefined,
        modules: shownModules.map((m, mi) => ({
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
    setTimeout(() => {
      setStep('browse');
      setBrowseData(null);
      setPreview(null);
      setRenameOpen(false);
      setRenameOptions(DEFAULT_RENAME_OPTIONS);
      setPreviewPanel('structure');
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
    const relative = currentPath.startsWith(basePath) ? currentPath.slice(basePath.length) : currentPath;
    const segments = relative.split('/').filter(Boolean);

    return (
      <div className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground flex-wrap mb-3">
        <button
          className="hover:text-foreground font-medium shrink-0"
          onClick={() => handleNavigate(basePath)}
        >
          / courses
        </button>
        {segments.map((seg, i) => {
          const segPath = basePath + '/' + segments.slice(0, i + 1).join('/');
          return (
            <React.Fragment key={segPath}>
              {/* <ChevronRight className="h-3 w-3 shrink-0" />  */}
              <div className="gtext-muted-foreground shrink-0"> / </div>
              <button
                className="hover:text-foreground max-w-[16rem] truncate"
                title={seg}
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

  // ── Steps ───────────────────────────────────────────────────────────────────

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

      <ScrollArea className="max-h-[60vh] min-w-0 pr-2">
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
                <span className="flex-1 min-w-0 text-sm font-medium truncate" title={entry.name}>
                  {entry.name}
                </span>
                <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                  {entry.subfolderCount > 0 && `${entry.subfolderCount} folders`}
                  {entry.subfolderCount > 0 && entry.videoCount > 0 && ' · '}
                  {entry.videoCount > 0 && `${entry.videoCount} videos`}
                </span>
                {entry.subfolderCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs shrink-0"
                    onClick={() => handleNavigate(entry.path)}
                  >
                    Browse
                    <ChevronRight className="h-3 w-3 ml-1" />
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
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

  const renderStructurePanel = () => {
    if (!preview) return null;
    const allCollapsed = preview.modules.every((m) => m.collapsed);

    return (
      <>
        <DialogHeader>
          <DialogTitle>Review &amp; Add Course</DialogTitle>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-6 md:flex-row">
          <div className="min-w-0 flex-1 space-y-4 py-2">
            {/* Course title */}
            <div className="space-y-2">
              <Label htmlFor="course-title">Course Title</Label>
              <Input
                id="course-title"
                value={preview.title}
                onChange={(e) => setPreview((p) => (p ? { ...p, title: e.target.value } : p))}
              />
            </div>

            {/* Modules & Lessons */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  Modules &amp; Lessons
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    ({preview.modules.length} modules · drag to reorder · click title to edit)
                  </span>
                </Label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setAllCollapsed(!allCollapsed)}
                >
                  {allCollapsed ? 'Expand all' : 'Collapse all'}
                </Button>
              </div>

              <ScrollArea className="h-[50vh] pr-2">
                <DndContext
                  sensors={moduleSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleModuleDragEnd}
                >
                  <SortableContext
                    items={preview.modules.map((m) => m.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2 pb-2">
                      {shownModules.map((mod, mi) => (
                        <SortableModule
                          key={mod.id}
                          mod={mod}
                          moduleIndex={mi}
                          onTitleChange={(v) => updateModuleTitle(mi, v)}
                          onToggleCollapse={() => toggleModuleCollapsed(mi)}
                          onLessonTitleChange={(li, v) => updateLessonTitle(mi, li, v)}
                          onLessonReorder={(oldIndex, newIndex) => reorderLessons(mi, oldIndex, newIndex)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              </ScrollArea>
            </div>
          </div>

          {renameOpen && (
            <div className="shrink-0 space-y-4 py-2 md:w-60 md:border-l md:pl-6">
              <p className="font-semibold leading-none">Quick rename</p>
              <RenameOptionsPanel value={renameOptions} onChange={setRenameOptions} />
              <Button
                variant="ghost"
                size="sm"
                className="-ml-3"
                onClick={() => setRenameOptions(DEFAULT_RENAME_OPTIONS)}
              >
                Reset options
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={renameOpen ? 'secondary' : 'outline'}
                  size="icon"
                  className="sm:mr-auto"
                  aria-label="Quick rename actions"
                  aria-expanded={renameOpen}
                  onClick={() => setRenameOpen((v) => !v)}
                >
                  <Wand2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Quick rename actions</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button variant="outline" onClick={() => setStep('browse')}>
            ← Back
          </Button>
          <Button variant="outline" onClick={() => setPreviewPanel('details')}>
            Course Details
          </Button>
          <Button onClick={handleSave}>Add Course</Button>
        </DialogFooter>
      </>
    );
  };

  const renderDetailsPanel = () => {
    if (!preview) return null;

    return (
      <>
        <DialogHeader>
          <DialogTitle>Course Details</DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh] pr-2 py-2">
          <CourseDetailsForm
            value={preview.details}
            onChange={(v) => setPreview((p) => (p ? { ...p, details: v } : p))}
          />
        </ScrollArea>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => setPreviewPanel('structure')}>
            ← Back to Preview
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
      <DialogContent
        onEscapeKeyDown={keepDialogOpenWhileEditing}
        className={cn(
          'max-w-2xl max-h-[95vh] overflow-y-auto transition-[max-width]',
          step === 'preview' && previewPanel === 'structure' && renameOpen && 'max-w-4xl'
        )}
      >
        {step === 'browse' && renderBrowseStep()}
        {step === 'scanning' && renderScanningStep()}
        {step === 'preview' && previewPanel === 'structure' && renderStructurePanel()}
        {step === 'preview' && previewPanel === 'details' && renderDetailsPanel()}
        {step === 'saving' && renderSavingStep()}
      </DialogContent>
    </Dialog>
  );
}
