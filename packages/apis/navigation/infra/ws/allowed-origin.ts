import { isIP } from 'node:net';

/**
 * Whether a page served from `origin` may connect to the server at `host` (a
 * request's `Host` header).
 *
 * With `allowLan`, pages opened by IP address are also allowed, as long as the
 * page and server are on the same address. The server's port can differ from the
 * page's only if the page uses the same port as `allowedOrigin`. Host names aren't, because any
 * website could make its own name point at this server.
 */
export function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
  opts: { allowedOrigin: string; allowLan: boolean },
): boolean {
  if (origin === opts.allowedOrigin) {
    return true;
  }
  if (!opts.allowLan || !origin || !host) {
    return false;
  }
  const page = URL.parse(origin);
  const server = URL.parse(`http://${host}`);
  return (
    page != null &&
    server != null &&
    (page.port === new URL(opts.allowedOrigin).port ||
      // e.g., when they're both behind the same proxy.
      page.port === server.port) &&
    page.hostname === server.hostname &&
    isIP(page.hostname.replace(/^\[|\]$/g, '')) !== 0
  );
}
