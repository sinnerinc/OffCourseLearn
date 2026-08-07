'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Bookmark as BookmarkIcon, StickyNote, ChevronsUpDown, ChevronsDownUp } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CourseProgress } from '@/components/progress-bar';
import { formatDuration } from '@/lib/utils';
import type { LessonNotesAndBookmarks } from '@/lib/hooks';
import type { ModuleWithLessons } from '@/types';

interface CourseProgressNotesSectionProps {
  modules: ModuleWithLessons[];
  notesByLesson: Record<string, LessonNotesAndBookmarks>;
  isLoading: boolean;
  completedLessons: number;
  totalLessons: number;
}

export function CourseProgressNotesSection({
  modules,
  notesByLesson,
  isLoading,
  completedLessons,
  totalLessons,
}: CourseProgressNotesSectionProps) {
  const [openLessons, setOpenLessons] = React.useState<string[]>([]);

  const lessonsWithContent = modules.flatMap((mod) =>
    (mod.lessons || [])
      .filter((lesson) => {
        const entry = notesByLesson[lesson.id];
        return entry && (!!entry.note?.content?.trim() || entry.bookmarks.length > 0);
      })
      .map((lesson) => ({ lesson, moduleTitle: mod.title }))
  );

  const allLessonIds = lessonsWithContent.map(({ lesson }) => lesson.id);
  const allExpanded = allLessonIds.length > 0 && allLessonIds.every((id) => openLessons.includes(id));

  return (
    <Accordion type="single" collapsible className="border rounded-lg px-4">
      <AccordionItem value="my-progress" className="border-none">
        <AccordionTrigger className="text-base font-semibold hover:no-underline">
          My Progress
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-4 pb-2">
            <div className="flex items-center gap-4">
              <CourseProgress completed={completedLessons} total={totalLessons} className="flex-1" />
              {!isLoading && lessonsWithContent.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  onClick={() => setOpenLessons(allExpanded ? [] : allLessonIds)}
                >
                  {allExpanded ? (
                    <>
                      <ChevronsDownUp className="h-4 w-4 mr-1" />
                      Collapse All
                    </>
                  ) : (
                    <>
                      <ChevronsUpDown className="h-4 w-4 mr-1" />
                      Expand All
                    </>
                  )}
                </Button>
              )}
            </div>

            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : lessonsWithContent.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                No notes or bookmarks yet. They&apos;ll show up here once you start taking notes.
              </p>
            ) : (
              <Accordion
                type="multiple"
                value={openLessons}
                onValueChange={setOpenLessons}
                className="w-full"
              >
                {lessonsWithContent.map(({ lesson, moduleTitle }) => {
                  const entry = notesByLesson[lesson.id];
                  const bookmarks = [...entry.bookmarks].sort((a, b) => a.timestamp - b.timestamp);

                  return (
                    <AccordionItem key={lesson.id} value={lesson.id}>
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex items-center gap-3 flex-1 text-left">
                          <div className="flex-1">
                            <div className="text-xs text-muted-foreground">{moduleTitle}</div>
                            <div className="font-medium">{lesson.title}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.note?.content?.trim() && (
                              <Badge variant="outline" className="gap-1">
                                <StickyNote className="h-3 w-3" />
                                Notes
                              </Badge>
                            )}
                            {bookmarks.length > 0 && (
                              <Badge variant="outline" className="gap-1">
                                <BookmarkIcon className="h-3 w-3" />
                                {bookmarks.length}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="space-y-4 pl-2">
                          {entry.note?.content?.trim() && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                                Lesson Notes
                              </p>
                              <div className="prose prose-sm dark:prose-invert max-w-none">
                                <ReactMarkdown>{entry.note.content}</ReactMarkdown>
                              </div>
                            </div>
                          )}

                          {bookmarks.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                                Bookmarks
                              </p>
                              <div className="space-y-2">
                                {bookmarks.map((bookmark) => (
                                  <div key={bookmark.id} className="flex items-start gap-2 text-sm">
                                    <span className="shrink-0 font-mono text-xs text-muted-foreground pt-0.5">
                                      {formatDuration(bookmark.timestamp)}
                                    </span>
                                    <div className="min-w-0">
                                      <div>{bookmark.label}</div>
                                      {bookmark.note && (
                                        <div className="text-xs text-muted-foreground">{bookmark.note}</div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
