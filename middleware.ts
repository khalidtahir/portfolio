import { NextResponse, type NextRequest } from 'next/server';

// Every address of the site is lower case. Without this, a case-insensitive file system answers /Sawalif with the
// prebuilt opening; it should be the not-found page.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname !== pathname.toLowerCase()) return NextResponse.rewrite(new URL('/not-a-page', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next|.*\\.).*)'] };
