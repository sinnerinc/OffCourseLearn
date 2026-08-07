'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Progress } from '@/components/ui/progress';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn, formatDuration } from '@/lib/utils';
import type { Module, Lesson, Progress as ProgressType } from '@/types';

interface LessonListProps {
  modules: (Module & {
    lessons: (Lesson & {
      progress?: ProgressType;
    })[];
  })[];
  courseSlug: string;
  currentLessonSlug?: string;
  className?: string;
  openModules?: string[];
  onOpenModulesChange?: (value: string[]) => void;
}

function ModuleProgressBar({
  percent,
  watchedSeconds,
  totalDuration,
}: {
  percent: number;
  watchedSeconds: number;
  totalDuration: number;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        asChild
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <div className="w-20 shrink-0">
          <Progress value={percent} className="h-2" />
        </div>
      </TooltipTrigger>
      <TooltipContent>
        Watched {formatDuration(watchedSeconds)} of {formatDuration(totalDuration)} total
      </TooltipContent>
    </Tooltip>
  );
}

export function LessonList({
  modules,
  courseSlug,
  currentLessonSlug,
  className,
  openModules,
  onOpenModulesChange,
}: LessonListProps) {
  // Calculate progress for each module
  const moduleProgress = modules.map((mod) => {
    const total = mod.lessons.length;
    const completed = mod.lessons.filter((l) => l.progress?.completed).length;
    const totalDuration = mod.lessons.reduce((sum, l) => sum + (l.duration || 0), 0);
    const watchedSeconds = mod.lessons.reduce((sum, l) => {
      if (l.progress?.completed) return sum + (l.duration || 0);
      return sum + Math.min(l.progress?.watchedSeconds || 0, l.duration || 0);
    }, 0);
    return {
      total,
      completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
      totalDuration,
      watchedSeconds,
    };
  });

  // Find default open modules (current lesson's module or first incomplete)
  const [internalOpenModules, setInternalOpenModules] = React.useState<string[]>(() =>
    modules
      .filter((mod, idx) => {
        if (currentLessonSlug) {
          return mod.lessons.some((l) => l.slug === currentLessonSlug);
        }
        return moduleProgress[idx].percent < 100;
      })
      .map((mod) => mod.id)
      .slice(0, 1)
  );

  const openValue = openModules ?? internalOpenModules;
  const handleOpenChange = onOpenModulesChange ?? setInternalOpenModules;

  return (
    <TooltipProvider>
      <Accordion
        type="multiple"
        value={openValue}
        onValueChange={handleOpenChange}
        className={cn('w-full', className)}
      >
        {modules.map((module, moduleIdx) => (
          <AccordionItem key={module.id} value={module.id}>
            <AccordionTrigger className="hover:no-underline">
              <div className="flex items-center gap-3 flex-1 text-left">
                <div className="flex-1">
                  <div className="font-medium">{module.title}</div>
                  <div className="text-sm text-muted-foreground">
                    {moduleProgress[moduleIdx].completed} / {moduleProgress[moduleIdx].total} lessons
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {moduleProgress[moduleIdx].totalDuration > 0 && (
                    <span className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDuration(moduleProgress[moduleIdx].totalDuration)}
                    </span>
                  )}
                  <ModuleProgressBar
                    percent={moduleProgress[moduleIdx].percent}
                    watchedSeconds={moduleProgress[moduleIdx].watchedSeconds}
                    totalDuration={moduleProgress[moduleIdx].totalDuration}
                  />
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-1 pl-2">
                {module.lessons.map((lesson) => {
                  const isCompleted = lesson.progress?.completed;
                  const isCurrent = lesson.slug === currentLessonSlug;
                  const watchedPercent =
                    lesson.duration && lesson.progress?.watchedSeconds
                      ? Math.round((lesson.progress.watchedSeconds / lesson.duration) * 100)
                      : 0;

                  return (
                    <Link
                      key={lesson.id}
                      href={`/courses/${courseSlug}/lessons/${lesson.slug}`}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-3 px-3 py-2 rounded-md transition-colors',
                          isCurrent
                            ? 'bg-primary/10 text-primary'
                            : 'hover:bg-muted',
                          isCompleted && !isCurrent && 'text-muted-foreground'
                        )}
                      >
                        <div className="shrink-0">
                          {isCompleted ? (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          ) : watchedPercent > 0 ? (
                            <div className="relative h-5 w-5">
                              <Circle className="h-5 w-5 text-muted-foreground" />
                              <svg
                                className="absolute inset-0 h-5 w-5 -rotate-90"
                                viewBox="0 0 20 20"
                              >
                                <circle
                                  cx="10"
                                  cy="10"
                                  r="8"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeDasharray={`${(watchedPercent * 50.2) / 100} 50.2`}
                                  className="text-primary"
                                />
                              </svg>
                            </div>
                          ) : (
                            <Circle className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="truncate">{lesson.title}</div>
                        </div>

                        {lesson.duration && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground shrink-0">
                            <Clock className="h-3 w-3" />
                            {formatDuration(lesson.duration)}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </TooltipProvider>
  );
}
