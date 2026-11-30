import { NextResponse, type NextRequest } from 'next/server';
import type PocketBase from 'pocketbase';
import type { RecordModel } from 'pocketbase';
import { getServerPocketBase } from '@/lib/pocketbase';

// Server-side PocketBase client that acts on behalf of the signed-in user,
// using the `pb_auth` cookie sent with the request. PocketBase API rules are
// then enforced exactly as for the browser.
export function getRequestPocketBase(request: NextRequest): PocketBase {
  const pb = getServerPocketBase();
  pb.authStore.loadFromCookie(request.headers.get('cookie') || '');
  return pb;
}

type AuthResult =
  | { ok: true; pb: PocketBase; user: RecordModel; userId: string; isAdmin: boolean }
  | { ok: false; response: NextResponse };

// Validates the request's auth token against PocketBase (the cookie alone is
// not trusted) and returns the authenticated client.
export async function requireUser(request: NextRequest): Promise<AuthResult> {
  const pb = getRequestPocketBase(request);
  if (!pb.authStore.token) {
    return { ok: false, response: NextResponse.json({ error: 'Not signed in' }, { status: 401 }) };
  }
  try {
    const { record } = await pb.collection('users').authRefresh();
    return { ok: true, pb, user: record, userId: record.id, isAdmin: record.role === 'admin' };
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Not signed in' }, { status: 401 }) };
  }
}

export async function requireAdmin(request: NextRequest): Promise<AuthResult> {
  const result = await requireUser(request);
  if (result.ok && !result.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Only administrators can do this' }, { status: 403 }),
    };
  }
  return result;
}
