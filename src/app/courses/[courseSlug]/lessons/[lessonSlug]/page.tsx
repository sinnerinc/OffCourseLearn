'use client';

import React, { use, useState, useCallback, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  MoreVertical,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { VideoPlayer, type VideoPlayerHandle } from '@/components/video-player';
import { MarkdownEditor } from '@/components/markdown-editor';
import { BookmarkList } from '@/components/bookmark-list';
import { LessonList } from '@/components/lesson-list';
import { LessonDetailsDialog } from '@/components/lesson-details-dialog';
import { useToast } from '@/components/ui/use-toast';
import { ToastAction } from '@/components/ui/toast';
import {
  useCourse,
  useLesson,
  useLessonNavigation,
  useLessonProgress,
  useLessonNote,
  useLessonBookmarks,
  useUpdateProgress,
  useMarkLessonComplete,
  useUpdateNote,
  useAddBookmark,
  useUpdateBookmark,
  useDeleteBookmark,
  useCourseModules,
  useCourseProgress,
  useSetCourseStatus,
  useUpdateCourseStatus,
  useWatchSettings,
  useTrackActivity,
  lessonKeys,
} from '@/lib/hooks';
import { getPocketBase, getCurrentUserId, Collections } from '@/lib/pocketbase';
import { logger } from '@/lib/logger';
import { formatDuration } from '@/lib/utils';
import type { ModuleWithLessons, LessonWithProgress, Progress, Bookmark } from '@/types';

// Caps a single activity tick's elapsed wall-clock time, guarding against
// inflated deltas after tab-sleep/backgrounding.
const ACTIVITY_TICK_CAP_SECONDS = 20;

interface LessonPageProps {
  params: Promise<{ courseSlug: string; lessonSlug: string }>;
}

export default function LessonPage({ params }: LessonPageProps) {
  const { courseSlug, lessonSlug } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const videoRef = useRef<VideoPlayerHandle>(null);
  const videoTimeRef = useRef(0);
  const videoDurationRef = useRef(0);
  const progressRecordIdRef = useRef<string | null>(null);
  const hasPromptedStartRef = useRef(false);
  const isVideoPlayingRef = useRef(false);
  const wasPlayingBeforeBookmarkRef = useRef(false);
  const activityLastTickRef = useRef<number | null>(null);

  const [noteContent, setNoteContent] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bookmarkDialogOpen, setBookmarkDialogOpen] = useState(false);
  const [bookmarkTimestamp, setBookmarkTimestamp] = useState(0);
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null);

  const { data: course } = useCourse(courseSlug);
  const { data: lesson, isLoading: lessonLoading } = useLesson(lessonSlug, course?.id || '');

  const lessonId = lesson?.id || '';

  const { data: progress, isFetched: progressFetched } = useLessonProgress(lessonId);
  const { data: note } = useLessonNote(lessonId);
  const { data: bookmarks } = useLessonBookmarks(lessonId);
  const { data: navigation } = useLessonNavigation(
    lessonId,
    lesson?.module || '',
    course?.id || ''
  );
  const { data: modules } = useCourseModules(course?.id || '');
  const { data: courseProgress } = useCourseProgress(course?.id || '');

  const setCourseStatus = useSetCourseStatus();
  const updateProgress = useUpdateProgress();
  const markComplete = useMarkLessonComplete();
  const updateNote = useUpdateNote();
  const addBookmark = useAddBookmark();
  const updateBookmark = useUpdateBookmark();
  const deleteBookmark = useDeleteBookmark();
  const updateCourseStatus = useUpdateCourseStatus();
  const { settings, setAutoMarkWatched, setAutoPlayNext } = useWatchSettings();
  const { trackSeconds, trackSecondsDirect } = useTrackActivity();

  // Accumulates real elapsed watch time since the last tick and reports it as
  // activity for the current course. Only called while actually playing, so
  // pausing/rewinding/seeking never inflates the total.
  const flushActivityTick = useCallback(
    (direct: boolean) => {
      const last = activityLastTickRef.current;
      if (last == null || !course?.id) return;
      const elapsed = Math.min(ACTIVITY_TICK_CAP_SECONDS, Math.max(0, (Date.now() - last) / 1000));
      if (elapsed > 0) {
        if (direct) {
          trackSecondsDirect(course.id, elapsed);
        } else {
          trackSeconds(course.id, elapsed);
        }
      }
    },
    [course?.id, trackSeconds, trackSecondsDirect]
  );

  // Update note content when loaded
  useEffect(() => {
    if (note) {
      setNoteContent(note.content);
    }
  }, [note]);

  // Sync progress record ID for direct saves
  useEffect(() => {
    if (progress?.id) {
      progressRecordIdRef.current = progress.id;
    }
  }, [progress?.id]);

  // Log lesson started
  useEffect(() => {
    if (lesson?.title && course?.title) {
      logger.info('WATCH', `Lesson started: "${lesson.title}" in course "${course.title}"`);
    }
  }, [lesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset the prompt guard when navigating to a different lesson
  useEffect(() => {
    hasPromptedStartRef.current = false;
  }, [lessonId]);

  const handleVideoPlay = useCallback(() => {
    isVideoPlayingRef.current = true;
    activityLastTickRef.current = Date.now();
    if (!course || course.status !== 'not_started' || hasPromptedStartRef.current) return;
    hasPromptedStartRef.current = true;
    toast({
      description: 'Would you like to mark this course as in progress?',
      action: (
        <ToastAction
          altText="Start the course"
          onClick={() => setCourseStatus.mutate({ courseId: course.id, status: 'in_progress' })}
        >
          Start the course
        </ToastAction>
      ),
    });
  }, [course, toast, setCourseStatus]);

  // Save progress directly via PocketBase (for unload/visibility events)
  const saveProgressDirect = useCallback(() => {
    flushActivityTick(true);
    if (activityLastTickRef.current != null) {
      activityLastTickRef.current = Date.now();
    }

    const time = Math.floor(videoTimeRef.current);
    if (!lessonId || time <= 0) return;

    const pb = getPocketBase();
    const data = {
      lesson: lessonId,
      watchedSeconds: time,
      lastWatched: new Date().toISOString(),
    };

    const recordId = progressRecordIdRef.current;
    if (recordId) {
      // Use fetch with keepalive for reliability during page unload
      const url = `${pb.baseUrl}/api/collections/${Collections.PROGRESS}/records/${recordId}`;
      fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: pb.authStore.token },
        body: JSON.stringify(data),
        keepalive: true,
      }).catch(() => {});
    } else {
      // No existing record - create via PB SDK (won't work in beforeunload but works for visibilitychange)
      pb.collection(Collections.PROGRESS).create({
        ...data,
        user: getCurrentUserId(),
        completed: false,
      }).catch(() => {});
    }
  }, [lessonId, flushActivityTick]);

  // Save progress on page exit
  useEffect(() => {
    const handleBeforeUnload = () => {
      saveProgressDirect();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        saveProgressDirect();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [saveProgressDirect]);

  // Handle video progress
  const handleVideoProgress = useCallback(
    (currentTime: number, duration: number) => {
      videoTimeRef.current = currentTime;
      videoDurationRef.current = duration;

      // Auto-save progress every 5 seconds
      updateProgress.mutate({
        lessonId,
        watchedSeconds: Math.floor(currentTime),
      });

      // Report actual wall-clock watch time for today's activity heatmap
      flushActivityTick(false);
      activityLastTickRef.current = Date.now();

      // Auto-complete at 90% (only when autoMarkWatched is enabled)
      if (settings.autoMarkWatched && !progress?.completed && duration > 0 && currentTime / duration >= 0.9) {
        markComplete.mutate(
          { lessonId, completed: true },
          {
            onSuccess: () => {
              updateCourseStatus.mutate(course?.id || '');
              toast({
                title: 'Lesson completed!',
                description: 'Great progress! Keep learning.',
              });
            },
          }
        );
      }
    },
    [lessonId, progress?.completed, settings.autoMarkWatched, updateProgress, markComplete, updateCourseStatus, course?.id, toast, flushActivityTick]
  );

  // Handle video ended
  const handleVideoEnded = useCallback(() => {
    if (settings.autoMarkWatched && !progress?.completed) {
      markComplete.mutate(
        { lessonId, completed: true },
        {
          onSuccess: () => {
            updateCourseStatus.mutate(course?.id || '');
          },
        }
      );
    }

    // Auto-advance to next lesson
    if (settings.autoPlayNext && navigation?.next) {
      logger.info('WATCH', `Auto-playing next lesson: "${navigation.next.slug}"`);
      setTimeout(() => {
        router.push(`/courses/${courseSlug}/lessons/${navigation.next!.slug}`);
      }, 1500);
    }
  }, [lessonId, courseSlug, course?.id, progress?.completed, settings.autoMarkWatched, settings.autoPlayNext, navigation?.next, markComplete, updateCourseStatus, router]);

  // Handle manual complete toggle
  const handleToggleComplete = useCallback(() => {
    const completing = !progress?.completed;
    logger.info('WATCH', `Lesson ${completing ? 'completed (manual)' : 'marked as incomplete (manual)'}: "${lesson?.title ?? lessonId}"`);
    markComplete.mutate(
      { lessonId, completed: completing },
      {
        onSuccess: () => {
          updateCourseStatus.mutate(course?.id || '');
        },
      }
    );
  }, [lessonId, lesson?.title, progress?.completed, markComplete, updateCourseStatus, course?.id]);

  // Handle note save
  const handleNoteSave = useCallback(() => {
    updateNote.mutate(
      { lessonId, content: noteContent },
      {
        onSuccess: () => {
          toast({
            title: 'Note saved',
            description: 'Your note has been saved.',
          });
        },
      }
    );
  }, [lessonId, noteContent, updateNote, toast]);

  // Pop notes out into a separate window (handy for taking notes while
  // the video is full screen on another monitor)
  const handleNotePopOut = useCallback(() => {
    window.open(
      `/courses/${courseSlug}/lessons/${lessonSlug}/notes`,
      `notes-${lessonId}`,
      'width=480,height=720,resizable=yes,scrollbars=yes'
    );
  }, [courseSlug, lessonSlug, lessonId]);

  // Handle bookmark add
  const handleAddBookmark = useCallback(
    (timestamp: number, label: string, note: string) => {
      addBookmark.mutate(
        { lessonId, timestamp, label, note: note || undefined },
        {
          onSuccess: () => {
            toast({
              title: 'Bookmark added',
            });
          },
          onError: () => {
            toast({
              title: 'Error',
              description: 'Failed to add bookmark.',
              variant: 'destructive',
            });
          },
        }
      );
    },
    [lessonId, addBookmark, toast]
  );

  // Handle bookmark update (label/note)
  const handleUpdateBookmark = useCallback(
    (bookmarkId: string, label: string, note: string) => {
      updateBookmark.mutate(
        { bookmarkId, lessonId, label, note: note || undefined },
        {
          onSuccess: () => {
            toast({
              title: 'Bookmark updated',
            });
          },
          onError: () => {
            toast({
              title: 'Error',
              description: 'Failed to update bookmark.',
              variant: 'destructive',
            });
          },
        }
      );
    },
    [lessonId, updateBookmark, toast]
  );

  // Handle bookmark delete
  const handleDeleteBookmark = useCallback(
    (bookmarkId: string) => {
      deleteBookmark.mutate({ bookmarkId, lessonId });
    },
    [lessonId, deleteBookmark]
  );

  // Handle video pause - save immediately
  const handleVideoPause = useCallback(
    (currentTime: number, duration: number) => {
      isVideoPlayingRef.current = false;
      videoTimeRef.current = currentTime;
      videoDurationRef.current = duration;
      updateProgress.mutate({
        lessonId,
        watchedSeconds: Math.floor(currentTime),
      });
      flushActivityTick(false);
      activityLastTickRef.current = null;
    },
    [lessonId, updateProgress, flushActivityTick]
  );

  // Handle bookmark dialog open — capture timestamp, exit fullscreen, pause if setting is on
  const handleBookmarkDialogOpen = useCallback(async () => {
    // Capture the current time at the moment the button is clicked
    setBookmarkTimestamp(videoTimeRef.current);
    setBookmarkLabel('');
    setBookmarkNote('');
    setEditingBookmarkId(null);

    // Exit fullscreen if active (dialog portals to document.body, invisible in fullscreen)
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }

    if (settings.pauseOnBookmark) {
      wasPlayingBeforeBookmarkRef.current = isVideoPlayingRef.current;
      videoRef.current?.pause();
    }
    setBookmarkDialogOpen(true);
  }, [settings.pauseOnBookmark]);

  // Handle bookmark edit dialog open — prefill from the existing bookmark
  const handleBookmarkEditOpen = useCallback(
    async (bookmark: Bookmark) => {
      setBookmarkTimestamp(bookmark.timestamp);
      setBookmarkLabel(bookmark.label);
      setBookmarkNote(bookmark.note || '');
      setEditingBookmarkId(bookmark.id);

      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }

      setBookmarkDialogOpen(true);
    },
    []
  );

  // Handle bookmark dialog close — resume if we paused it
  const handleBookmarkDialogClose = useCallback((open: boolean) => {
    setBookmarkDialogOpen(open);
    if (!open && settings.pauseOnBookmark && wasPlayingBeforeBookmarkRef.current) {
      wasPlayingBeforeBookmarkRef.current = false;
      videoRef.current?.play();
    }
  }, [settings.pauseOnBookmark]);

  // Submit add/edit-bookmark from the page-level dialog
  const handleBookmarkSubmit = useCallback(() => {
    if (!bookmarkLabel.trim()) return;
    if (editingBookmarkId) {
      handleUpdateBookmark(editingBookmarkId, bookmarkLabel.trim(), bookmarkNote.trim());
    } else {
      handleAddBookmark(bookmarkTimestamp, bookmarkLabel.trim(), bookmarkNote.trim());
    }
    handleBookmarkDialogClose(false);
  }, [
    bookmarkLabel,
    bookmarkNote,
    bookmarkTimestamp,
    editingBookmarkId,
    handleAddBookmark,
    handleUpdateBookmark,
    handleBookmarkDialogClose,
  ]);

  // Handle seek from bookmark
  const [seekTo, setSeekTo] = useState<number | null>(null);
  const handleSeek = useCallback((timestamp: number) => {
    setSeekTo(timestamp);
    // Reset after a short delay
    setTimeout(() => setSeekTo(null), 100);
  }, []);

  if (lessonLoading) {
    return (
      <div className="container py-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="container py-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <h3 className="text-lg font-semibold mb-2">Lesson not found</h3>
            <Link href={`/courses/${courseSlug}`}>
              <Button>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Course
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const moduleName = lesson.expand?.module?.title;
  const courseName = lesson.expand?.module?.expand?.course?.title;

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="border-b">
        <div className="container flex items-center justify-between h-14">
          <Link
            href={`/courses/${courseSlug}`}
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            {courseName || 'Back to Course'}
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Lesson {navigation?.position} of {navigation?.total}
            </span>
          </div>
        </div>
      </div>

      <div className="container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Video Player */}
            {progressFetched ? (
              <VideoPlayer
                ref={videoRef}
                lessonId={lessonId}
                initialTime={progress?.watchedSeconds || 0}
                autoPlay={settings.autoPlayNext}
                seekTo={seekTo}
                skipSeconds={settings.skipSeconds}
                onPlay={handleVideoPlay}
                onProgress={handleVideoProgress}
                onPause={handleVideoPause}
                onEnded={handleVideoEnded}
                onAddBookmark={handleBookmarkDialogOpen}
                className="w-full aspect-video"
              />
            ) : (
              <Skeleton className="w-full aspect-video" />
            )}

            {/* Lesson Info */}
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold">{lesson.title}</h1>
                {moduleName && (
                  <p className="text-muted-foreground">{moduleName}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuCheckboxItem
                      checked={settings.autoPlayNext}
                      onCheckedChange={(checked) => setAutoPlayNext(!!checked)}
                    >
                      Auto-play next lesson
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={settings.autoMarkWatched}
                      onCheckedChange={(checked) => setAutoMarkWatched(!!checked)}
                    >
                      Automatically mark as watched
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => setDetailsOpen(true)}>
                      Lesson details
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  variant={progress?.completed ? 'default' : 'outline'}
                  onClick={handleToggleComplete}
                  disabled={markComplete.isPending}
                >
                  {markComplete.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : progress?.completed ? (
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                  ) : (
                    <Circle className="h-4 w-4 mr-2" />
                  )}
                  {progress?.completed ? 'Completed' : 'Mark Complete'}
                </Button>
              </div>
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between">
              {navigation?.prev ? (
                <Link href={`/courses/${courseSlug}/lessons/${navigation.prev.slug}`}>
                  <Button variant="outline">
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                </Link>
              ) : (
                <div />
              )}

              {navigation?.next ? (
                <Link href={`/courses/${courseSlug}/lessons/${navigation.next.slug}`}>
                  <Button variant="outline">
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </Link>
              ) : (
                <div />
              )}
            </div>

            <Separator />

            {/* Notes & Bookmarks */}
            <Tabs defaultValue="notes" className="w-full">
              <TabsList>
                <TabsTrigger value="notes">Notes</TabsTrigger>
                <TabsTrigger value="bookmarks">
                  Bookmarks ({bookmarks?.length || 0})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="notes" className="mt-4">
                <MarkdownEditor
                  value={noteContent}
                  onChange={setNoteContent}
                  onSave={handleNoteSave}
                  onPopOut={handleNotePopOut}
                  placeholder="Take notes for this lesson..."
                />
              </TabsContent>

              <TabsContent value="bookmarks" className="mt-4">
                <Card>
                  <CardContent className="pt-6">
                    <BookmarkList
                      bookmarks={bookmarks || []}
                      onAddBookmark={handleBookmarkDialogOpen}
                      onEdit={handleBookmarkEditOpen}
                      onDelete={handleDeleteBookmark}
                      onSeek={handleSeek}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar - Course Content */}
          <div className="lg:col-span-1">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle className="text-lg">Course Content</CardTitle>
              </CardHeader>
              <CardContent className="max-h-[calc(100vh-200px)] overflow-y-auto">
                {modules ? (
                  <LessonList
                    modules={modules.map((mod: ModuleWithLessons) => ({
                      ...mod,
                      lessons: mod.lessons?.map((l: LessonWithProgress) => ({
                        ...l,
                        progress: courseProgress?.progress.find(
                          (p: Progress) => p.lesson === l.id
                        ),
                      })) || [],
                    }))}
                    courseSlug={courseSlug}
                    currentLessonSlug={lessonSlug}
                  />
                ) : (
                  <Skeleton className="h-64 w-full" />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Add/Edit Bookmark dialog — always rendered at page level so it works regardless of active tab */}
      <Dialog open={bookmarkDialogOpen} onOpenChange={handleBookmarkDialogClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingBookmarkId ? 'Edit Bookmark' : 'Add Bookmark'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Timestamp: {formatDuration(bookmarkTimestamp)}</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bookmark-label">Label</Label>
              <Input
                id="bookmark-label"
                value={bookmarkLabel}
                onChange={(e) => setBookmarkLabel(e.target.value)}
                placeholder="Enter bookmark label..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleBookmarkSubmit();
                }}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bookmark-note">Note (optional)</Label>
              <Textarea
                id="bookmark-note"
                value={bookmarkNote}
                onChange={(e) => setBookmarkNote(e.target.value)}
                placeholder="Add details for this bookmark..."
                className="min-h-[100px] resize-y"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleBookmarkSubmit();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => handleBookmarkDialogClose(false)}>
              Cancel
            </Button>
            <Button onClick={handleBookmarkSubmit} disabled={!bookmarkLabel.trim()}>
              {editingBookmarkId ? 'Save Changes' : 'Add Bookmark'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LessonDetailsDialog
        lessonId={lessonId}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onLessonUpdated={() => {
          queryClient.invalidateQueries({ queryKey: lessonKeys.detail(course?.id || '', lessonSlug) });
        }}
      />
    </div>
  );
}
