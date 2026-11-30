import React from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

/** Thin banner when the device loses network — API calls will fail until back online. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div className="banner banner-warning" role="status" aria-live="polite">
      You’re offline. Everything you’ve opened still works; new photos may not load.
    </div>
  );
}
