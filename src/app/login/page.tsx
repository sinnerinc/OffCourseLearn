'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { getPocketBase, persistSignIn } from '@/lib/pocketbase';
import { getAuthMethods, startOidcSignIn, type AuthMethods } from '@/lib/oidc';

// Shown if PocketBase can't be reached: fall back to the classic form.
const DEFAULT_AUTH_METHODS: AuthMethods = { passwordEnabled: true, oidc: null };

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [oidcLoading, setOidcLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [authMethods, setAuthMethods] = useState<AuthMethods>(DEFAULT_AUTH_METHODS);
  const router = useRouter();

  useEffect(() => {
    // Check if first-run setup is needed, and which sign-in methods are enabled.
    const setup = fetch('/api/auth/setup-status')
      .then((r) => r.json())
      .then((data) => {
        if (data.needsSetup) {
          router.replace('/setup');
        }
      })
      .catch(() => {});
    const methods = getAuthMethods(getPocketBase())
      .then(setAuthMethods)
      .catch(() => {});
    Promise.all([setup, methods]).finally(() => setCheckingSetup(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const pb = getPocketBase();
      await pb.collection('users').authWithPassword(email, password);
      persistSignIn(pb, rememberMe);

      // Use full navigation instead of soft navigation so the middleware
      // picks up the newly set auth cookie correctly.
      window.location.href = '/';
    } catch {
      setError('Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleOidc = async () => {
    setError('');
    setOidcLoading(true);
    try {
      await startOidcSignIn(getPocketBase(), rememberMe);
      // The browser is navigating away; keep the button busy.
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Could not start sign-in.');
      setOidcLoading(false);
    }
  };

  if (checkingSetup) {
    return null;
  }

  const { passwordEnabled, oidc } = authMethods;
  const busy = loading || oidcLoading;

  const rememberMeField = (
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
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <AppLogo className="h-12 w-12" />
          </div>
          <CardTitle className="text-2xl">OffCourseLearn</CardTitle>
          <CardDescription>Sign in to continue</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {passwordEnabled && (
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
                  autoFocus={!oidc}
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
              {rememberMeField}
              <Button type="submit" className="w-full" disabled={busy}>
                {loading ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          )}

          {oidc && (
            <>
              {passwordEnabled ? (
                <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground">
                  <span className="h-px flex-1 bg-border" />
                  or
                  <span className="h-px flex-1 bg-border" />
                </div>
              ) : (
                rememberMeField
              )}
              <Button
                type="button"
                variant={passwordEnabled ? 'outline' : 'default'}
                className="w-full"
                onClick={handleOidc}
                disabled={busy}
                autoFocus={!passwordEnabled}
              >
                <KeyRound className="mr-2 h-4 w-4" />
                {oidcLoading ? 'Redirecting…' : `Sign in with ${oidc.displayName}`}
              </Button>
            </>
          )}

          {!passwordEnabled && !oidc && (
            <p className="text-sm text-muted-foreground text-center">
              No sign-in method is currently available. Please contact your administrator.
            </p>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
