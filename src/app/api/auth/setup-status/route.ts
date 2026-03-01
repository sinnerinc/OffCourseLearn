import { NextResponse } from 'next/server';
import { getServerPocketBase } from '@/lib/pocketbase';

export async function GET() {
  try {
    const pb = getServerPocketBase();
    const result = await pb.collection('users').getList(1, 1);
    return NextResponse.json({ needsSetup: result.totalItems === 0 });
  } catch (err: unknown) {
    // 403 / 401 means listRule denied access — users collection exists and
    // is locked down, so setup has already been completed.
    const status = (err as { status?: number })?.status;
    if (status === 403 || status === 401) {
      return NextResponse.json({ needsSetup: false });
    }
    // Any other error (collection missing, PocketBase unreachable): show setup
    return NextResponse.json({ needsSetup: true });
  }
}
