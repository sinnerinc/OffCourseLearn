'use client';

import React from 'react';
import Link from 'next/link';
import { FolderOpen, Clock, BookOpen } from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import type { Course, Tag } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';

interface CourseCardProps {
  course: Course;
  modulesCount?: number;
  lessonsCount?: number;
  completedLessons?: number;
  tags?: Tag[];
  className?: string;
}

const statusColors = {
  not_started: 'bg-muted text-muted-foreground',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  archived: 'bg-muted text-muted-foreground opacity-60',
};

const statusLabels = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  archived: 'Archived',
};

export function CourseCard({
  course,
  modulesCount = 0,
  lessonsCount = 0,
  completedLessons = 0,
  tags = [],
  className,
}: CourseCardProps) {
  const progressPercent = lessonsCount > 0 ? Math.round((completedLessons / lessonsCount) * 100) : 0;
  const expandedTags = Array.isArray(course.expand?.tags) ? course.expand.tags : [];
  const displayTags = tags.length > 0 ? tags : expandedTags;

  return (
    <Link href={`/courses/${course.slug}`}>
      <Card className={cn('h-full transition-colors hover:border-primary/50 cursor-pointer', className)}>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="line-clamp-2 text-lg">{course.title}</CardTitle>
            <Badge className={cn('shrink-0', statusColors[course.status])}>
              {statusLabels[course.status]}
            </Badge>
          </div>
          {course.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {course.description}
            </p>
          )}
        </CardHeader>

        <CardContent className="pb-2">
          <div className="flex flex-wrap gap-1 mb-3">
            {displayTags.slice(0, 4).map((tag) => (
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
            {displayTags.length > 4 && (
              <Badge variant="outline">+{displayTags.length - 4}</Badge>
            )}
          </div>

          {lessonsCount > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">{progressPercent}%</span>
              </div>
              <Progress value={progressPercent} className="h-2" />
            </div>
          )}
        </CardContent>

        <CardFooter className="pt-2">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <FolderOpen className="h-4 w-4" />
              <span>{modulesCount} modules</span>
            </div>
            <div className="flex items-center gap-1">
              <BookOpen className="h-4 w-4" />
              <span>{lessonsCount} lessons</span>
            </div>
            {course.updated && (
              <div className="flex items-center gap-1 ml-auto">
                <Clock className="h-4 w-4" />
                <span>{formatRelativeTime(course.updated)}</span>
              </div>
            )}
          </div>
        </CardFooter>
      </Card>
    </Link>
  );
}
