import React, { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { resetDemo } from '@/lib/store';
import { BRAND } from '@/brand';

export function Wordmark() {
  return (
    <Link to="/" className="wordmark" aria-label={`${BRAND}, home`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3.5 8V3.5H8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
      <span>{BRAND}</span>
    </Link>
  );
}

export function SkipLink() {
  return (
    <a className="skip-link" href="#main" onClick={(e) => {
      e.preventDefault();
      document.getElementById('main')?.focus();
    }}>
      Skip to content
    </a>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <SkipLink />
      <Wordmark />
      <nav aria-label="Main">
        <NavLink to="/studio">Studio</NavLink>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  async function reset() {
    setBusy(true);
    await resetDemo();
    location.hash = '#/';
    location.reload();
  }
  return (
    <footer className="site-footer">
      <p>
        {BRAND} is a demo by <a href="https://gilbertanderson.com/">Gilbert Anderson</a>. It runs in your browser: photos and changes stay on this device.{' '}
        <a href="https://github.com/gilbertanderson/gilbertanderson.github.io/tree/master/foundframe">View the code</a>
      </p>
      <div className="reset" role="group" aria-label="Reset the demo">
        {!asking ? (
          <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>Reset the demo</button>
        ) : (
          <>
            <span>Start over? Photos you added and branding changes will be deleted.</span>
            <button type="button" className="btn btn-danger" onClick={reset} disabled={busy}>{busy ? 'Resetting…' : 'Reset'}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)} disabled={busy}>Keep everything</button>
          </>
        )}
      </div>
    </footer>
  );
}
