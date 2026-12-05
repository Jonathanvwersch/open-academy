import type { MiddlewareHandler } from 'hono';

export const securityHeaders: MiddlewareHandler = async (context, next) => {
  await next();
  context.header('X-Content-Type-Options', 'nosniff');
  context.header('X-Frame-Options', 'DENY');
  if (!context.res.headers.has('Referrer-Policy')) {
    context.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  if (
    context.res.headers.get('Content-Type')?.startsWith('text/html') &&
    !context.res.headers.has('Content-Security-Policy')
  ) {
    context.header(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' https://accounts.google.com/gsi/",
        "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/",
        "img-src 'self' data: https:",
        "font-src 'self' data:",
        "connect-src 'self' https://accounts.google.com/gsi/ https://api.github.com",
        'frame-src https://accounts.google.com/gsi/',
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
  }
};
