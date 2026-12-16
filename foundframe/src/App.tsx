import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { useDb } from '@/lib/useDb';
import { onSeedProgress, resetDemo } from '@/lib/store';
import { processPhotos } from '@/lib/matching';
import { BRAND } from '@/brand';

// Route-level code splitting: each screen is its own chunk.
const Landing = lazy(() => import('@/screens/Landing'));
const Studio = lazy(() => import('@/screens/Studio'));
const GuestGallery = lazy(() => import('@/screens/GuestGallery'));
const Join = lazy(() => import('@/screens/Join'));

function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <div className="waiting" role="status">
      {children}
    </div>
  );
}

/** First visit: copy the demo event into this browser. */
function Setup() {
  const [p, setP] = useState({ done: 0, total: 0 });
  useEffect(() => onSeedProgress(setP), []);
  return (
    <Waiting>
      <p className="waiting-title">Setting up the demo event</p>
      {p.total > 0 && (
        <>
          <progress max={p.total} value={p.done} aria-label="Photos copied" />
          <p>{p.done} of {p.total} photos</p>
        </>
      )}
    </Waiting>
  );
}

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { data, error, refetch } = useDb();
  // Small added photos get upscaled, and new real photos and selfies checked for faces, in the background.
  useEffect(() => {
    if (data) void processPhotos();
  }, [data]);
  if (error) {
    return (
      <Waiting>
        <p className="waiting-title">{BRAND} couldn't open its storage.</p>
        <p>{error instanceof Error ? error.message : 'Something went wrong.'} Private browsing modes can block it. Reload to try again, or start the demo over.</p>
        <p>
          <button type="button" className="btn" onClick={() => refetch()}>Try again</button>{' '}
          <button type="button" className="btn btn-quiet" onClick={async () => { await resetDemo(); location.reload(); }}>Start over</button>
        </p>
      </Waiting>
    );
  }
  if (!data) return <Setup />;
  return (
    <Suspense fallback={<Waiting><p>Loading…</p></Waiting>}>
      <ScrollReset />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/studio" element={<Studio />} />
        <Route path="/g/:eventId/:token" element={<GuestGallery />} />
        <Route path="/join/:eventId" element={<Join />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
