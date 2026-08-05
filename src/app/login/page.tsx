'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { getPocketBase, setRememberMeCookie, clearRememberMeCookie } from '@/lib/pocketbase';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check if first-run setup is needed
    fetch('/api/auth/setup-status')
      .then((r) => r.json())
      .then((data) => {
        if (data.needsSetup) {
          router.replace('/setup');
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSetup(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const pb = getPocketBase();
      await pb.collection('users').authWithPassword(email, password);

      // Export cookie with appropriate expiry
      const cookieOptions: Record<string, unknown> = { httpOnly: false, secure: false };
      if (rememberMe) {
        const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        cookieOptions.expires = expires;
        // Persist the chosen expiry so later auth-store changes (e.g. token
        // refresh) don't reset the cookie back to PocketBase's default duration.
        setRememberMeCookie(expires);
      } else {
        clearRememberMeCookie();
      }
      document.cookie = pb.authStore.exportToCookie(cookieOptions as Parameters<typeof pb.authStore.exportToCookie>[0]);

      // Use full navigation instead of soft navigation so the middleware
      // picks up the newly set auth cookie correctly.
      window.location.href = '/';
    } catch {
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingSetup) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <BookOpen className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl">OffCourseLearn</CardTitle>
          <CardDescription>Sign in to continue</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
              />
              <Label htmlFor="remember" className="text-sm font-normal cursor-pointer">
                Remember me for 30 days
              </Label>
            </div>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
