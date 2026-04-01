'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  PlayCircle,
  CheckCircle,
  Clock,
  TrendingUp,
  FolderOpen,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CourseCard } from '@/components/course-card';
import { AddCourseDialog } from '@/components/add-course-dialog';
import { useCourses, useCourseStats, useCourseCounts } from '@/lib/hooks';
import type { Course } from '@/types';

export default function DashboardPage() {
  const { data: courses, isLoading: coursesLoading, refetch } = useCourses();
  const { data: stats, isLoading: statsLoading } = useCourseStats();
  const { data: courseCounts } = useCourseCounts();

  const recentCourses = courses?.slice(0, 4) || [];
  const inProgressCourses = courses?.filter((c: Course) => c.status === 'in_progress') || [];

  return (
    <div className="container py-6 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Track your learning progress
          </p>
        </div>
        <AddCourseDialog onSuccess={() => refetch()}>
          <Button>
            <FolderOpen className="h-4 w-4 mr-2" />
            Add Course
          </Button>
        </AddCourseDialog>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Courses</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{stats?.totalCourses || 0}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <PlayCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{stats?.inProgress || 0}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{stats?.completed || 0}</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Not Started</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{stats?.notStarted || 0}</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Continue Learning */}
      {inProgressCourses.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <TrendingUp className="h-6 w-6" />
              Continue Learning
            </h2>
            <Link href="/courses?status=in_progress">
              <Button variant="ghost">View all</Button>
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {inProgressCourses.slice(0, 4).map((course: Course) => (
              <CourseCard
                key={course.id}
                course={course}
                modulesCount={courseCounts?.[course.id]?.modulesCount}
                lessonsCount={courseCounts?.[course.id]?.lessonsCount}
                completedLessons={courseCounts?.[course.id]?.completedLessons}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recent Courses */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Recent Courses</h2>
          <Link href="/courses">
            <Button variant="ghost">View all</Button>
          </Link>
        </div>

        {coursesLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-2 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : recentCourses.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recentCourses.map((course: Course) => (
              <CourseCard
                key={course.id}
                course={course}
                modulesCount={courseCounts?.[course.id]?.modulesCount}
                lessonsCount={courseCounts?.[course.id]?.lessonsCount}
                completedLessons={courseCounts?.[course.id]?.completedLessons}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No courses yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Add your first course to start tracking your learning progress.
              </p>
              <AddCourseDialog onSuccess={() => refetch()}>
                <Button>
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Add Course
                </Button>
              </AddCourseDialog>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
