import React, { useEffect, useState } from 'react';
import { applyServiceWorkerUpdate, onServiceWorkerUpdate } from '@/lib/serviceWorker';
import { APP_NAME } from '@/brand';

/** Prompts the user to reload when a new service-worker version is waiting. */
export function AppUpdatePrompt() {
  const [ready, setReady] = useState(false);

  useEffect(() => onServiceWorkerUpdate(() => setReady(true)), []);

  if (!ready) return null;

  return (
    <div className="banner banner-primary" role="status">
      <span>A new version of {APP_NAME} is ready.</span>
      <button type="button" className="btn btn-quiet btn-sm" onClick={applyServiceWorkerUpdate}>
        Refresh
      </button>
    </div>
  );
}
