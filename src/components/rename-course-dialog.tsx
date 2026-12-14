'use client';

import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/components/ui/use-toast';
import { InlineEdit, keepDialogOpenWhileEditing } from '@/components/inline-edit';
import { RenameOptionsPanel } from '@/components/rename-options-panel';
import { courseKeys } from '@/lib/hooks/use-courses';
import { lessonKeys } from '@/lib/hooks/use-lesson';
import { applyRenameOptions, editRenamedTitle, DEFAULT_RENAME_OPTIONS } from '@/lib/rename-scheme';
import type { Course, ModuleWithLessons, RenameCourseRequest, RenameCourseResponse } from '@/types';

interface RenameCourseDialogProps {
  course: Course;
  modules: ModuleWithLessons[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface EditedTitle {
  title: string;
  keepFormatting?: boolean; // see rename-scheme.ts
}

export function RenameCourseDialog({ course, modules, open, onOpenChange }: RenameCourseDialogProps) {
  const [options, setOptions] = useState(DEFAULT_RENAME_OPTIONS);
  // Names typed by hand, by module or lesson id.
  const [edits, setEdits] = useState<Record<string, EditedTitle>>({});
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const current = useMemo(() => modules.map((m) => ({ ...m, lessons: m.lessons ?? [] })), [modules]);
  const renamed = useMemo(() => {
    const edited = current.map((m) => ({
      ...m,
      ...edits[m.id],
      lessons: m.lessons.map((l) => ({ ...l, ...edits[l.id] })),
    }));
    return applyRenameOptions(edited, options);
  }, [current, edits, options]);

  const changes = useMemo<RenameCourseRequest>(() => {
    const changed = (before: { id: string; title: string }[], after: { id: string; title: string }[]) =>
      after.filter((item, i) => item.title !== before[i].title).map(({ id, title }) => ({ id, title }));
    return {
      modules: changed(current, renamed),
      lessons: changed(current.flatMap((m) => m.lessons), renamed.flatMap((m) => m.lessons)),
    };
  }, [current, renamed]);
  const changeCount = changes.modules.length + changes.lessons.length;

  const handleEdit = (item: { id: string; title: string }, value: string, numbered: boolean) =>
    setEdits((prev) => ({ ...prev, [item.id]: editRenamedTitle(item.title, value, options, numbered) }));

  const close = () => {
    onOpenChange(false);
    setTimeout(() => {
      setOptions(DEFAULT_RENAME_OPTIONS);
      setEdits({});
    }, 200);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (isSaving) return;
    if (nextOpen) onOpenChange(true);
    else close();
  };

  const handleApply = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/courses/${course.id}/rename`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rename the course content');

      const { renamed: renamedCount, failed } = data as RenameCourseResponse;
      toast(
        failed > 0
          ? {
              title: 'Some names could not be changed',
              description: `${renamedCount} changed, ${failed} failed.`,
              variant: 'destructive',
            }
          : { title: 'Names updated', description: `${renamedCount} module and lesson names changed.` }
      );
      close();
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to rename the course content',
        variant: 'destructive',
      });
    } finally {
      queryClient.invalidateQueries({ queryKey: courseKeys.modules(course.id) });
      queryClient.invalidateQueries({ queryKey: lessonKeys.all });
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-4xl max-h-[95vh] overflow-y-auto"
        onEscapeKeyDown={keepDialogOpenWhileEditing}
      >
        <DialogHeader>
          <DialogTitle>Apply course renaming</DialogTitle>
          <DialogDescription>
            Use the options, or click a name to edit it. Files on disk, progress and notes are not affected.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-6 md:flex-row">
          <ScrollArea className="h-[40vh] min-w-0 pr-2 md:h-[60vh] md:flex-1">
            <div className="space-y-2 pb-2">
              {renamed.map((mod) => (
                <div key={mod.id} className="border rounded-md p-3">
                  <div className="flex">
                    <InlineEdit
                      value={mod.title}
                      onChange={(v) => handleEdit(mod, v, options.numberModules)}
                      className="font-medium"
                    />
                  </div>
                  <div className="mt-2 pl-4 border-l space-y-0.5">
                    {mod.lessons.map((lesson) => (
                      <div key={lesson.id} className="flex py-1">
                        <InlineEdit
                          value={lesson.title}
                          onChange={(v) => handleEdit(lesson, v, options.numberLessons !== 'none')}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="shrink-0 md:w-60 md:border-l md:pl-6">
            <RenameOptionsPanel value={options} onChange={setOptions} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={isSaving || changeCount === 0}>
            {isSaving ? 'Applying…' : changeCount > 0 ? `Apply (${changeCount} ${changeCount === 1 ? 'change' : 'changes'})` : 'Apply'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
