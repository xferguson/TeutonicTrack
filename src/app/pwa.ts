import { signal } from '@preact/signals';

/** True once the service worker has cached the app for offline use. */
export const offlineReady = signal(false);
