import { NextRequest, NextResponse } from 'next/server';
import { getServerPocketBase } from '@/lib/pocketbase';

// Creates the first user as administrator. PocketBase refuses this once any
// user exists (see pocketbase/pb_hooks/ocl.pb.js).
export async function POST(request: NextRequest) {
  try {
    const { email, password, passwordConfirm } = await request.json();

    if (!email || !password || !passwordConfirm) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }
    if (password !== passwordConfirm) {
      return NextResponse.json({ error: 'Passwords do not match.' }, { status: 400 });
    }

    const pb = getServerPocketBase();
    await pb.send('/api/ocl/setup', {
      method: 'POST',
      body: { email, password, passwordConfirm },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const e = err as { status?: number; response?: { message?: string } };
    const status = e?.status && e.status >= 400 && e.status < 500 ? e.status : 500;
    const msg = e?.response?.message || (err instanceof Error ? err.message : 'Failed to create account.');
    return NextResponse.json({ error: msg }, { status });
  }
}
