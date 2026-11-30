import React, { Suspense } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Icon } from '@/components/atoms/Icon';
import { Loading } from '@/components/ui';
import { useUnreadMessages } from '@/hooks/useMe';
import { AppUpdatePrompt } from '@/components/pwa/AppUpdatePrompt';
import { OfflineBanner } from '@/components/pwa/OfflineBanner';
import { APP_NAME } from '@/brand';

const TABS = [
  { to: '/home', label: 'Home', icon: Icon.home },
  { to: '/discover', label: 'Discover', icon: Icon.explore },
  { to: '/create', label: 'Post', icon: Icon.create },
  { to: '/tickets', label: 'Tickets', icon: Icon.ticket },
  { to: '/profile', label: 'Profile', icon: Icon.profile },
];

// Full-screen flows hide the tab bar on phones; the desktop rail stays.
const hidesTabs = (path: string) => /^\/messages\/[^/]+$/.test(path);

export function AppLayout() {
  const { pathname } = useLocation();
  const unread = useUnreadMessages();
  const hide = hidesTabs(pathname);

  return (
    <div className="app">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <nav className={`tabbar${hide ? ' hide-on-phone' : ''}`} aria-label="Main">
        <NavLink to="/home" className="rail-brand" aria-label={`${APP_NAME} home`}><span className="script">{APP_NAME}</span></NavLink>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} className="tab">
            {t.icon}
            <span>{t.label}</span>
          </NavLink>
        ))}
        {/* On desktop the rail also carries Messages; on phones it lives in the Home header. */}
        <NavLink to="/messages" className="tab rail-only">
          {Icon.messages}
          <span>Messages</span>
          {unread && <span className="badge-dot"><span className="sr-only">, new messages</span></span>}
        </NavLink>
      </nav>
      <main id="main" tabIndex={-1} className={`main${hide ? ' no-tabbar' : ''}`} style={{ outline: 'none' }}>
        <OfflineBanner />
        <AppUpdatePrompt />
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
