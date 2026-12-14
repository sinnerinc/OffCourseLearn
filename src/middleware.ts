import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = [
  '/login',
  '/setup',
  '/auth/callback',
  '/api/auth',
  '/api/config',
  '/pb',
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
}

function getAuthToken(request: NextRequest): string | null {
  const cookie = request.cookies.get('pb_auth');
  if (!cookie?.value) return null;
  try {
    const data = JSON.parse(decodeURIComponent(cookie.value));
    return data.token || null;
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = getAuthToken(request);

  // Authenticated users visiting login/setup → redirect home
  if ((pathname === '/login' || pathname === '/setup') && token) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Public paths → allow through
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Not authenticated → redirect to login
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|app-icon.png).*)',
  ],
};
