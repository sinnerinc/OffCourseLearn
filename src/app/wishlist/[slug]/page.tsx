'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Edit, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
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
  useWishlistCourse,
  useUpdateWishlistCourse,
  useDeleteWishlistCourse,
  useTags,
} from '@/lib/hooks';
import type { Tag } from '@/types';

interface WishlistDetailPageProps {
  params: Promise<{ slug: string }>;
}

export default function WishlistDetailPage({ params }: WishlistDetailPageProps) {
  const { slug } = use(params);
  const router = useRouter();
  const { toast } = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editAuthors, setEditAuthors] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);

  const { data: course, isLoading } = useWishlistCourse(slug);
  const { data: allTags } = useTags();
  const updateWishlistCourse = useUpdateWishlistCourse();
  const deleteWishlistCourse = useDeleteWishlistCourse();

  const handleOpenEdit = () => {
    if (!course) return;
    setEditName(course.name);
    setEditAuthors(course.authors || '');
    setEditUrl(course.url || '');
    setEditPrice(course.price != null ? String(course.price) : '');
    setEditNotes(course.notes || '');
    setEditTags(course.tags || []);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
  };

  const toggleTag = (tagId: string) => {
    setEditTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSave = async () => {
    if (!course) return;
    if (!editName.trim()) {
      toast({
        title: 'Error',
        description: 'Course name cannot be empty.',
        variant: 'destructive',
      });
      return;
    }

    try {
      await updateWishlistCourse.mutateAsync({
        id: course.id,
        data: {
          name: editName.trim(),
          authors: editAuthors.trim() || undefined,
          url: editUrl.trim() || undefined,
          price: editPrice !== '' && !isNaN(Number(editPrice)) ? Number(editPrice) : undefined,
          notes: editNotes.trim() || undefined,
          tags: editTags,
        },
      });
      toast({
        title: 'Saved',
        description: 'Wishlist item updated.',
      });
      setIsEditing(false);
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to save changes.',
        variant: 'destructive',
      });
    }
  };

  const handleArchive = async () => {
    if (!course) return;
    try {
      await updateWishlistCourse.mutateAsync({
        id: course.id,
        data: { status: 'archived' },
      });
      toast({
        title: 'Archived',
        description: `"${course.name}" has been archived.`,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to archive item.',
        variant: 'destructive',
      });
    }
  };

  const handleRestore = async () => {
    if (!course) return;
    try {
      await updateWishlistCourse.mutateAsync({
        id: course.id,
        data: { status: 'active' },
      });
      toast({
        title: 'Restored',
        description: `"${course.name}" is back in your wishlist.`,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to restore item.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!course) return;
    try {
      await deleteWishlistCourse.mutateAsync(course.id);
      toast({
        title: 'Deleted',
        description: 'Wishlist item removed.',
      });
      router.push('/wishlist');
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to delete item.',
        variant: 'destructive',
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container py-6 space-y-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container py-6">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <h3 className="text-lg font-semibold mb-2">Item not found</h3>
            <p className="text-muted-foreground text-center mb-4">
              This wishlist item doesn&apos;t exist or has been deleted.
            </p>
            <Link href="/wishlist">
              <Button>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Wishlist
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isArchived = course.status === 'archived';

  return (
    <div className="container py-6 space-y-6">
      {/* Back link */}
      <Link
        href="/wishlist"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4 mr-1" />
        Back to Wishlist
      </Link>

      {/* Archived banner */}
      {isArchived && (
        <div className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
          This item is archived — you marked it as &quot;not interested anymore&quot;.
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          {isEditing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="text-2xl font-bold h-auto text-2xl py-1"
              placeholder="Course name"
            />
          ) : (
            <h1 className="text-3xl font-bold tracking-tight">{course.name}</h1>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={handleCancelEdit}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateWishlistCourse.isPending}>
                {updateWishlistCourse.isPending ? 'Saving...' : 'Save'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={handleOpenEdit}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Button>
              {isArchived ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRestore}
                  disabled={updateWishlistCourse.isPending}
                >
                  Restore
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleArchive}
                  disabled={updateWishlistCourse.isPending}
                >
                  Not interested anymore
                </Button>
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Details card */}
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Authors */}
          <div className="space-y-1">
            <Label className="text-muted-foreground text-xs uppercase tracking-wide">
              Author(s)
            </Label>
            {isEditing ? (
              <Input
                value={editAuthors}
                onChange={(e) => setEditAuthors(e.target.value)}
                placeholder="e.g. Jane Doe"
              />
            ) : (
              <p className="text-sm">{course.authors || <span className="text-muted-foreground">—</span>}</p>
            )}
          </div>

          {/* URL */}
          <div className="space-y-1">
            <Label className="text-muted-foreground text-xs uppercase tracking-wide">URL</Label>
            {isEditing ? (
              <Input
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                placeholder="https://..."
              />
            ) : course.url ? (
              <a
                href={course.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {course.url}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>

          {/* Price */}
          <div className="space-y-1">
            <Label className="text-muted-foreground text-xs uppercase tracking-wide">Price</Label>
            {isEditing ? (
              <Input
                type="number"
                min="0"
                step="0.01"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                placeholder="0.00"
              />
            ) : (
              <p className="text-sm">
                {course.price != null ? `$${course.price.toFixed(2)}` : <span className="text-muted-foreground">—</span>}
              </p>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <Label className="text-muted-foreground text-xs uppercase tracking-wide">Notes</Label>
            {isEditing ? (
              <Textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Why do you want to take this course?"
                rows={4}
              />
            ) : (
              <p className="text-sm whitespace-pre-wrap">
                {course.notes || <span className="text-muted-foreground">—</span>}
              </p>
            )}
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs uppercase tracking-wide">Tags</Label>
            {isEditing ? (
              allTags && allTags.length > 0 ? (
                <div className="space-y-2">
                  {allTags.map((tag: Tag) => (
                    <label key={tag.id} className="flex items-center gap-2 cursor-pointer">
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
              ) : (
                <p className="text-sm text-muted-foreground">No tags available.</p>
              )
            ) : course.expand?.tags && course.expand.tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {course.expand.tags.map((tag: Tag) => (
                  <Badge
                    key={tag.id}
                    variant="outline"
                    style={{ borderColor: tag.color, color: tag.color }}
                  >
                    {tag.name}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Wishlist Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{course.name}&quot;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteWishlistCourse.isPending}
            >
              {deleteWishlistCourse.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
