import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import createIntlMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing'
import { readMaintenancePathsFromKV } from './utils/cloudflareKV' // Import the KV reader
import { logger } from '@/utils/logger'; // Assuming you have a logger utility

// Define paths that don't require authentication
const publicPaths = [
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/verification-pending',
  '/api/auth',
  '/api/logout/force',
  '/api/logout',
  '/api/register',
  '/api/email/verify',
  '/api/email/resend-verification',
  '/api/email/password-reset',
  '/api/email/validate-token',
  '/api/contact',
  '/api/user/reset-password',
  '/api/webhooks/stripe',
  '/maintenance'
]

// Path patterns that match public paths (prefix matching)
const publicPathPatterns = [
  /^\/api\/auth\//,
  /^\/reset-password\//,
  /^\/verify-email\//,
  /^\/api\/stations\/video-stream\/[^/]+\?file=.+/
]

// Paths that should never be in maintenance mode
const maintenanceExemptPaths = [
  '/dashboard/administration',
  '/contact',
  '/maintenance',
  '/api/maintenance'
]

// In-memory cache for maintenance pages
let cachedMaintenancePages: string[] = [];
let lastKvReadTimestamp: number = 0;
const KV_CACHE_DURATION = 20 * 1000;

async function refreshKvCacheIfNeeded() {
  const now = Date.now();
  if (now - lastKvReadTimestamp > KV_CACHE_DURATION) {
    try {
      const pages = await readMaintenancePathsFromKV();
      cachedMaintenancePages = pages;
      lastKvReadTimestamp = now;
    } catch (error) {
      logger.error(`[Middleware] Unexpected error refreshing KV cache: ${error}`);
    }
  }
}

const intlMiddleware = createIntlMiddleware({
  ...routing,
  localePrefix: 'always'
});

function normalizePathForChecks(path: string): string {
  for (const locale of routing.locales) {
    if (path.startsWith(`/${locale}/`)) {
      return path.substring(locale.length + 1);
    }
    if (path === `/${locale}`) {
      return '/';
    }
  }
  return path;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const fullPathWithQuery = pathname + search;
  logger.info(`[Middleware] Incoming request: ${request.method} ${fullPathWithQuery}`);

  if (pathname === '/') {
    logger.info('[Middleware] Handling root path with intlMiddleware.');
    return intlMiddleware(request);
  }
  
  if (pathname.startsWith('/api/')) {
    logger.info(`[Middleware] Processing API path: ${fullPathWithQuery}`);
    const normalizedPath = pathname; 
    
    const isPublicViaExactMatch = publicPaths.includes(normalizedPath);
    const isPublicViaPatterns = publicPathPatterns.some(pattern => pattern.test(fullPathWithQuery)); // Test against full path with query for ?file=
    const isPublicPath = isPublicViaExactMatch || isPublicViaPatterns;

    logger.info(`[Middleware] API Path: ${fullPathWithQuery}, isPublicViaExactMatch: ${isPublicViaExactMatch}, isPublicViaPatterns: ${isPublicViaPatterns}, Overall isPublicPath: ${isPublicPath}`);
    
    if (isPublicPath) {
      logger.info(`[Middleware] API Path ${fullPathWithQuery} is public. Passing through.`);
      return NextResponse.next();
    }
    
    logger.info(`[Middleware] API Path ${fullPathWithQuery} is protected. Checking headers.`);
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      logger.warn(`[Middleware] Unauthorized for ${fullPathWithQuery}: Missing or invalid Bearer token. Auth header: ${authHeader}`);
      return NextResponse.json(
        { error: 'Unauthorized - Missing token' },
        { status: 401 }
      )
    }
    
    const deviceId = request.headers.get('x-device-id');
    if (!deviceId) {
      logger.warn(`[Middleware] Unauthorized for ${fullPathWithQuery}: Missing device ID.`);
      return NextResponse.json(
        { error: 'Unauthorized - Missing device ID' },
        { status: 401 }
      )
    }
    
    logger.info(`[Middleware] API Path ${fullPathWithQuery} has required headers. Passing to API route.`);
    return NextResponse.next();
  }

  if (pathname.includes('/recordings')) {
    logger.info(`[Middleware] Path ${pathname} includes /recordings. Passing through.`);
    return NextResponse.next();
  }
  
  if (pathname.includes('/dashboard')) {
    logger.info(`[Middleware] Processing dashboard path: ${pathname}`);
    const normalizedPath = pathname; 
    
    const isMaintenanceExempt = maintenanceExemptPaths.some(path => 
      normalizedPath === path || normalizedPath.startsWith(path)
    )
    
    if (!isMaintenanceExempt && normalizedPath !== '/maintenance') {
      try {
        await refreshKvCacheIfNeeded();
        if (cachedMaintenancePages.includes(normalizedPath)) {
          logger.info(`[Middleware] Redirecting ${normalizedPath} to maintenance page.`);
          return NextResponse.redirect(new URL('/maintenance', request.url))
        }
      } catch (error) {
        logger.error(`[Middleware] Error checking maintenance status: ${error}`);
      }
    }
    logger.info(`[Middleware] Dashboard path ${pathname} checks complete. Passing through.`);
    return NextResponse.next();
  }
  
  logger.info(`[Middleware] Applying intlMiddleware for path: ${pathname}`);
  const response = intlMiddleware(request);
  
  if (!response) {
    logger.info('[Middleware] intlMiddleware returned no response. Passing through.');
    return NextResponse.next();
  }
  
  const normalizedPathForFinalChecks = normalizePathForChecks(pathname);
  logger.info(`[Middleware] Post-intl checks for normalized path: ${normalizedPathForFinalChecks}`);
  
  const isMaintenanceExemptFinal = maintenanceExemptPaths.some(path => 
    normalizedPathForFinalChecks === path || normalizedPathForFinalChecks.startsWith(path)
  )
  
  if (!isMaintenanceExemptFinal && normalizedPathForFinalChecks !== '/maintenance') {
    try {
      await refreshKvCacheIfNeeded();
      if (cachedMaintenancePages.includes(normalizedPathForFinalChecks)) {
        logger.info(`[Middleware] Redirecting ${normalizedPathForFinalChecks} to maintenance page (post-intl).`);
        return NextResponse.redirect(new URL('/maintenance', request.url))
      }
    } catch (error) {
      logger.error(`[Middleware] Error checking maintenance status (post-intl): ${error}`);
    }
  }

  const isPublicPathFinal = publicPaths.includes(normalizedPathForFinalChecks) || 
    publicPathPatterns.some(pattern => pattern.test(fullPathWithQuery)); // Use fullPathWithQuery for pattern test here as well

  logger.info(`[Middleware] Post-intl, Path: ${fullPathWithQuery}, isPublicPathFinal: ${isPublicPathFinal}`);

  if (isPublicPathFinal) {
    logger.info(`[Middleware] Path ${fullPathWithQuery} is public (post-intl). Returning response.`);
    return response;
  }

  logger.info(`[Middleware] Path ${fullPathWithQuery} is protected (post-intl). Returning response for ProtectedRoute to handle.`);
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|logo.png|.*\.png|.*\.jpg|.*\.jpeg|.*\.svg|.*\.webp|.*\.gif).*)',
  ],
};