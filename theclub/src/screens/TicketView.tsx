import React from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { useTheme } from '@/theme/ThemeContext';
import { presetById } from '@/theme/themes';
import { ensureContrast } from '@/theme/color';
import { useMe } from '@/hooks/useMe';
import { Seal } from '@/components/atoms/Seal';
import { Empty, Loading, TopBar } from '@/components/ui';
import { QrCode, money } from '@/components/tickets';
import { clock, plural, shortDate } from '@/lib/format';

/** The ticket you show at the door, BucketSeat-style: clear, exact, a demo. */
export default function TicketView() {
  const { eventId = '' } = useParams();
  const { clubStyle, prefs } = useTheme();
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ['event', eventId], queryFn: () => API.getEvent(eventId) });

  if (q.isLoading) return <Loading />;
  const event = q.data?.event;
  const r = event?.myRsvp;
  if (!event || !r || (r.status !== 'going' && r.status !== 'waitlist')) {
    return <div className="page"><TopBar back /><Empty title="You don’t have a ticket for this event" action={<Link to={`/events/${eventId}`} className="btn btn-primary">Open the event</Link>} /></div>;
  }
  const club = event.club;
  const type = event.ticketTypes.find((t) => t.id === r.ticketTypeId);
  const hc = presetById(prefs.themeId).highContrast;
  const ink = hc ? '#000000' : ensureContrast(club.colors[0], '#F7F2E8', 3);
  const waiting = r.status === 'waitlist';

  return (
    <div style={clubStyle(club.colors)}>
      <TopBar back title="Your ticket" />
      <div className="page page-narrow" style={{ paddingTop: 24 }}>
        <article className={`pass${waiting ? ' waitlisted' : ''}`} style={{ ['--pass-ink' as string]: ink }} aria-labelledby="pass-title">
          <div className="pass-ribbon" />
          <div className="pass-top">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <p className="script">{club.name}</p>
              <Seal color={club.colors[0]} monogram={club.monogram} size={46} />
            </div>
            <h1 id="pass-title">{event.title}</h1>
            <dl className="pass-grid">
              <div><dt>Date</dt><dd>{shortDate(event.startsAt)}</dd></div>
              <div><dt>Doors</dt><dd>{clock(event.startsAt)}</dd></div>
              <div><dt>Venue</dt><dd>{event.venue}</dd></div>
              <div><dt>Dress</dt><dd>{event.dressCode}</dd></div>
              <div><dt>Ticket</dt><dd>{type?.name ?? 'General'} × {1 + r.guests}</dd></div>
              <div><dt>Paid</dt><dd>{money(r.total ?? 0)}</dd></div>
              <div style={{ gridColumn: '1 / -1' }}><dt>Name on the list</dt><dd>{me?.name}{r.guests ? ` and ${plural(r.guests, 'guest')}` : ''}</dd></div>
            </dl>
          </div>
          <div className="pass-tear" aria-hidden="true" />
          <div className="pass-stub">
            {waiting ? (
              <>
                <p className="strong">Waitlist No. {event.myWaitlistPosition}</p>
                <p className="small" style={{ textAlign: 'center' }}>Your door code appears here when a place opens. You’ll move up automatically.</p>
              </>
            ) : (
              <>
                <QrCode value={r.code ?? ''} label={`Door code ${r.code}`} />
                <p className="pass-code">{r.code}</p>
                <p className="tiny" style={{ color: 'var(--paper-muted)', textAlign: 'center' }}>Demo ticket, not valid for entry. No payment was taken.</p>
              </>
            )}
          </div>
        </article>
        <div className="btn-row" style={{ justifyContent: 'center', marginTop: 24 }}>
          <Link to={`/events/${event.id}`} className="btn btn-quiet">Event details</Link>
        </div>
      </div>
    </div>
  );
}
