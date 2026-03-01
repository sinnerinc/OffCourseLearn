'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Bookmark, Plus, ExternalLink, Search, X, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useWishlistCourses, useCreateWishlistCourse, useTags } from '@/lib/hooks';
import { WishlistCourseForm, emptyWishlistCourseForm } from '@/components/wishlist-course-form';
import {
  CourseListView,
  ViewToggle,
  STATUS_CONFIG,
  formatCostDisplay,
  useViewMode,
  type ListRow,
} from '@/components/course-list-view';
import type { WishlistCourse, Tag } from '@/types';
import type { WishlistCourseFormValue } from '@/components/wishlist-course-form';

type StatusFilter = 'active' | 'archived' | 'all';

function toListRow(course: WishlistCourse): ListRow {
  const sc = STATUS_CONFIG[course.status] ?? { label: course.status, className: 'bg-muted text-muted-foreground' };
  return {
    id: course.id,
    href: `/wishlist/${course.slug}`,
    title: course.name,
    status: course.status,
    statusLabel: sc.label,
    statusClassName: sc.className,
    source: course.expand?.source?.name,
    url: course.originalUrl,
    cost: course.cost,
    costDisplay: formatCostDisplay(course.cost, course.expand?.currency),
    tags: course.expand?.tags ?? [],
  };
}

function formatCost(course: WishlistCourse): string | null {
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

function AddWishlistDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const createWishlistCourse = useCreateWishlistCourse();

  const [name, setName] = useState('');
  const [details, setDetails] = useState<WishlistCourseFormValue>(emptyWishlistCourseForm());

  const resetForm = () => {
    setName('');
    setDetails(emptyWishlistCourseForm());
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

    try {
      await createWishlistCourse.mutateAsync({
        name: name.trim(),
        description: details.description || undefined,
        source: details.source || undefined,
        originalUrl: details.originalUrl || undefined,
        cost: details.isFree ? 0 : (details.cost !== '' ? Number(details.cost) : undefined),
        currency: !details.isFree && details.currency ? details.currency : undefined,
        notes: details.notes || undefined,
        tags: details.tags.length > 0 ? details.tags : undefined,
      });
      toast({
        title: 'Added to wishlist',
        description: `"${name.trim()}" has been added to your wishlist.`,
      });
      handleClose();
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to add course to wishlist.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add to Wishlist</DialogTitle>
          <DialogDescription>Track a course you&apos;d like to take someday.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[70vh] pr-2">
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="wl-name">Course Name *</Label>
              <Input
                id="wl-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Advanced TypeScript Patterns"
                autoFocus
              />
            </div>
            <WishlistCourseForm value={details} onChange={setDetails} />
          </div>
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={createWishlistCourse.isPending}>
            {createWishlistCourse.isPending ? 'Adding…' : 'Add to Wishlist'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WishlistCard({ course }: { course: WishlistCourse }) {
  const isArchived = course.status === 'archived';
  const source = course.expand?.source;

  return (
    <Link href={`/wishlist/${course.slug}`}>
      <Card
        className={`h-full transition-colors hover:border-primary/50 cursor-pointer ${
          isArchived ? 'opacity-60' : ''
        }`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold leading-tight line-clamp-2">{course.name}</h3>
            {isArchived && (
              <Badge variant="secondary" className="shrink-0 text-xs">Archived</Badge>
            )}
          </div>
          {source && (
            <p className="text-sm text-muted-foreground">on {source.name}</p>
          )}
          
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

export default function WishlistPage() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [viewMode, setViewMode] = useViewMode();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [tagFilter, setTagFilter] = useState<string[]>([]);

  // Always load all items and filter client-side
  const { data: allCourses, isLoading } = useWishlistCourses(true);
  const { data: tags } = useTags();

  const courses = useMemo(() => {
    if (!allCourses) return [];
    return allCourses.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (search && !c.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (tagFilter.length > 0 && !tagFilter.every((t) => c.tags?.includes(t))) return false;
      return true;
    });
  }, [allCourses, statusFilter, search, tagFilter]);

  const hasActiveFilters = search || statusFilter !== 'active' || tagFilter.length > 0;
  const listRows = useMemo(() => courses.map(toListRow), [courses]);

  const handleTagToggle = (tagId: string) => {
    setTagFilter((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('active');
    setTagFilter([]);
  };

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Wishlist</h1>
          <p className="text-muted-foreground">Keep track of courses and trainings you&apos;d like to take someday but not just yet</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add to Wishlist
        </Button>
      </div>

      {/* Filters + view toggle */}
      <div className="flex items-start gap-3">
      <div className="flex flex-wrap items-center gap-3 flex-1">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search wishlist..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
          {search && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
              onClick={() => setSearch('')}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Status filter */}
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>

        {/* Tags filter */}
        {tags && tags.length > 0 && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Filter className="h-4 w-4" />
                Tags
                {tagFilter.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{tagFilter.length}</Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-3">
              <div className="space-y-2">
                {tags.map((tag: Tag) => (
                  <div key={tag.id} className="flex items-center gap-2">
                    <Checkbox
                      id={`wl-tag-${tag.id}`}
                      checked={tagFilter.includes(tag.id)}
                      onCheckedChange={() => handleTagToggle(tag.id)}
                    />
                    <label
                      htmlFor={`wl-tag-${tag.id}`}
                      className="flex items-center gap-2 cursor-pointer text-sm"
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tag.color }} />
                      {tag.name}
                    </label>
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}

        {/* Clear filters */}
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="h-4 w-4 mr-1" />
            Clear filters
          </Button>
        )}
      </div>
      <ViewToggle view={viewMode} onChange={setViewMode} />
      </div>

      {/* Active tag badges */}
      {tagFilter.length > 0 && tags && (
        <div className="flex flex-wrap gap-2">
          {tagFilter.map((tagId) => {
            const tag = tags.find((t: Tag) => t.id === tagId);
            if (!tag) return null;
            return (
              <Badge
                key={tag.id}
                variant="outline"
                className="gap-1 cursor-pointer"
                style={{ borderColor: tag.color, color: tag.color }}
                onClick={() => handleTagToggle(tag.id)}
              >
                {tag.name}
                <X className="h-3 w-3" />
              </Badge>
            );
          })}
        </div>
      )}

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
      ) : courses.length > 0 ? (
        viewMode === 'grid' ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {courses.map((course) => (
              <WishlistCard key={course.id} course={course} />
            ))}
          </div>
        ) : (
          <CourseListView rows={listRows} />
        )
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bookmark className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              {hasActiveFilters ? 'No courses match your filters' : 'Your wishlist is empty'}
            </h3>
            <p className="text-muted-foreground text-center mb-4">
              {hasActiveFilters
                ? 'Try adjusting your filters to find what you\'re looking for.'
                : 'Start adding courses you want to take someday.'}
            </p>
            {!hasActiveFilters && (
              <Button onClick={() => setShowAddDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add to Wishlist
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <AddWishlistDialog open={showAddDialog} onOpenChange={setShowAddDialog} />
    </div>
  );
}
