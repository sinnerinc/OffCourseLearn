'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getPocketBase, persistSignIn } from '@/lib/pocketbase';
import { completeOidcSignIn } from '@/lib/oidc';

// Landing page for the identity provider's redirect after OIDC sign-in.
export default function AuthCallbackPage() {
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    // The code can only be redeemed once; guard against StrictMode's double effect.
    if (started.current) return;
    started.current = true;

    const pb = getPocketBase();
    completeOidcSignIn(pb, new URLSearchParams(window.location.search))
      .then(({ rememberMe }) => {
        persistSignIn(pb, rememberMe);
        // Full navigation so the middleware sees the new auth cookie.
        window.location.replace('/');
      })
      .catch((err: unknown) => {
        pb.authStore.clear();
        setError(err instanceof Error && err.message ? err.message : 'Sign-in failed.');
      });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <AppLogo className="h-12 w-12" />
          </div>
          <CardTitle className="text-2xl">OffCourseLearn</CardTitle>
          <CardDescription>{error ? 'Sign-in failed' : 'Signing you in…'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <>
              <p className="text-sm text-destructive text-center">{error}</p>
              <Button asChild className="w-full">
                <Link href="/login">Back to sign in</Link>
              </Button>
            </>
          ) : (
            <div className="flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
