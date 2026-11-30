import React from 'react';
import { Link } from 'react-router';
import type { Club, ClubEvent, Membership, User } from '@/types';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { useTheme } from '@/theme/ThemeContext';
import { clock, dateBlock, memberNo, plural, whenLabel } from '@/lib/format';

export function ClubRow({ club }: { club: Club }) {
  const { clubStyle } = useTheme();
  const m = club.myMembership;
  return (
    <Link to={`/clubs/${club.id}`} className="club-row" style={clubStyle(club.colors)}>
      <Seal color={club.colors[0]} monogram={club.monogram} size={56} />
      <div style={{ minWidth: 0 }}>
        <div className="club-row-name">{club.name}</div>
        <div className="small muted" style={{ marginTop: 2 }}>{club.tagline}</div>
        <div className="club-row-meta">
          <span>{Icon.people}{plural(club.memberCount, 'member')}</span>
          <span>{club.category}</span>
          {club.access === 'application' && <span>{Icon.lock}By application</span>}
        </div>
      </div>
      {m && <span className={`pill ${m.status === 'active' ? 'pill-primary' : 'pill-warning'}`}>{m.status === 'active' ? 'Member' : 'Applied'}</span>}
    </Link>
  );
}

export function ClubCard({ club }: { club: Club }) {
  const { clubStyle } = useTheme();
  return (
    <Link to={`/clubs/${club.id}`} className="club-card" style={clubStyle(club.colors)}>
      <div className="ribbon" />
      <div className="club-card-body">
        <Seal color={club.colors[0]} monogram={club.monogram} size={52} />
        <div className="club-card-name">{club.name}</div>
        <p className="small muted" style={{ flex: 1 }}>{club.tagline}</p>
        <div className="row tiny muted">
          <span>{plural(club.memberCount, 'member')}</span>
          {club.access === 'application' && <span className="pill">{Icon.lock}Application</span>}
        </div>
      </div>
    </Link>
  );
}

export function RsvpPill({ event }: { event: ClubEvent }) {
  if (event.canceled) return <span className="pill pill-danger">Canceled</span>;
  const r = event.myRsvp;
  if (!r) return null;
  if (r.status === 'going') return <span className="pill pill-success">{Icon.check}On the list{r.guests ? ` +${r.guests}` : ''}</span>;
  if (r.status === 'waitlist') return <span className="pill pill-warning">Waitlist, No. {event.myWaitlistPosition}</span>;
  if (r.status === 'maybe') return <span className="pill">Maybe</span>;
  return <span className="pill">Declined</span>;
}

/** An event as a ticket stub: date on the tear-off, details on the ticket. */
export function Ticket({ event, showClub = true, to }: { event: ClubEvent; showClub?: boolean; to?: string }) {
  const { clubStyle } = useTheme();
  const d = dateBlock(event.startsAt);
  const full = event.capacity != null && event.taken >= event.capacity;
  return (
    <Link to={to ?? `/events/${event.id}`} className={`ticket${event.canceled ? ' canceled' : ''}`} style={clubStyle(event.club.colors)}>
      <div className="ticket-stub">
        <span className="ticket-month">{d.weekday}</span>
        <span className="ticket-day">{d.day}</span>
        <span className="ticket-month">{d.month}</span>
      </div>
      <div className="ticket-body">
        <span className="ticket-title">{event.title}</span>
        <div className="ticket-meta">
          {showClub && <span><Seal color={event.club.colors[0]} monogram={event.club.monogram} size={16} />{event.club.name}</span>}
          <span>{Icon.clock}{whenLabel(event.startsAt)}, {clock(event.startsAt)}</span>
          <span>{Icon.pin}{event.venue}</span>
        </div>
        <div className="ticket-foot">
          <RsvpPill event={event} />
          {event.membersOnly && <span className="pill">{Icon.lock}Members</span>}
          <span className="pill">{Icon.hanger}{event.dressCode}</span>
          {!event.myRsvp && !event.canceled && full && <span className="pill pill-warning">Waitlist only</span>}
        </div>
      </div>
    </Link>
  );
}

export function MemberCard({ club, membership, user }: { club: Pick<Club, 'name' | 'colors' | 'monogram' | 'tiers'>; membership: Membership; user: Pick<User, 'name'> }) {
  const { clubStyle } = useTheme();
  const tier = club.tiers.find((t) => t.id === membership.tierId);
  const pending = membership.status === 'pending';
  const since = new Date(membership.joinedAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return (
    <div
      className={`member-card${pending ? ' pending' : ''}`}
      style={clubStyle(club.colors)}
      role="group"
      aria-label={`${club.name} member card, ${pending ? 'application pending' : memberNo(membership.number)}`}
    >
      <div className="member-card-top">
        <div>
          <div className="script">{club.name}</div>
          <div className="tier">{pending ? 'Application under review' : `${tier?.name ?? 'Member'}${membership.role !== 'member' ? `, ${membership.role}` : ''}`}</div>
        </div>
        <Seal color={club.colors[0]} monogram={club.monogram} size={50} />
      </div>
      <div className="member-card-bottom">
        <div>
          <div className="holder">{user.name || 'New member'}</div>
          <div className="since">{pending ? 'Applied' : 'Member since'} {since}</div>
        </div>
        <div className="number">{memberNo(membership.number)}</div>
      </div>
    </div>
  );
}
