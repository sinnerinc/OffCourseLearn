'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Package, Plus, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import {
  useOtherCourses,
  useCreateOtherCourse,
} from '@/lib/hooks';
import { OtherCourseForm, emptyOtherCourseForm } from '@/components/other-course-form';
import type { OtherCourse, Tag, Currency, CreateOtherCourseRequest } from '@/types';
import type { OtherCourseFormValue } from '@/components/other-course-form';

function formatCost(course: OtherCourse): string | null {
  if (course.cost == null) return null;
  if (course.cost === 0) return 'Free';
  const currency = course.expand?.currency;
  if (currency) {
    return currency.symbol
      ? `${course.cost} ${currency.symbol}`
      : `${course.cost} ${currency.code}`;
  }
  return String(course.cost);
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function AddOtherCourseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const createOtherCourse = useCreateOtherCourse();

  const [name, setName] = useState('');
  const [details, setDetails] = useState<OtherCourseFormValue>(emptyOtherCourseForm());

  const resetForm = () => {
    setName('');
    setDetails(emptyOtherCourseForm());
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast({
        title: 'Error',
        description: 'Course name is required.',
        variant: 'destructive',
      });
      return;
    }

    const data: CreateOtherCourseRequest = {
      name: name.trim(),
      ...(details.description.trim() && { description: details.description.trim() }),
      ...(details.source && { source: details.source }),
      ...(details.originalUrl.trim() && { originalUrl: details.originalUrl.trim() }),
      ...(details.isFree
        ? { cost: 0 }
        : details.cost !== '' && !isNaN(Number(details.cost))
        ? { cost: Number(details.cost) }
        : {}),
      ...(!details.isFree && details.currency ? { currency: details.currency } : {}),
      ...(details.notes.trim() && { notes: details.notes.trim() }),
      ...(details.tags.length > 0 && { tags: details.tags }),
      ...(details.availableTill && { availableTill: details.availableTill }),
    };

    try {
      await createOtherCourse.mutateAsync(data);
      toast({
        title: 'Course added',
        description: `"${name.trim()}" has been added to Other Courses.`,
      });
      handleClose();
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to add course.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Other Course</DialogTitle>
          <DialogDescription>
            Track a course you&apos;ve bought but haven&apos;t downloaded or it&apos;s not a video course.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[65vh] pr-2">
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="oc-name">Course Name *</Label>
              <Input
                id="oc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Advanced TypeScript Patterns"
              />
            </div>
            <OtherCourseForm value={details} onChange={setDetails} />
          </div>
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createOtherCourse.isPending}>
            {createOtherCourse.isPending ? 'Adding...' : 'Add Course'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OtherCourseCard({ course }: { course: OtherCourse }) {
  const isArchived = course.status === 'archived';
  const costStr = formatCost(course);

  return (
    <Link href={`/other-courses/${course.slug}`}>
      <Card
        className={`h-full transition-colors hover:border-primary/50 cursor-pointer ${
          isArchived ? 'opacity-60' : ''
        }`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold leading-tight line-clamp-2">{course.name}</h3>
            {isArchived && (
              <Badge variant="secondary" className="shrink-0 text-xs">
                Archived
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {costStr && (
              <Badge variant="outline" className="text-xs">
                {costStr}
              </Badge>
            )}
            {course.availableTill && (
              <span className="text-xs text-muted-foreground">
                Till {formatDate(course.availableTill)}
              </span>
            )}
            {course.originalUrl && (
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            )}
          </div>
          {course.expand?.tags && course.expand.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {course.expand.tags.map((tag: Tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  className="text-xs"
                  style={{ borderColor: tag.color, color: tag.color }}
                >
                  {tag.name}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export default function OtherCoursesPage() {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);

  const { data: courses, isLoading } = useOtherCourses(includeArchived);

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Other Courses</h1>
          <p className="text-muted-foreground">Courses you&apos;ve bought but haven&apos;t downloaded yet, or non-video courses</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Other Course
        </Button>
      </div>

      {/* Archived toggle */}
      <label className="flex items-center gap-2 cursor-pointer w-fit">
        <Checkbox
          checked={includeArchived}
          onCheckedChange={(checked) => setIncludeArchived(checked === true)}
        />
        <span className="text-sm text-muted-foreground">Show archived</span>
      </label>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <div className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/4" />
              </div>
            </Card>
          ))}
        </div>
      ) : courses && courses.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses.map((course) => (
            <OtherCourseCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Package className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              {includeArchived ? 'No other courses' : 'No other courses yet'}
            </h3>
            <p className="text-muted-foreground text-center mb-4">
              {includeArchived
                ? 'Start adding courses you own but haven\'t downloaded.'
                : 'No active courses. Try showing archived items.'}
            </p>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Other Course
            </Button>
          </CardContent>
        </Card>
      )}

      <AddOtherCourseDialog open={showAddDialog} onOpenChange={setShowAddDialog} />
    </div>
  );
}
