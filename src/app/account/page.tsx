'use client';

import React from 'react';
import { Upload, Trash2, Globe } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { UserAvatar } from '@/components/user-avatar';
import { getPocketBase, Collections } from '@/lib/pocketbase';
import { useCurrentUser } from '@/lib/hooks';
import { logger } from '@/lib/logger';
import { getAuthMethods, type AuthMethods } from '@/lib/oidc';
import type { AppUser } from '@/types';

const MIN_PASSWORD_LENGTH = 8;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function errorMessage(e: unknown, fallback: string): string {
  const data = (e as { response?: { data?: Record<string, { message?: string }>; message?: string } })?.response;
  const fieldError = data?.data && Object.values(data.data).find((v) => v?.message)?.message;
  return fieldError || data?.message || fallback;
}

// Re-checks the current password before sensitive changes. (PocketBase lets a
// signed-in user change their own email/password directly, so the app asks
// for the current password itself.)
async function verifyPassword(email: string, password: string): Promise<boolean> {
  try {
    await getPocketBase().collection(Collections.USERS).authWithPassword(email, password);
    return true;
  } catch {
    return false;
  }
}

export default function AccountPage() {
  const { user, isAdmin } = useCurrentUser();
  const [authMethods, setAuthMethods] = React.useState<AuthMethods | null>(null);

  React.useEffect(() => {
    getAuthMethods(getPocketBase())
      .then(setAuthMethods)
      .catch(() => setAuthMethods({ passwordEnabled: true, oidc: null }));
  }, []);

  if (!user) return null;

  return (
    <div className="container max-w-3xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Account</h1>
        <p className="text-muted-foreground">Your sign-in details and profile picture</p>
      </div>

      <ProfileCard user={user} isAdmin={isAdmin} />
      {authMethods?.passwordEnabled && (
        <>
          <EmailCard user={user} />
          <PasswordCard user={user} />
        </>
      )}
      {authMethods && !authMethods.passwordEnabled && (
        <Card>
          <CardHeader>
            <CardTitle>Sign-in</CardTitle>
            <CardDescription>
              You sign in with {authMethods.oidc?.displayName ?? 'single sign-on'}. Your email and
              password are managed there.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

// ─── Profile (name + picture) ───────────────────────────────────────────────────

function ProfileCard({ user, isAdmin }: { user: AppUser; isAdmin: boolean }) {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [name, setName] = React.useState(user.name ?? '');
  const [savingName, setSavingName] = React.useState(false);
  const [avatarBusy, setAvatarBusy] = React.useState<null | 'upload' | 'gravatar' | 'remove'>(null);

  React.useEffect(() => {
    setName(user.name ?? '');
  }, [user.name]);

  const pb = getPocketBase();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      await pb.collection(Collections.USERS).update(user.id, { name: name.trim() });
      toast({ title: 'Name saved' });
    } catch (err) {
      toast({ title: 'Error', description: errorMessage(err, 'Failed to save name.'), variant: 'destructive' });
    } finally {
      setSavingName(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_AVATAR_BYTES) {
      toast({ title: 'Picture too large', description: 'Please choose an image under 5 MB.', variant: 'destructive' });
      return;
    }
    setAvatarBusy('upload');
    try {
      const form = new FormData();
      form.append('avatar', file);
      await pb.collection(Collections.USERS).update(user.id, form);
      logger.info('APP', 'Profile picture uploaded');
      toast({ title: 'Profile picture updated' });
    } catch (err) {
      toast({ title: 'Error', description: errorMessage(err, 'Failed to upload picture.'), variant: 'destructive' });
    } finally {
      setAvatarBusy(null);
    }
  };

  const handleGravatar = async () => {
    setAvatarBusy('gravatar');
    try {
      const res = await fetch('/api/account/gravatar', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch Gravatar.');
      // The server saved it; refresh our copy of the user record.
      await pb.collection(Collections.USERS).authRefresh();
      toast({ title: 'Profile picture updated', description: 'Imported from Gravatar.' });
    } catch (err) {
      toast({
        title: 'Gravatar',
        description: err instanceof Error ? err.message : 'Failed to fetch Gravatar.',
        variant: 'destructive',
      });
    } finally {
      setAvatarBusy(null);
    }
  };

  const handleRemove = async () => {
    setAvatarBusy('remove');
    try {
      await pb.collection(Collections.USERS).update(user.id, { avatar: null });
      toast({ title: 'Profile picture removed' });
    } catch (err) {
      toast({ title: 'Error', description: errorMessage(err, 'Failed to remove picture.'), variant: 'destructive' });
    } finally {
      setAvatarBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Profile
          <Badge variant="secondary">{isAdmin ? 'Administrator' : 'User'}</Badge>
        </CardTitle>
        <CardDescription>How you appear in OffCourseLearn</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          <UserAvatar user={user} size={80} />
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="hidden"
              onChange={handleUpload}
            />
            <Button variant="outline" size="sm" disabled={!!avatarBusy} onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4 mr-1" />
              {avatarBusy === 'upload' ? 'Uploading…' : 'Upload picture'}
            </Button>
            <Button variant="outline" size="sm" disabled={!!avatarBusy} onClick={handleGravatar}>
              <Globe className="h-4 w-4 mr-1" />
              {avatarBusy === 'gravatar' ? 'Fetching…' : 'Use Gravatar'}
            </Button>
            {user.avatar && (
              <Button variant="ghost" size="sm" disabled={!!avatarBusy} onClick={handleRemove}>
                <Trash2 className="h-4 w-4 mr-1" />
                Remove
              </Button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveName} className="flex items-end gap-2">
          <div className="flex-1 space-y-2">
            <Label htmlFor="account-name">Display name</Label>
            <Input id="account-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={user.email} />
          </div>
          <Button type="submit" disabled={savingName || name.trim() === (user.name ?? '').trim()}>
            {savingName ? 'Saving…' : 'Save'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Email ──────────────────────────────────────────────────────────────────────

function EmailCard({ user }: { user: AppUser }) {
  const { toast } = useToast();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const newEmail = email.trim();
    if (!newEmail || newEmail.toLowerCase() === user.email.toLowerCase()) {
      setError('Enter a different email address.');
      return;
    }
    setSaving(true);
    try {
      if (!(await verifyPassword(user.email, password))) {
        setError('Current password is incorrect.');
        return;
      }
      const pb = getPocketBase();
      await pb.collection(Collections.USERS).update(user.id, { email: newEmail });
      // Sign in again with the new email so the session stays valid.
      await pb.collection(Collections.USERS).authWithPassword(newEmail, password);
      logger.info('APP', 'Account email changed');
      toast({ title: 'Email changed', description: `You now sign in with ${newEmail}.` });
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(errorMessage(err, 'Failed to change email.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription>
          You currently sign in with <strong>{user.email}</strong>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-email">New email</Label>
              <Input id="new-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email-password">Current password</Label>
              <Input
                id="email-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Change email'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Password ───────────────────────────────────────────────────────────────────

function PasswordCard({ user }: { user: AppUser }) {
  const { toast } = useToast();
  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      if (!(await verifyPassword(user.email, current))) {
        setError('Current password is incorrect.');
        return;
      }
      const pb = getPocketBase();
      await pb.collection(Collections.USERS).update(user.id, {
        oldPassword: current,
        password: next,
        passwordConfirm: confirm,
      });
      // Changing the password invalidates existing sessions — sign in again.
      await pb.collection(Collections.USERS).authWithPassword(user.email, next);
      logger.info('APP', 'Account password changed');
      toast({ title: 'Password changed', description: 'Other devices will need to sign in again.' });
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(errorMessage(err, 'Failed to change password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>Choose a new password of at least {MIN_PASSWORD_LENGTH} characters</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2 sm:max-w-sm">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                minLength={MIN_PASSWORD_LENGTH}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Change password'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
