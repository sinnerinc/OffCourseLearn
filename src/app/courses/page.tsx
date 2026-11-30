'use client';

import React, { useState, useMemo } from 'react';
import { FolderOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CourseCard } from '@/components/course-card';
import { CourseFilters } from '@/components/course-filters';
import { AddCourseDialog } from '@/components/add-course-dialog';
import { useCurrentUser } from '@/lib/hooks/use-auth';
import {
  CourseListView,
  ViewToggle,
  STATUS_CONFIG,
  formatCostDisplay,
  useViewMode,
  type ListRow,
} from '@/components/course-list-view';
import { useCourses, useTags, useCourseCounts } from '@/lib/hooks';
import type { CourseFilters as CourseFiltersType, Course } from '@/types';

function toListRow(course: Course): ListRow {
  const sc = STATUS_CONFIG[course.status] ?? { label: course.status, className: 'bg-muted text-muted-foreground' };
  return {
    id: course.id,
    href: `/courses/${course.slug}`,
    title: course.title,
    status: course.status,
    statusLabel: sc.label,
    statusClassName: sc.className,
    source: course.expand?.source?.name,
    url: course.originalUrl,
    cost: course.cost,
    costDisplay: formatCostDisplay(course.cost, course.expand?.currency),
    tags: Array.isArray(course.expand?.tags) ? course.expand.tags : [],
  };
}

export default function CoursesPage() {
  const [filters, setFilters] = useState<CourseFiltersType>({
    status: 'all',
    tags: [],
    search: '',
  });
  const [viewMode, setViewMode] = useViewMode();
  const { isAdmin } = useCurrentUser();

  const { data: courses, isLoading, refetch } = useCourses(filters);
  const { data: tags } = useTags();
  const { data: courseCounts } = useCourseCounts();

  const filteredCourses = useMemo(() => {
    if (!courses) return [];
    let result = [...courses];
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(
        (course) =>
          course.title.toLowerCase().includes(searchLower) ||
          course.description?.toLowerCase().includes(searchLower)
      );
    }
    return result;
  }, [courses, filters.search]);

  const listRows = useMemo(() => filteredCourses.map(toListRow), [filteredCourses]);

  const hasFilters = !!(filters.search || filters.tags?.length || filters.status !== 'all');

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Courses</h1>
          <p className="text-muted-foreground">Browse and manage your courses</p>
        </div>
        {isAdmin && (
          <AddCourseDialog onSuccess={() => refetch()}>
            <Button>
              <FolderOpen className="h-4 w-4 mr-2" />
              Add Course
            </Button>
          </AddCourseDialog>
        )}
      </div>

      {/* Filters + view toggle */}
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <CourseFilters filters={filters} onChange={setFilters} availableTags={tags || []} />
        </div>
        <ViewToggle view={viewMode} onChange={setViewMode} />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i}>
              <div className="p-6 space-y-3">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-2 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : filteredCourses.length > 0 ? (
        viewMode === 'grid' ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                tags={course.expand?.tags}
                modulesCount={courseCounts?.[course.id]?.modulesCount}
                lessonsCount={courseCounts?.[course.id]?.lessonsCount}
                completedLessons={courseCounts?.[course.id]?.completedLessons}
              />
            ))}
          </div>
        ) : (
          <CourseListView rows={listRows} />
        )
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No courses found</h3>
            <p className="text-muted-foreground text-center mb-4">
              {hasFilters
                ? "Try adjusting your filters to find what you're looking for."
                : isAdmin
                  ? 'Add your first course to start tracking your learning progress.'
                  : 'No courses have been added yet. Ask an administrator to add some.'}
            </p>
            {!hasFilters && isAdmin && (
              <AddCourseDialog onSuccess={() => refetch()}>
                <Button>
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Add Course
                </Button>
              </AddCourseDialog>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
