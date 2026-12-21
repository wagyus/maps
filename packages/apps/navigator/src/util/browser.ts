// Browsers release this whenever the page is hidden.
let wakeLock: WakeLockSentinel | undefined;
let isRequestingWakeLock = false;

/** Keeps the screen on for as long as the page is visible. */
export function keepScreenOn(): void {
  if (!('wakeLock' in navigator)) {
    console.warn('cannot keep screen on: this page is not secure');
    return;
  }
  void requestWakeLock();
  document.addEventListener('visibilitychange', () => void requestWakeLock());
  // some browsers only allow it after an interaction, or refuse it at times,
  // e.g., when the battery is low. touches only count as interactions once they
  // end, so `pointerdown` would be too early.
  document.addEventListener('touchend', () => void requestWakeLock());
  document.addEventListener('click', () => void requestWakeLock());
}

async function requestWakeLock(): Promise<void> {
  if (
    document.visibilityState !== 'visible' ||
    isRequestingWakeLock ||
    (wakeLock && !wakeLock.released)
  ) {
    return;
  }
  isRequestingWakeLock = true;
  try {
    wakeLock = await navigator.wakeLock.request();
  } catch (err) {
    console.warn('could not keep screen on:', err);
  } finally {
    isRequestingWakeLock = false;
  }
}

/**
 * Returns where this page can be opened so that it can keep the screen on, or
 * undefined if it already can, or if there's no such place.
 */
export function toKeepScreenOnUrl(): string | undefined {
  const port = import.meta.env.VITE_HTTPS_PORT;
  return window.isSecureContext || !port
    ? undefined
    : `https://${window.location.hostname}:${port}/`;
}

/**
 * Returns the server's URL for a page at `location`. The `configured` URL can
 * be for localhost, which wouldn't work from other devices.
 */
export function toWsUrl(
  configured: string,
  location: Pick<Location, 'protocol' | 'host' | 'hostname'>,
): string {
  const url = new URL(configured);
  if (url.hostname !== 'localhost') {
    return configured;
  }
  // secure pages can't use insecure sockets. expect a proxy to serve both.
  return location.protocol === 'https:'
    ? `wss://${location.host}${url.pathname}`
    : configured.replace('//localhost:', `//${location.hostname}:`);
}

/**
 * Clears the local pairing credentials and reloads the page,
 * effectively logging the user out and returning them to the pairing
 * form on next load.
 */
export function clearCredentialsAndReload(): void {
  console.log('clearing viewer credentials and reloading');
  localStorage.removeItem('viewerId');
  localStorage.removeItem('telemetryId');
  window.location.reload();
}
