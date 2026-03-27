'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MoreVertical, Trash2, Edit, ExternalLink, Archive, RotateCcw, ArrowUpRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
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
import { useToast } from '@/components/ui/use-toast';
import {
  useWishlistCourse,
  useUpdateWishlistCourse,
  useDeleteWishlistCourse,
  usePromoteToOtherCourse,
} from '@/lib/hooks';
import { WishlistCourseForm, emptyWishlistCourseForm } from '@/components/wishlist-course-form';
import type { Tag } from '@/types';
import type { WishlistCourseFormValue } from '@/components/wishlist-course-form';

interface WishlistDetailPageProps {
  params: Promise<{ slug: string }>;
}

function formatCostDisplay(cost: number | undefined, currencyExpand?: { symbol?: string; code?: string }): string {
  if (cost == null) return '—';
  if (cost === 0) return 'Free';
  if (currencyExpand) {
    return currencyExpand.symbol
      ? `${cost} ${currencyExpand.symbol}`
      : `${cost} ${currencyExpand.code}`;
  }
  return String(cost);
}

export default function WishlistDetailPage({ params }: WishlistDetailPageProps) {
  const { slug } = use(params);
  const router = useRouter();
  const { toast } = useToast();

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  const [editName, setEditName] = useState('');
  const [editDetails, setEditDetails] = useState<WishlistCourseFormValue>(emptyWishlistCourseForm());

  const { data: course, isLoading } = useWishlistCourse(slug);
  const updateWishlistCourse = useUpdateWishlistCourse();
  const deleteWishlistCourse = useDeleteWishlistCourse();
  const promoteToOtherCourse = usePromoteToOtherCourse();

  const handleOpenEdit = () => {
    if (!course) return;
    setEditName(course.name);
    setEditDetails({
      description: course.description ?? '',
      source: course.source ?? null,
      originalUrl: course.originalUrl ?? '',
      cost: course.cost != null && course.cost !== 0 ? String(course.cost) : '',
      currency: course.currency ?? null,
      isFree: course.cost === 0,
      notes: course.notes ?? '',
      tags: Array.isArray(course.tags) ? course.tags : (typeof course.tags === 'string' && course.tags ? [course.tags] : []),
    });
    setShowEditDialog(true);
  };

  const handleSave = async () => {
    if (!course) return;
    if (!editName.trim()) {
      toast({ title: 'Error', description: 'Course name cannot be empty.', variant: 'destructive' });
      return;
    }

    try {
      await updateWishlistCourse.mutateAsync({
        id: course.id,
        data: {
          name: editName.trim(),
          description: editDetails.description || undefined,
          source: editDetails.source || undefined,
          originalUrl: editDetails.originalUrl || undefined,
          cost: editDetails.isFree ? 0 : (editDetails.cost !== '' ? Number(editDetails.cost) : undefined),
          currency: !editDetails.isFree && editDetails.currency ? editDetails.currency : undefined,
          notes: editDetails.notes || undefined,
          tags: editDetails.tags,
        },
      });
      toast({ title: 'Saved', description: 'Wishlist item updated.' });
      setShowEditDialog(false);
    } catch {
      toast({ title: 'Error', description: 'Failed to save changes.', variant: 'destructive' });
    }
  };

  const handleArchive = async () => {
    if (!course) return;
    try {
      await updateWishlistCourse.mutateAsync({ id: course.id, data: { status: 'archived' } });
      toast({ title: 'Archived', description: `"${course.name}" has been archived.` });
    } catch {
      toast({ title: 'Error', description: 'Failed to archive item.', variant: 'destructive' });
    }
  };

  const handleRestore = async () => {
    if (!course) return;
    try {
      await updateWishlistCourse.mutateAsync({ id: course.id, data: { status: 'active' } });
      toast({ title: 'Restored', description: `"${course.name}" is back in your wishlist.` });
    } catch {
      toast({ title: 'Error', description: 'Failed to restore item.', variant: 'destructive' });
    }
  };

  const handlePromote = async () => {
    if (!course) return;
    try {
      await promoteToOtherCourse.mutateAsync(course.id);
      toast({ title: 'Promoted', description: `"${course.name}" moved to Other Courses.` });
      router.push(`/other-courses/${course.slug}`);
    } catch {
      toast({ title: 'Error', description: 'Failed to promote course.', variant: 'destructive' });
    }
  };

  const handleOpenDelete = () => {
    setDeleteConfirmName('');
    setShowDeleteDialog(true);
  };

  const handleDelete = async () => {
    if (!course) return;
    try {
      await deleteWishlistCourse.mutateAsync(course.id);
      toast({ title: 'Deleted', description: 'Wishlist item removed.' });
      router.push('/wishlist');
    } catch {
      toast({ title: 'Error', description: 'Failed to delete item.', variant: 'destructive' });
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
  const costDisplay = formatCostDisplay(course.cost, course.expand?.currency);
  const tags = course.expand?.tags;
  const source = course.expand?.source;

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
        <div className="space-y-2 min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">{course.name}</h1>
          {isArchived && <Badge variant="secondary">Archived</Badge>}
          {tags && tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag: Tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  style={{ borderColor: tag.color, color: tag.color }}
                >
                  {tag.name}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="shrink-0">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleOpenEdit}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Details
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handlePromote} disabled={promoteToOtherCourse.isPending}>
              <ArrowUpRight className="h-4 w-4 mr-2" />
              Promote to Other Courses
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isArchived ? (
              <DropdownMenuItem onClick={handleRestore} disabled={updateWishlistCourse.isPending}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={handleArchive} disabled={updateWishlistCourse.isPending}>
                <Archive className="h-4 w-4 mr-2" />
                Not interested anymore
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={handleOpenDelete}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Details card */}
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Description */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Description</p>
            {course.description ? (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{course.description}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>

          {/* Source */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Source</p>
            <p className="text-sm">{source ? source.name : <span className="text-muted-foreground">—</span>}</p>
          </div>

          {/* Original URL */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Original URL</p>
            {course.originalUrl ? (
              <a
                href={course.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {course.originalUrl}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>

          {/* Cost */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Cost</p>
            <p className="text-sm">{costDisplay}</p>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Notes</p>
            {course.notes ? (
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{course.notes}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Wishlist Item</DialogTitle>
            <DialogDescription>Update the course information.</DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh] pr-2">
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-wl-name">Course Name</Label>
                <Input
                  id="edit-wl-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter course name…"
                />
              </div>
              <WishlistCourseForm value={editDetails} onChange={setEditDetails} />
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={updateWishlistCourse.isPending}>
              {updateWishlistCourse.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Wishlist Item</DialogTitle>
            <DialogDescription>
              This action cannot be undone. Type <strong>{course.name}</strong> below to confirm deletion.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deleteConfirmName}
            onChange={(e) => setDeleteConfirmName(e.target.value)}
            placeholder={course.name}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteConfirmName !== course.name || deleteWishlistCourse.isPending}
            >
              {deleteWishlistCourse.isPending ? 'Deleting…' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
