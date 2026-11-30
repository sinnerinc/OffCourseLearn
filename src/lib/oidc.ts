'use client';

import type PocketBase from 'pocketbase';
import type { RecordModel } from 'pocketbase';
import { Collections } from '@/lib/pocketbase';

// OIDC sign-in using a full-page redirect ("authorization code + PKCE") flow:
//
//   /login ──► provider's authorize URL ──► /auth/callback?code&state ──► PocketBase
//
// PocketBase holds the client secret and does the token exchange; the browser
// only carries the short-lived code. The provider itself is configured from
// OIDC_* env vars by pocketbase/pb_hooks/oidc.pb.js.
//
// The raw PocketBase API is used instead of the SDK's OAuth2 helpers because
// the pinned SDK (0.21) predates the server's renamed `redirectURL` field.

export const OIDC_PROVIDER = 'oidc';
const PENDING_KEY = 'ocl_oidc_pending';

export interface AuthMethods {
  passwordEnabled: boolean;
  oidc: { displayName: string } | null;
}

interface RawProvider {
  name: string;
  displayName: string;
  state: string;
  authURL: string;
  codeVerifier: string;
}

interface RawAuthMethods {
  password?: { enabled?: boolean };
  oauth2?: { enabled?: boolean; providers?: RawProvider[] };
}

interface PendingSignIn {
  state: string;
  codeVerifier: string;
  redirectURL: string;
  rememberMe: boolean;
}

function fetchRawAuthMethods(pb: PocketBase): Promise<RawAuthMethods> {
  // requestKey: null → never auto-cancelled by a concurrent identical request.
  return pb.send(`/api/collections/${Collections.USERS}/auth-methods`, { method: 'GET', requestKey: null });
}

function findOidcProvider(methods: RawAuthMethods): RawProvider | null {
  if (!methods.oauth2?.enabled) return null;
  return methods.oauth2.providers?.find((p) => p.name === OIDC_PROVIDER) ?? null;
}

export async function getAuthMethods(pb: PocketBase): Promise<AuthMethods> {
  const methods = await fetchRawAuthMethods(pb);
  const oidc = findOidcProvider(methods);
  return {
    passwordEnabled: methods.password?.enabled !== false,
    oidc: oidc ? { displayName: oidc.displayName || 'SSO' } : null,
  };
}

// Redirects the browser to the identity provider.
export async function startOidcSignIn(pb: PocketBase, rememberMe: boolean): Promise<void> {
  // Fresh state + PKCE verifier for every attempt.
  const provider = findOidcProvider(await fetchRawAuthMethods(pb));
  if (!provider) throw new Error('OIDC sign-in is not configured.');

  const redirectURL = `${window.location.origin}/auth/callback`;
  const pending: PendingSignIn = {
    state: provider.state,
    codeVerifier: provider.codeVerifier,
    redirectURL,
    rememberMe,
  };
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));

  // PocketBase's authURL ends with "redirect_uri=" for the caller to complete.
  window.location.assign(provider.authURL + encodeURIComponent(redirectURL));
}

// Exchanges the callback's `code` for a PocketBase session. Returns whether
// the user asked to be remembered.
export async function completeOidcSignIn(pb: PocketBase, params: URLSearchParams): Promise<{ rememberMe: boolean }> {
  const raw = sessionStorage.getItem(PENDING_KEY);
  sessionStorage.removeItem(PENDING_KEY);

  const providerError = params.get('error');
  if (providerError) {
    throw new Error(params.get('error_description') || `Sign-in was cancelled (${providerError}).`);
  }

  let pending: PendingSignIn | null = null;
  try {
    pending = raw ? (JSON.parse(raw) as PendingSignIn) : null;
  } catch {
    pending = null;
  }
  const code = params.get('code');
  if (!pending || !code || params.get('state') !== pending.state) {
    throw new Error('This sign-in link is invalid or has expired. Please try again.');
  }

  const result = await pb.send<{ token: string; record: RecordModel }>(
    `/api/collections/${Collections.USERS}/auth-with-oauth2`,
    {
      method: 'POST',
      requestKey: null,
      body: {
        provider: OIDC_PROVIDER,
        code,
        codeVerifier: pending.codeVerifier,
        redirectURL: pending.redirectURL,
      },
    }
  );
  pb.authStore.save(result.token, result.record);
  return { rememberMe: pending.rememberMe };
}
