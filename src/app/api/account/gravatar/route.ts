import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Collections } from '@/lib/pocketbase';
import { requireUser } from '@/lib/server-auth';
import { logger } from '@/lib/logger';

const GRAVATAR_SIZE = 256;

// POST /api/account/gravatar — fetches the signed-in user's Gravatar (by the
// email on their account) and stores it as their profile picture. Done
// server-side so the browser doesn't depend on Gravatar's CORS headers.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;

  const email = String(auth.user.email || '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ error: 'Your account has no email address' }, { status: 400 });
  }

  const hash = createHash('md5').update(email).digest('hex');
  let res: Response;
  try {
    res = await fetch(`https://www.gravatar.com/avatar/${hash}?s=${GRAVATAR_SIZE}&d=404`, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return NextResponse.json({ error: 'Could not reach Gravatar' }, { status: 502 });
  }

  if (res.status === 404) {
    return NextResponse.json({ error: 'No Gravatar picture exists for your email address' }, { status: 404 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: `Gravatar returned an error (${res.status})` }, { status: 502 });
  }

  const contentType = res.headers.get('content-type') || 'image/jpeg';
  const ext = contentType.includes('png') ? 'png' : contentType.includes('gif') ? 'gif' : 'jpg';
  const blob = new Blob([await res.arrayBuffer()], { type: contentType });

  const form = new FormData();
  form.append('avatar', blob, `gravatar.${ext}`);

  try {
    const record = await auth.pb.collection(Collections.USERS).update(auth.userId, form);
    logger.info('APP', `Avatar updated from Gravatar for user ${auth.userId}`);
    return NextResponse.json(record);
  } catch (e) {
    logger.error('APP', `Saving Gravatar failed: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json({ error: 'Failed to save the picture' }, { status: 500 });
  }
}
