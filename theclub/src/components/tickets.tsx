import React, { useMemo } from 'react';
import { Link } from 'react-router';
import qrcode from 'qrcode-generator';
import type { ClubEvent, TicketType } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { RsvpPill } from '@/components/club';
import { clock, dateBlock, photoSrc, whenLabel } from '@/lib/format';

export const money = (n: number) => (n === 0 ? 'Free' : `$${n.toLocaleString('en-US')}`);

/** The price line on an event card: "Free", "$35", "From $95", "$35, members free". */
export function priceLabel(types: TicketType[], isMember: boolean): string {
  const fmt = (list: TicketType[]) => {
    const min = Math.min(...list.map((t) => t.price));
    if (min === 0) return 'Free';
    return list.length > 1 && list.some((t) => t.price !== min) ? `From $${min}` : `$${min}`;
  };
  const open = types.filter((t) => !t.membersOnly);
  const member = types.filter((t) => t.membersOnly);
  if (!open.length) {
    const m = fmt(member);
    return m === 'Free' ? 'Free for members' : `${m} for members`;
  }
  const openText = fmt(open);
  if (member.length && Math.min(...member.map((t) => t.price)) < Math.min(...open.map((t) => t.price))) {
    const m = fmt(member);
    return isMember ? `${m === 'Free' ? 'Free' : m} with your membership` : `${openText}, members ${m === 'Free' ? 'free' : m}`;
  }
  return openText;
}

/** Eventbrite-style card: cover, date, title, host, price. */
export function EventCard({ event }: { event: ClubEvent }) {
  const { clubStyle } = useTheme();
  const photo = photoSrc(event.coverPhoto);
  const d = dateBlock(event.startsAt);
  const isMember = event.club.myMembership?.status === 'active';
  return (
    <Link to={`/events/${event.id}`} className="event-card" style={clubStyle(event.club.colors)}>
      <div className={`event-card-cover${photo ? '' : ' plain'}`}>
        {photo ? <img src={photo} alt="" loading="lazy" /> : <Seal color={event.club.colors[0]} monogram={event.club.monogram} size={64} />}
        <span className="event-card-date" aria-hidden="true"><b>{d.day}</b>{d.month}</span>
      </div>
      <div className="event-card-body">
        <span className="event-card-when">{whenLabel(event.startsAt)}, {clock(event.startsAt)}</span>
        <span className="event-card-title">{event.title}</span>
        <span className="event-card-meta">{event.club.name}</span>
        <span className="event-card-meta">{event.venue}</span>
        <div className="row" style={{ marginTop: 'auto', paddingTop: 8, flexWrap: 'wrap', gap: 6 }}>
          <span className="event-card-price">{priceLabel(event.ticketTypes, isMember)}</span>
          {event.membersOnly && <span className="pill">{Icon.lock}Members</span>}
          <RsvpPill event={event} />
        </div>
      </div>
    </Link>
  );
}

/** A real, scannable QR code for the ticket's door code. */
export function QrCode({ value, size = 184, label }: { value: string; size?: number; label: string }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return { path: d, n: count + 4 };
  }, [value]);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#FFFFFF" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
