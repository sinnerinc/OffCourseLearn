'use client';

import React from 'react';
import { KeyRound, Plus, Shield, ShieldOff, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { UserAvatar } from '@/components/user-avatar';
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useCurrentUser,
  getUserDisplayName,
} from '@/lib/hooks';
import type { AppUser } from '@/types';

const MIN_PASSWORD_LENGTH = 8;

function errorMessage(e: unknown, fallback: string): string {
  const data = (e as { response?: { data?: Record<string, { message?: string }>; message?: string } })?.response;
  const fieldError = data?.data && Object.values(data.data).find((v) => v?.message)?.message;
  return fieldError || data?.message || fallback;
}

export function UsersSection() {
  const { user: me } = useCurrentUser();
  const { data: users = [], isLoading } = useUsers();
  const updateUser = useUpdateUser();
  const { toast } = useToast();

  const [showAdd, setShowAdd] = React.useState(false);
  const [resetTarget, setResetTarget] = React.useState<AppUser | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<AppUser | null>(null);

  const handleToggleAdmin = async (user: AppUser) => {
    const role = user.role === 'admin' ? 'user' : 'admin';
    try {
      await updateUser.mutateAsync({ userId: user.id, data: { role } });
      toast({
        title: role === 'admin' ? 'Administrator added' : 'Administrator removed',
        description: `${getUserDisplayName(user)} is now ${role === 'admin' ? 'an administrator' : 'a regular user'}.`,
      });
    } catch (e) {
      toast({ title: 'Error', description: errorMessage(e, 'Failed to change role.'), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Courses are shared with everyone. Progress, notes, bookmarks, activity, wishlist and other courses are
          private to each user. Administrators can add courses and manage these settings.
        </p>
        <Button size="sm" onClick={() => setShowAdd(true)} className="shrink-0">
          <Plus className="h-4 w-4 mr-1" />
          Add user
        </Button>
      </div>

      {isLoading ? (
        <div className="h-12 rounded-md bg-muted animate-pulse" />
      ) : (
        <ul className="divide-y rounded-md border">
          {users.map((user) => {
            const isMe = user.id === me?.id;
            const isAdminUser = user.role === 'admin';
            return (
              <li key={user.id} className="flex items-center gap-3 px-4 py-3">
                <UserAvatar user={user} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{user.name?.trim() || user.email}</span>
                    {isAdminUser && <Badge variant="secondary">Admin</Badge>}
                    {isMe && <Badge variant="outline">You</Badge>}
                  </div>
                  {user.name?.trim() && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isMe || updateUser.isPending}
                    title={isMe ? 'You cannot change your own role' : undefined}
                    onClick={() => handleToggleAdmin(user)}
                  >
                    {isAdminUser ? <ShieldOff className="h-4 w-4 mr-1" /> : <Shield className="h-4 w-4 mr-1" />}
                    {isAdminUser ? 'Remove admin' : 'Make admin'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    title={isMe ? 'Change your own password on the Account page' : 'Reset password'}
                    disabled={isMe}
                    onClick={() => setResetTarget(user)}
                  >
                    <KeyRound className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    title={isMe ? 'You cannot delete yourself' : 'Delete user'}
                    disabled={isMe}
                    onClick={() => setDeleteTarget(user)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AddUserDialog open={showAdd} onOpenChange={setShowAdd} />
      <ResetPasswordDialog user={resetTarget} onClose={() => setResetTarget(null)} />
      <DeleteUserDialog user={deleteTarget} onClose={() => setDeleteTarget(null)} />
    </div>
  );
}

function AddUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const createUser = useCreateUser();
  const { toast } = useToast();
  const [email, setEmail] = React.useState('');
  const [name, setName] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setEmail('');
      setName('');
      setPassword('');
      setIsAdmin(false);
      setError('');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    try {
      await createUser.mutateAsync({ email: email.trim(), name: name.trim(), password, role: isAdmin ? 'admin' : 'user' });
      toast({ title: 'User added', description: `${email.trim()} can now sign in.` });
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err, 'Failed to add user.'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add user</DialogTitle>
            <DialogDescription>
              Share the email and password with them; they can change both on their Account page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-user-email">Email</Label>
            <Input id="new-user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-user-name">Name (optional)</Label>
            <Input id="new-user-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-user-password">Password</Label>
            <Input
              id="new-user-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
            <p className="text-xs text-muted-foreground">At least {MIN_PASSWORD_LENGTH} characters</p>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="new-user-admin" checked={isAdmin} onCheckedChange={(c) => setIsAdmin(c === true)} />
            <Label htmlFor="new-user-admin" className="text-sm font-normal cursor-pointer">
              Administrator
            </Label>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createUser.isPending}>
              {createUser.isPending ? 'Adding…' : 'Add user'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: AppUser | null; onClose: () => void }) {
  const updateUser = useUpdateUser();
  const { toast } = useToast();
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setPassword('');
    setError('');
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    try {
      await updateUser.mutateAsync({ userId: user.id, data: { password } });
      toast({ title: 'Password reset', description: `New password set for ${getUserDisplayName(user)}.` });
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to reset password.'));
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              Set a new password for <strong>{user ? getUserDisplayName(user) : ''}</strong>. They will be signed out
              of other devices.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reset-password">New password</Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={MIN_PASSWORD_LENGTH}
              required
              autoFocus
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateUser.isPending}>
              {updateUser.isPending ? 'Saving…' : 'Reset password'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteUserDialog({ user, onClose }: { user: AppUser | null; onClose: () => void }) {
  const deleteUser = useDeleteUser();
  const { toast } = useToast();

  const handleDelete = async () => {
    if (!user) return;
    try {
      await deleteUser.mutateAsync(user.id);
      toast({ title: 'User deleted', description: `${getUserDisplayName(user)} has been removed.` });
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: errorMessage(err, 'Failed to delete user.'), variant: 'destructive' });
    }
  };

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete user?</DialogTitle>
          <DialogDescription>
            <strong>{user ? getUserDisplayName(user) : ''}</strong> will no longer be able to sign in. All of their
            progress, notes, bookmarks, activity, wishlist and other courses will be permanently deleted. Shared
            courses, tags and sources are kept.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleteUser.isPending}>
            {deleteUser.isPending ? 'Deleting…' : 'Delete user'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
