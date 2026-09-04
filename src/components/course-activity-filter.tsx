'use client';

import React, { useState } from 'react';
import { Check, X, Filter } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useCourses } from '@/lib/hooks/use-courses';
import { useScrollLockEscape } from '@/lib/hooks/use-scroll-lock-escape';
import { cn } from '@/lib/utils';

interface CourseActivityFilterProps {
  value: string[];
  onChange: (ids: string[]) => void;
}

export function CourseActivityFilter({ value, onChange }: CourseActivityFilterProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { data: courses = [] } = useCourses({ status: 'all' });
  const listRef = useScrollLockEscape<HTMLDivElement>();

  const filtered = courses.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));
  const selectedCourses = courses.filter((c) => value.includes(c.id));

  const toggle = (id: string) => {
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="font-normal">
            <Filter className="h-3.5 w-3.5 mr-1.5" />
            {value.length === 0 ? 'All courses' : `${value.length} course${value.length === 1 ? '' : 's'} selected`}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-2" align="start">
          <Input
            placeholder="Search courses…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 h-8"
            autoFocus
          />
          <div ref={listRef} className="max-h-64 overflow-y-auto overscroll-contain space-y-0.5">
            {filtered.map((course) => (
              <button
                key={course.id}
                type="button"
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-muted text-left',
                  value.includes(course.id) && 'bg-muted/50'
                )}
                onClick={() => toggle(course.id)}
              >
                <span className="flex-1 min-w-0 truncate" title={course.title}>{course.title}</span>
                {value.includes(course.id) && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-2">No courses found.</p>
            )}
          </div>
        </PopoverContent>
      </Popover>

      {selectedCourses.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedCourses.map((course) => (
            <Badge key={course.id} variant="outline" className="gap-1">
              {course.title}
              <button
                type="button"
                onClick={() => toggle(course.id)}
                className="ml-0.5 hover:opacity-70"
                aria-label={`Remove ${course.title}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
