import { NextRequest, NextResponse } from 'next/server';
import { getServerPocketBase } from '@/lib/pocketbase';

export async function POST(request: NextRequest) {
  try {
    const pb = getServerPocketBase();

    // Ensure no users exist yet
    let existing;
    try {
      existing = await pb.collection('users').getList(1, 1);
    } catch (err: unknown) {
      // 403/401: listRule denies access → users already exist
      const status = (err as { status?: number })?.status;
      if (status === 403 || status === 401) {
        return NextResponse.json(
          { error: 'Setup already completed.' },
          { status: 403 }
        );
      }
      throw err;
    }
    if (existing.totalItems > 0) {
      return NextResponse.json(
        { error: 'Setup already completed.' },
        { status: 403 }
      );
    }

    const { email, password, passwordConfirm } = await request.json();

    if (!email || !password || !passwordConfirm) {
      return NextResponse.json(
        { error: 'All fields are required.' },
        { status: 400 }
      );
    }

    if (password !== passwordConfirm) {
      return NextResponse.json(
        { error: 'Passwords do not match.' },
        { status: 400 }
      );
    }

    await pb.collection('users').create({ email, password, passwordConfirm });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Failed to create account.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
