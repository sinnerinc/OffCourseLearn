'use client';

import React, { useState, useMemo } from 'react';
import { FolderOpen } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CourseCard } from '@/components/course-card';
import { CourseFilters } from '@/components/course-filters';
import { AddCourseDialog } from '@/components/add-course-dialog';
import { useCourses, useTags } from '@/lib/hooks';
import type { CourseFilters as CourseFiltersType } from '@/types';

export default function CoursesPage() {
  const [filters, setFilters] = useState<CourseFiltersType>({
    status: 'all',
    tags: [],
    search: '',
  });

  const { data: courses, isLoading, refetch } = useCourses(filters);
  const { data: tags } = useTags();

  const filteredCourses = useMemo(() => {
    if (!courses) return [];

    let result = [...courses];

    // Client-side search for more flexibility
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

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Courses</h1>
          <p className="text-muted-foreground">
            Browse and manage your courses
          </p>
        </div>
        <AddCourseDialog onSuccess={() => refetch()}>
          <Button>
            <FolderOpen className="h-4 w-4 mr-2" />
            Add Course
          </Button>
        </AddCourseDialog>
      </div>

      {/* Filters */}
      <CourseFilters
        filters={filters}
        onChange={setFilters}
        availableTags={tags || []}
      />

      {/* Course Grid */}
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCourses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              tags={course.expand?.tags}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No courses found</h3>
            <p className="text-muted-foreground text-center mb-4">
              {filters.search || filters.tags?.length || filters.status !== 'all'
                ? 'Try adjusting your filters to find what you\'re looking for.'
                : 'Add your first course to start tracking your learning progress.'}
            </p>
            {!filters.search && !filters.tags?.length && filters.status === 'all' && (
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
