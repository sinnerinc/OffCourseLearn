'use client';

import React, { use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Play,
  MoreVertical,
  Trash2,
  Edit,
  FolderOpen,
  Archive,
  RefreshCw,
  Wand2,
  ChevronsUpDown,
  ChevronsDownUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { LessonList } from '@/components/lesson-list';
import { CourseDetailsSection } from '@/components/course-details-section';
import { CourseProgressNotesSection } from '@/components/course-progress-notes';
import { CourseActivitySection } from '@/components/course-activity-section';
import { CourseDetailsForm, emptyCourseDetailsForm } from '@/components/course-details-form';
import { RescanCourseDialog } from '@/components/rescan-course-dialog';
import { RenameCourseDialog } from '@/components/rename-course-dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  useCourse,
  useCourseModules,
  useCourseProgress,
  useDeleteCourse,
  useUpdateCourse,
  useResetCourseProgress,
  useCourseNotesAndBookmarks,
  useLessonsNotesAndBookmarks,
  useSetCourseStatus,
  useCurrentUser,
} from '@/lib/hooks';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Progress, CourseStatus, Tag, ModuleWithLessons, LessonWithProgress } from '@/types';
import type { CourseDetailsFormValue } from '@/components/course-details-form';

interface CourseDetailPageProps {
  params: Promise<{ courseSlug: string }>;
}

const statusColors = {
  not_started: 'bg-muted text-muted-foreground',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  archived: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
};

const statusLabels = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  archived: 'Archived',
};

export default function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { courseSlug } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false);
  const [deleteConfirmTitle, setDeleteConfirmTitle] = React.useState('');
  const [showArchiveDialog, setShowArchiveDialog] = React.useState(false);
  const [showRescanDialog, setShowRescanDialog] = React.useState(false);
  const [showRenameDialog, setShowRenameDialog] = React.useState(false);
  const [showEditDialog, setShowEditDialog] = React.useState(false);
  const [showProgressDialog, setShowProgressDialog] = React.useState(false);
  const [showResetConfirm, setShowResetConfirm] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState('');
  const [editDetails, setEditDetails] = React.useState<CourseDetailsFormValue>(emptyCourseDetailsForm());
  const [openContentModules, setOpenContentModules] = React.useState<string[] | undefined>(undefined);

  const { data: course, isLoading: courseLoading } = useCourse(courseSlug);
  const { data: modules, isLoading: modulesLoading } = useCourseModules(course?.id || '');
  const { data: progressData } = useCourseProgress(course?.id || '');
  const deleteCourse = useDeleteCourse();
  const updateCourse = useUpdateCourse();
  const resetCourseProgress = useResetCourseProgress();
  const setCourseStatus = useSetCourseStatus();
  const { isAdmin } = useCurrentUser();
  const { data: notesAndBookmarks, isLoading: notesAndBookmarksLoading } = useCourseNotesAndBookmarks(
    course?.id || '',
    showDeleteDialog && isAdmin
  );

  const allLessonIds = React.useMemo(
    () => (modules || []).flatMap((mod: ModuleWithLessons) => (mod.lessons || []).map((l) => l.id)),
    [modules]
  );
  const { data: notesByLesson, isLoading: notesByLessonLoading } =
    useLessonsNotesAndBookmarks(allLessonIds);

  const allContentModuleIds = React.useMemo(() => (modules || []).map((mod) => mod.id), [modules]);
  const allContentExpanded =
    allContentModuleIds.length > 0 &&
    allContentModuleIds.every((id) => (openContentModules || []).includes(id));

  const handleOpenEdit = () => {
    if (!course) return;
    setEditTitle(course.title);
    setEditDetails({
      description: course.description ?? '',
      source: course.source ?? null,
      originalUrl: course.originalUrl ?? '',
      cost: course.cost != null ? String(course.cost) : '',
      currency: course.currency ?? null,
      isFree: course.cost === 0,
      availableTill: course.availableTill ? course.availableTill.slice(0, 10) : '',
      tags: Array.isArray(course.tags) ? course.tags : (typeof course.tags === 'string' && course.tags ? [course.tags] : []),
    });
    setShowEditDialog(true);
  };

  const handleEditSubmit = async () => {
    if (!course) return;
    if (!editTitle.trim()) {
      toast({
        title: 'Error',
        description: 'Course name cannot be empty.',
        variant: 'destructive',
      });
      return;
    }
    try {
      await updateCourse.mutateAsync({
        courseId: course.id,
        data: {
          title: editTitle.trim(),
          description: editDetails.description || undefined,
          source: editDetails.source || undefined,
          originalUrl: editDetails.originalUrl || undefined,
          cost: editDetails.isFree ? 0 : (editDetails.cost !== '' ? Number(editDetails.cost) : undefined),
          currency: !editDetails.isFree && editDetails.currency ? editDetails.currency : undefined,
          availableTill: editDetails.availableTill || undefined,
          tags: editDetails.tags,
        },
      });
      toast({
        title: 'Course updated',
        description: 'The course has been updated successfully.',
      });
      setShowEditDialog(false);
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to update course.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCourse.mutateAsync(course!.id);
      toast({
        title: 'Course deleted',
        description: 'The course has been deleted successfully.',
      });
      router.push('/courses');
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to delete course.',
        variant: 'destructive',
      });
    }
  };

  const handleArchive = async () => {
    if (!course) return;
    try {
      await setCourseStatus.mutateAsync({ courseId: course.id, status: 'archived' });
      toast({ title: 'Course archived', description: 'The course has been archived.' });
      setShowArchiveDialog(false);
      router.push('/courses');
    } catch {
      toast({ title: 'Error', description: 'Failed to archive course.', variant: 'destructive' });
    }
  };

  const handleUnarchive = async () => {
    if (!course) return;
    try {
      await setCourseStatus.mutateAsync({ courseId: course.id, status: 'not_started' });
      toast({ title: 'Course unarchived', description: 'The course has been restored to Not Started.' });
    } catch {
      toast({ title: 'Error', description: 'Failed to unarchive course.', variant: 'destructive' });
    }
  };

  const handleStopCourse = async () => {
    if (!course) return;
    try {
      await setCourseStatus.mutateAsync({ courseId: course.id, status: 'not_started' });
      toast({ title: 'Course stopped', description: 'Course status reset to Not Started.' });
      setShowProgressDialog(false);
    } catch {
      toast({ title: 'Error', description: 'Failed to update course status.', variant: 'destructive' });
    }
  };

  const handleRestartCourse = async () => {
    if (!course) return;
    try {
      await setCourseStatus.mutateAsync({ courseId: course.id, status: 'not_started' });
      toast({ title: 'Course restarted', description: 'Course status reset to Not Started.' });
      setShowProgressDialog(false);
    } catch {
      toast({ title: 'Error', description: 'Failed to update course status.', variant: 'destructive' });
    }
  };

  const handleResetProgress = async () => {
    if (!course) return;
    try {
      await resetCourseProgress.mutateAsync(course.id);
      toast({ title: 'Progress reset', description: 'All course progress has been cleared.' });
      setShowResetConfirm(false);
      setShowProgressDialog(false);
    } catch {
      toast({ title: 'Error', description: 'Failed to reset course progress.', variant: 'destructive' });
    }
  };

  // Find first incomplete lesson or first lesson
  const getStartLesson = () => {
    if (!modules || modules.length === 0) return null;

    for (const mod of modules) {
      for (const lesson of mod.lessons) {
        const progress = progressData?.progress.find((p: Progress) => p.lesson === lesson.id);
        if (!progress?.completed) {
          return lesson;
        }
      }
    }

    // All completed, return first lesson
    return modules[0]?.lessons[0] || null;
  };

  const startLesson = getStartLesson();

  if (courseLoading) {
    return (
      <div className="container py-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container py-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Course not found</h3>
            <p className="text-muted-foreground text-center mb-4">
              The course you&apos;re looking for doesn&apos;t exist or has been deleted.
            </p>
            <Link href="/courses">
              <Button>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Courses
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6">
      {/* Back link */}
      <Link
        href="/courses"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Courses
      </Link>

      {/* Course Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{course.title}</h1>
            <Badge className={statusColors[course.status as CourseStatus]}>
              {statusLabels[course.status as CourseStatus]}
            </Badge>
          </div>
          {course.expand?.tags && course.expand.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {course.expand.tags.map((tag: Tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  style={{
                    borderColor: tag.color,
                    color: tag.color,
                  }}
                >
                  {tag.name}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {startLesson && (
            <Link href={`/courses/${courseSlug}/lessons/${startLesson.slug}`}>
              <Button>
                <Play className="h-4 w-4 mr-2" />
                {course.status !== 'not_started'
                  ? 'Continue'
                  : 'Start Course'}
              </Button>
            </Link>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isAdmin && (
                <DropdownMenuItem onClick={handleOpenEdit}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit course details
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setShowProgressDialog(true)}>
                <Play className="h-4 w-4 mr-2" />
                Edit course progress
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {isAdmin && (
                <>
                  <DropdownMenuItem onClick={() => setShowRescanDialog(true)}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Re-scan Course
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setShowRenameDialog(true)}
                    disabled={!modules || modules.length === 0}
                  >
                    <Wand2 className="h-4 w-4 mr-2" />
                    Apply course renaming
                  </DropdownMenuItem>
                </>
              )}
              {course.status === 'archived' ? (
                <DropdownMenuItem onClick={handleUnarchive}>
                  <Archive className="h-4 w-4 mr-2" />
                  Unarchive Course
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => setShowArchiveDialog(true)}>
                  <Archive className="h-4 w-4 mr-2" />
                  Archive Course
                </DropdownMenuItem>
              )}
              {isAdmin && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={() => setShowDeleteDialog(true)}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Course
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Course Details Section (collapsible) */}
      <CourseDetailsSection course={course} />

      {/* My Progress: progress bar + notes & bookmarks overview */}
      {modules && modules.length > 0 && progressData && (
        <CourseProgressNotesSection
          modules={modules}
          notesByLesson={notesByLesson || {}}
          isLoading={notesByLessonLoading}
          completedLessons={progressData.completedLessons}
          totalLessons={progressData.totalLessons}
        />
      )}

      {/* Modules and Lessons */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Course Content</CardTitle>
          {modules && modules.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setOpenContentModules(allContentExpanded ? [] : allContentModuleIds)
              }
            >
              {allContentExpanded ? (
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
        </CardHeader>
        <CardContent>
          {modulesLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-6 w-1/3" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          ) : modules && modules.length > 0 ? (
            <LessonList
              modules={modules.map((mod: ModuleWithLessons) => ({
                ...mod,
                lessons: mod.lessons?.map((lesson: LessonWithProgress) => ({
                  ...lesson,
                  progress: progressData?.progress.find(
                    (p: Progress) => p.lesson === lesson.id
                  ),
                })) || [],
              }))}
              courseSlug={courseSlug}
              openModules={openContentModules}
              onOpenModulesChange={setOpenContentModules}
            />
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No lessons found in this course.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Activity heatmap (collapsible) */}
      <CourseActivitySection courseId={course.id} />

      {/* Edit Course Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>
              Update the course information and metadata.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh] pr-2">
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-course-title">Course Name</Label>
                <Input
                  id="edit-course-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Enter course name…"
                />
              </div>
              <CourseDetailsForm value={editDetails} onChange={setEditDetails} />
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEditSubmit}
              disabled={updateCourse.isPending}
            >
              {updateCourse.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Course Progress Dialog */}
      <Dialog
        open={showProgressDialog}
        onOpenChange={(open) => {
          setShowProgressDialog(open);
          if (!open) setShowResetConfirm(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Course Progress</DialogTitle>
            <DialogDescription>
              Manage course progress and status.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {course?.status === 'in_progress' && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">The course is currently in progress. You can stop it without losing your progress and notes (it will just be marked as <i>not started</i>)</p>
                <Button
                  variant="outline"
                  onClick={handleStopCourse}
                  disabled={setCourseStatus.isPending}
                >
                  {setCourseStatus.isPending ? 'Stopping...' : 'Stop the course'}
                </Button>
              </div>
            )}
            {course?.status === 'completed' && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">The course is completed.</p>
                <Button
                  variant="outline"
                  onClick={handleRestartCourse}
                  disabled={setCourseStatus.isPending}
                >
                  {setCourseStatus.isPending ? 'Restarting...' : 'Restart the course'}
                </Button>
              </div>
            )}
            <div className="border-t pt-4 space-y-3">
              <p className="text-sm text-muted-foreground">
                This action will clear all lessons progress and watched status. It will not delete notes and bookmarks.
              </p>
              {!showResetConfirm ? (
                <Button variant="destructive" onClick={() => setShowResetConfirm(true)}>
                  Reset course progress
                </Button>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Are you sure you want to reset course progress?</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setShowResetConfirm(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleResetProgress}
                      disabled={resetCourseProgress.isPending}
                    >
                      {resetCourseProgress.isPending ? 'Resetting...' : 'Yes, reset progress'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowProgressDialog(false);
                setShowResetConfirm(false);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={(open) => {
        setShowDeleteDialog(open);
        if (!open) setDeleteConfirmTitle('');
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Course</DialogTitle>
            <DialogDescription>
              This action cannot be undone. All progress, notes, and bookmarks will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {notesAndBookmarksLoading ? (
              <div className="h-10 rounded-md bg-muted animate-pulse" />
            ) : notesAndBookmarks && (notesAndBookmarks.hasNotes || notesAndBookmarks.hasBookmarks) ? (
              <div className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <strong>Warning:</strong> There are {[
                  notesAndBookmarks.hasNotes && 'notes',
                  notesAndBookmarks.hasBookmarks && 'bookmarks',
                ].filter(Boolean).join(' and ')} created during this course (by any user) — they will be deleted. Consider exporting them first.
              </div>
            ) : notesAndBookmarks ? (
              <div className="rounded-md border border-green-600 bg-green-50 dark:bg-green-950/30 px-4 py-3 text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                <span>&#10003;</span> No user has created notes or bookmarks during this course.
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="delete-confirm-title">
                Type <strong>{course.title}</strong> to confirm deletion
              </Label>
              <Input
                id="delete-confirm-title"
                value={deleteConfirmTitle}
                onChange={(e) => setDeleteConfirmTitle(e.target.value)}
                placeholder={course.title}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteDialog(false);
                setDeleteConfirmTitle('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteCourse.isPending || deleteConfirmTitle !== course.title}
            >
              {deleteCourse.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Re-scan Course Dialog */}
      <RescanCourseDialog
        course={course}
        open={showRescanDialog}
        onOpenChange={setShowRescanDialog}
      />

      {/* Bulk rename of modules and lessons */}
      <RenameCourseDialog
        course={course}
        modules={modules ?? []}
        open={showRenameDialog}
        onOpenChange={setShowRenameDialog}
      />

      {/* Archive Confirmation Dialog */}
      <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive Course</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive this course? It will be hidden from the main views but nothing will be deleted. You can unarchive it at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowArchiveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleArchive} disabled={setCourseStatus.isPending}>
              {setCourseStatus.isPending ? 'Archiving...' : 'Archive'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
