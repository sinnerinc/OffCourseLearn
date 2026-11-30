import { NextResponse } from 'next/server';
import { getServerPocketBase } from '@/lib/pocketbase';

// Whether the first administrator still has to be created. Backed by the
// custom PocketBase route in pocketbase/pb_hooks/ocl.pb.js, since the users
// collection itself is not publicly listable.
export async function GET() {
  try {
    const pb = getServerPocketBase();
    const result = await pb.send<{ needsSetup: boolean }>('/api/ocl/setup-status', { method: 'GET' });
    return NextResponse.json({ needsSetup: !!result.needsSetup });
  } catch {
    // PocketBase unreachable or hooks missing: don't send people to /setup,
    // the login page will surface the failure instead.
    return NextResponse.json({ needsSetup: false });
  }
}
