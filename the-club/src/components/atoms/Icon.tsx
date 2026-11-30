import React from 'react';

// Line icons drawn for The Club on a 24px grid. Decorative by default: give the
// button or link around them an accessible name.
const P = ({ children, fill }: { children: React.ReactNode; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
);

export const Icon = {
  home: <P><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z" /></P>,
  explore: <P><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></P>,
  events: <P><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8 14h3" /></P>,
  messages: <P><path d="M20.5 12c0 4.1-3.8 7.5-8.5 7.5-1.3 0-2.5-.2-3.6-.7L4 20l1.1-3.6A7.1 7.1 0 0 1 3.5 12c0-4.1 3.8-7.5 8.5-7.5s8.5 3.4 8.5 7.5Z" /></P>,
  profile: <P><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></P>,
  create: <P><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" /><path d="M12 8v8M8 12h8" /></P>,
  ticket: <P><path d="M3.5 8.5V6.5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v2a2.5 2.5 0 0 0 0 5v2a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-2a2.5 2.5 0 0 0 0-5Z" /><path d="M14.5 5.5v2M14.5 10.75v2.5M14.5 16.5v2" /></P>,
  bookmark: <P><path d="M6.5 4h11a.5.5 0 0 1 .5.5V20l-6-4-6 4V4.5a.5.5 0 0 1 .5-.5Z" /></P>,
  bookmarkFill: <P fill><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16.4l-6.5-4.3-6.5 4.3V4.5a1 1 0 0 1 1-1Z" /></P>,
  image: <P><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m20.5 16-4.5-4.5-8.5 8" /></P>,
  back: <P><path d="M15 5l-7 7 7 7" /></P>,
  close: <P><path d="M6 6l12 12M18 6 6 18" /></P>,
  plus: <P><path d="M12 5v14M5 12h14" /></P>,
  search: <P><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></P>,
  pin: <P><path d="M12 21s-6.5-5.4-6.5-11a6.5 6.5 0 0 1 13 0c0 5.6-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></P>,
  clock: <P><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></P>,
  people: <P><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.2A6.5 6.5 0 0 1 21.5 20" /></P>,
  lock: <P><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></P>,
  check: <P><path d="m5 12.5 4.5 4.5L19 7.5" /></P>,
  heart: <P><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" /></P>,
  heartFill: <P fill><path d="M12 20.6s-8.2-5-8.2-10.9A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 8.2 3.3c0 5.9-8.2 10.9-8.2 10.9Z" /></P>,
  send: <P><path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z" /></P>,
  edit: <P><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></P>,
  palette: <P><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6h2.1a4 4 0 0 0 4-4c0-3.8-3.8-6.9-8.5-6.9Z" /><circle cx="7.5" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="10" cy="7.8" r="1.1" fill="currentColor" stroke="none" /><circle cx="14.8" cy="7.8" r="1.1" fill="currentColor" stroke="none" /></P>,
  hanger: <P><path d="M12 7.5a2 2 0 1 1 2-2c0 1.2-2 1.6-2 3.2v.8L3.5 15a1.3 1.3 0 0 0 .7 2.4h15.6a1.3 1.3 0 0 0 .7-2.4L12 9.5" /></P>,
  star: <P><path d="m12 3.8 2.5 5.1 5.6.8-4 4 1 5.5-5.1-2.7-5.1 2.7 1-5.5-4-4 5.6-.8L12 3.8Z" /></P>,
  megaphone: <P><path d="M4 10v4a1 1 0 0 0 1 1h2l8 4.5V4.5L7 9H5a1 1 0 0 0-1 1Z" /><path d="M18.5 9.5a3.5 3.5 0 0 1 0 5" /></P>,
  logout: <P><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9.5 16.5 5 12l4.5-4.5M5 12h10" /></P>,
  reset: <P><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9" /></P>,
  more: <P><circle cx="5.5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="18.5" cy="12" r="1.2" fill="currentColor" /></P>,
  card: <P><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></P>,
  camera: <P><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z" /><circle cx="12" cy="12.5" r="3.5" /></P>,
  chat: <P><path d="M7.5 17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17Z" /></P>,
  trash: <P><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5M9 7V4.5h6V7" /></P>,
};
