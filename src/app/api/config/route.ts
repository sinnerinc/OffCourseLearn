import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Read PocketBase URL from environment at runtime
  const pocketbaseUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';

  return NextResponse.json({
    pocketbaseUrl,
  });
}
