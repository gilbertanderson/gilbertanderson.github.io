import React from 'react';

// Line icons on a 24px grid. Decorative: the button or link around each one
// carries the accessible name.
const P = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

export const Icon = {
  close: <P><path d="M6 6l12 12M18 6 6 18" /></P>,
  prev: <P><path d="M15 5l-7 7 7 7" /></P>,
  next: <P><path d="M9 5l7 7-7 7" /></P>,
  download: <P><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" /></P>,
  share: <P><path d="M12 15V4M8 7.5 12 3.5l4 4" /><path d="M7 11H6a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 18 11h-1" /></P>,
  find: <P><path d="M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5" /><circle cx="12" cy="12" r="3" /></P>,
  plus: <P><path d="M12 5v14M5 12h14" /></P>,
  link: <P><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></P>,
  open: <P><path d="M13.5 4.5H19.5V10.5M19.5 4.5 11 13M10 5.5H6a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 6 19.5h11a1.5 1.5 0 0 0 1.5-1.5v-4" /></P>,
  circle: <P><path d="M5.2 9.2C6.6 5.6 11.4 3.9 15.4 5c4 1.2 5.6 5 4 8.6-1.6 3.7-6.6 5.7-10.6 4.4C4.6 16.7 3.4 12.8 5 9.6c.9-1.8 2.6-3 4.6-3.6" /></P>,
  reset: <P><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9" /></P>,
};
