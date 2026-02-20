'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bookmark, Plus, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
  useWishlistCourses,
  useCreateWishlistCourse,
  useTags,
} from '@/lib/hooks';
import type { Tag, WishlistCourse, CreateWishlistCourseRequest } from '@/types';

function AddWishlistDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const { data: allTags } = useTags();
  const createWishlistCourse = useCreateWishlistCourse();

  const [name, setName] = useState('');
  const [authors, setAuthors] = useState('');
  const [url, setUrl] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const resetForm = () => {
    setName('');
    setAuthors('');
    setUrl('');
    setPrice('');
    setNotes('');
    setSelectedTags([]);
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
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

    const data: CreateWishlistCourseRequest = {
      name: name.trim(),
      ...(authors.trim() && { authors: authors.trim() }),
      ...(url.trim() && { url: url.trim() }),
      ...(price !== '' && !isNaN(Number(price)) && { price: Number(price) }),
      ...(notes.trim() && { notes: notes.trim() }),
      ...(selectedTags.length > 0 && { tags: selectedTags }),
    };

    try {
      await createWishlistCourse.mutateAsync(data);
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to Wishlist</DialogTitle>
          <DialogDescription>
            Track a course you&apos;d like to take someday.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="wishlist-name">Course Name *</Label>
            <Input
              id="wishlist-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Advanced TypeScript Patterns"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wishlist-authors">Author(s)</Label>
            <Input
              id="wishlist-authors"
              value={authors}
              onChange={(e) => setAuthors(e.target.value)}
              placeholder="e.g. Jane Doe"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wishlist-url">URL</Label>
            <Input
              id="wishlist-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wishlist-price">Price</Label>
            <Input
              id="wishlist-price"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wishlist-notes">Notes</Label>
            <Textarea
              id="wishlist-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why do you want to take this course?"
              rows={3}
            />
          </div>
          {allTags && allTags.length > 0 && (
            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="space-y-2">
                {allTags.map((tag: Tag) => (
                  <label key={tag.id} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={selectedTags.includes(tag.id)}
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
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createWishlistCourse.isPending}>
            {createWishlistCourse.isPending ? 'Adding...' : 'Add to Wishlist'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WishlistCard({ course }: { course: WishlistCourse }) {
  const isArchived = course.status === 'archived';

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
              <Badge variant="secondary" className="shrink-0 text-xs">
                Archived
              </Badge>
            )}
          </div>
          {course.authors && (
            <p className="text-sm text-muted-foreground">{course.authors}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {course.price != null && (
              <Badge variant="outline" className="text-xs">
                ${course.price.toFixed(2)}
              </Badge>
            )}
            {course.url && (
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

export default function WishlistPage() {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);

  const { data: courses, isLoading } = useWishlistCourses(includeArchived);

  return (
    <div className="container py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Wishlist</h1>
          <p className="text-muted-foreground">Courses you&apos;d like to take someday</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add to Wishlist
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
            <WishlistCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bookmark className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              {includeArchived ? 'No courses in wishlist' : 'Your wishlist is empty'}
            </h3>
            <p className="text-muted-foreground text-center mb-4">
              {includeArchived
                ? 'Start adding courses you want to take someday.'
                : 'No active wishlist items. Try showing archived items.'}
            </p>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add to Wishlist
            </Button>
          </CardContent>
        </Card>
      )}

      <AddWishlistDialog open={showAddDialog} onOpenChange={setShowAddDialog} />
    </div>
  );
}
