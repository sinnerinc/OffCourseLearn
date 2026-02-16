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
import { LessonList } from '@/components/lesson-list';
import { CourseProgress } from '@/components/progress-bar';
import { useToast } from '@/components/ui/use-toast';
import {
  useCourse,
  useCourseModules,
  useCourseProgress,
  useDeleteCourse,
  useUpdateCourse,
  useTags,
} from '@/lib/hooks';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import type { Progress, CourseStatus, Tag, ModuleWithLessons, LessonWithProgress } from '@/types';

interface CourseDetailPageProps {
  params: Promise<{ courseSlug: string }>;
}

const statusColors = {
  not_started: 'bg-muted text-muted-foreground',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
};

const statusLabels = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export default function CourseDetailPage({ params }: CourseDetailPageProps) {
  const { courseSlug } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false);
  const [showEditDialog, setShowEditDialog] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState('');
  const [editTags, setEditTags] = React.useState<string[]>([]);

  const { data: course, isLoading: courseLoading } = useCourse(courseSlug);
  const { data: modules, isLoading: modulesLoading } = useCourseModules(course?.id || '');
  const { data: progressData } = useCourseProgress(course?.id || '');
  const { data: allTags } = useTags();
  const deleteCourse = useDeleteCourse();
  const updateCourse = useUpdateCourse();

  const handleOpenEdit = () => {
    if (!course) return;
    setEditTitle(course.title);
    setEditTags(course.tags || []);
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
        data: { title: editTitle.trim(), tags: editTags },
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

  const toggleTag = (tagId: string) => {
    setEditTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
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
          {course.description && (
            <p className="text-muted-foreground max-w-2xl">{course.description}</p>
          )}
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
                {progressData && progressData.completedLessons > 0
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
              <DropdownMenuItem onClick={handleOpenEdit}>
                <Edit className="h-4 w-4 mr-2" />
                Edit Course
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Course
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Progress */}
      {progressData && (
        <Card>
          <CardContent className="pt-6">
            <CourseProgress
              completed={progressData.completedLessons}
              total={progressData.totalLessons}
            />
          </CardContent>
        </Card>
      )}

      {/* Modules and Lessons */}
      <Card>
        <CardHeader>
          <CardTitle>Course Content</CardTitle>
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
            />
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No lessons found in this course.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Edit Course Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Course</DialogTitle>
            <DialogDescription>
              Update the course name and tags.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="course-title">Course Name</Label>
              <Input
                id="course-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Enter course name..."
              />
            </div>
            {allTags && allTags.length > 0 && (
              <div className="space-y-2">
                <Label>Tags</Label>
                <div className="space-y-2">
                  {allTags.map((tag: Tag) => (
                    <label
                      key={tag.id}
                      className="flex items-center gap-2 cursor-pointer"
                    >
                      <Checkbox
                        checked={editTags.includes(tag.id)}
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
          </div>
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Course</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{course.title}&quot;? This action
              cannot be undone. All progress, notes, and bookmarks will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteCourse.isPending}
            >
              {deleteCourse.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
