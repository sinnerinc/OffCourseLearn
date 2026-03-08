import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Read PocketBase URL from environment at runtime
  const pocketbaseUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';

  // If the URL ends with /pb, it's going through the Next.js proxy rewrite.
  // Return a relative path so the browser resolves it against the current origin,
  // which makes it work correctly regardless of http vs https.
  let clientUrl = pocketbaseUrl;
  try {
    const parsed = new URL(pocketbaseUrl);
    if (parsed.pathname === '/pb') {
      clientUrl = '/pb';
    }
  } catch {
    // Not a valid URL (e.g. already relative), use as-is
  }

  return NextResponse.json({
    pocketbaseUrl: clientUrl,
  });
}
