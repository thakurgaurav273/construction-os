import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_ROUTES = ['/login', '/register', '/demo', '/forgot-password', '/reset-password', '/accept-invitation'];
const AUTH_ROUTES = ['/login', '/register', '/demo'];
/** The public marketing site. Matched exactly or as a parent path, so '/product' never opens '/products'. */
const MARKETING_ROUTES = ['/product', '/pricing', '/security', '/contact', '/privacy', '/terms', '/sitemap.xml', '/robots.txt'];

const isMarketingRoute = (pathname: string) =>
  pathname === '/' || MARKETING_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The access cookie lasts 15 minutes; the session cookie marks a refreshable session in between.
  const token = request.cookies.get('access_token')?.value ?? request.cookies.get('sp_session')?.value;

  const isPublicRoute = isMarketingRoute(pathname) || PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (!token && !isPublicRoute) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (token && isAuthRoute) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|opengraph-image|public).*)'],
};
