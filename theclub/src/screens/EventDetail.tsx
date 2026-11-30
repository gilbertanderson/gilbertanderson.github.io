import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import type { ClubEvent, TicketType } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { presetById } from '@/theme/themes';
import { ensureContrast } from '@/theme/color';
import { useToast } from '@/components/atoms/Toast';
import { Seal } from '@/components/atoms/Seal';
import { Avatar } from '@/components/atoms/Avatar';
import { Icon } from '@/components/atoms/Icon';
import { Empty, Loading, Sheet, TopBar } from '@/components/ui';
import { money } from '@/components/tickets';
import { clock, firstName, formalDate, formalTime, photoSrc, plural, shortDate } from '@/lib/format';

type Answer = 'going' | 'maybe' | 'declined';

const HOLD_MS = 10 * 60 * 1000;
const mmss = (ms: number) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

function statusText(e: ClubEvent): string | null {
  const r = e.myRsvp;
  if (!r) return null;
  if (r.status === 'going') return `You have ${plural(1 + r.guests, 'ticket')}. Your door code is on the ticket.`;
  if (r.status === 'waitlist') return `The evening is full. You’re No. ${e.myWaitlistPosition} on the waitlist, and you’ll get a ticket automatically if a place opens.`;
  if (r.status === 'maybe') return 'Saved. No ticket is held until you get one.';
  return 'You said you can’t make it.';
}

/** Review and pay, with tickets held for ten minutes, the way BucketSeat holds seats. */
function CheckoutSheet({ event, type, qty, onClose, onPaid }: { event: ClubEvent; type: TicketType; qty: number; onClose: () => void; onPaid: () => void }) {
  const [expires] = useState(() => Date.now() + HOLD_MS);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const { showToast } = useToast();
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (now >= expires) {
      showToast('Your hold ran out, so those tickets went back on sale');
      onClose();
    }
  }, [now, expires, onClose, showToast]);
  const pay = useMutation({
    mutationFn: () => API.rsvp(event.id, 'going', qty - 1, type.id),
    onSuccess: (r) => {
      void qc.invalidateQueries();
      showToast(r.rsvp.status === 'going' ? 'You’re in. Your ticket is ready' : 'The event filled up, so you’re on the waitlist');
      onPaid();
    },
    onError: (e: Error) => setError(e.message),
  });
  const total = type.price * qty;
  return (
    <Sheet title="Checkout" onClose={onClose}>
      <p className="status-line" role="timer" aria-live="off" style={{ marginTop: 0 }}>
        {Icon.clock}<span>We’re holding {plural(qty, 'ticket')} for <b>{mmss(expires - now)}</b>.</span>
      </p>
      <div style={{ marginTop: 16 }}>
        <p className="strong">{event.title}</p>
        <p className="small muted">{event.club.name}, {shortDate(event.startsAt)} at {clock(event.startsAt)}</p>
      </div>
      <div style={{ marginTop: 12 }}>
        <div className="checkout-line"><span>{type.name} × {qty}</span><span>{money(type.price * qty)}</span></div>
        <div className="checkout-line"><span className="muted">Fees</span><span className="muted">$0</span></div>
        <div className="order-total" style={{ borderTop: 0 }}><span className="strong">Total</span><b>{money(total)}</b></div>
      </div>
      <div className="fake-card" style={{ marginTop: 14 }}>{Icon.card}<span>Demo checkout. No card is needed and nothing is charged.</span></div>
      {error && <div className="form-error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
      <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 18 }} disabled={pay.isPending} onClick={() => pay.mutate()}>
        {total === 0 ? 'Confirm' : `Pay ${money(total)}`}
      </button>
    </Sheet>
  );
}

function TicketsPanel({ event, tierPasses, isMember }: { event: ClubEvent; tierPasses: number; isMember: boolean }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const r = event.myRsvp;
  const holds = r?.status === 'going' || r?.status === 'waitlist';
  const allowed = (t: TicketType) => !t.membersOnly || isMember;
  const [typeId, setTypeId] = useState(r?.ticketTypeId ?? event.ticketTypes.find(allowed)?.id ?? '');
  const type = event.ticketTypes.find((t) => t.id === typeId);
  const maxQty = type ? (type.membersOnly ? 1 + tierPasses : 4) : 1;
  const [qty, setQty] = useState(holds ? 1 + (r?.guests ?? 0) : 1);
  const q = Math.min(qty, maxQty);
  const [checkout, setCheckout] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = event.capacity == null ? null : event.capacity - event.taken + (r?.status === 'going' ? 1 + r.guests : 0);
  const full = left != null && left < q && !holds;

  const answer = useMutation({
    mutationFn: ({ status, g, t }: { status: Answer; g: number; t?: string }) => API.rsvp(event.id, status, g, t),
    onSuccess: (res, v) => {
      setError(null);
      void qc.invalidateQueries();
      showToast(v.status === 'maybe' ? 'Saved to Tickets' : v.status === 'declined' ? (holds ? 'Tickets released' : 'Got it') : res.rsvp.status === 'waitlist' ? 'Added to the waitlist' : 'Tickets updated');
      if (v.status === 'going' && res.rsvp.status === 'going' && !holds) navigate(`/tickets/${event.id}`);
    },
    onError: (e: Error) => setError(e.message),
  });

  const total = (type?.price ?? 0) * q;
  const changed = holds && (typeId !== r?.ticketTypeId || q !== 1 + (r?.guests ?? 0));
  const get = () => {
    if (!type) return;
    if (full || total === 0) answer.mutate({ status: 'going', g: q - 1, t: type.id });
    else setCheckout(true);
  };

  return (
    <>
      <div className="ticket-types" role="radiogroup" aria-label="Ticket type">
        {event.ticketTypes.map((t) => (
          <label key={t.id} className="ticket-type">
            <input type="radio" name="ticket-type" checked={typeId === t.id} disabled={!allowed(t)} onChange={() => setTypeId(t.id)} />
            <span>
              <span className="tname">{t.name}</span>
              {t.membersOnly && !isMember && <span className="hint" style={{ display: 'block' }}>For members of {event.club.name}</span>}
            </span>
            <span className="tprice">{money(t.price)}</span>
          </label>
        ))}
      </div>

      <div className="row" style={{ marginTop: 16, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div>
          <div className="strong" id="qty-label">Tickets</div>
          <div className="hint">{type?.membersOnly ? (tierPasses ? `You plus up to ${plural(tierPasses, 'guest')} on your membership` : 'Your membership covers you only') : 'Up to 4 per order'}</div>
        </div>
        <div className="stepper" role="group" aria-labelledby="qty-label">
          <button type="button" aria-label="One fewer ticket" disabled={q <= 1} onClick={() => setQty(q - 1)}>−</button>
          <output aria-live="polite">{q}</output>
          <button type="button" aria-label="One more ticket" disabled={q >= maxQty} onClick={() => setQty(q + 1)}>+</button>
        </div>
      </div>

      <div className="order-total"><span className="strong">Total</span><b>{money(total)}</b></div>

      <div className="stack-8" style={{ marginTop: 14 }}>
        {holds && r?.status === 'going' && <Link to={`/tickets/${event.id}`} className="btn btn-primary btn-block">{Icon.ticket}View your ticket</Link>}
        {(!holds || changed) && (
          <button type="button" className={`btn btn-block ${holds ? 'btn-quiet' : 'btn-primary'}`} disabled={!type || answer.isPending} onClick={get}>
            {holds ? 'Update tickets' : full ? 'Join the waitlist' : total === 0 ? `Reserve ${q === 1 ? 'a free ticket' : `${q} free tickets`}` : `Get tickets, ${money(total)}`}
          </button>
        )}
      </div>
      <div className="save-row">
        {!holds && (
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={r?.status === 'maybe'} onClick={() => answer.mutate({ status: r?.status === 'maybe' ? 'declined' : 'maybe', g: 0 })}>
            {r?.status === 'maybe' ? Icon.bookmarkFill : Icon.bookmark}{r?.status === 'maybe' ? 'Saved' : 'Save for later'}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (!holds || window.confirm('Release your tickets? Your place goes to the next person waiting.')) answer.mutate({ status: 'declined', g: 0 }); }}>
          {holds ? 'Release tickets' : 'Can’t make it'}
        </button>
      </div>
      {left != null && !holds && left <= 5 && left > 0 && <p className="small" style={{ color: 'var(--warning)', marginTop: 8 }}>Only {plural(left, 'place')} left.</p>}
      {error && <div className="form-error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
      {statusText(event) && (
        <p className="status-line" role="status">
          {r?.status === 'going' ? Icon.check : Icon.clock}
          <span>{statusText(event)}</span>
        </p>
      )}
      {checkout && type && <CheckoutSheet event={event} type={type} qty={q} onClose={() => setCheckout(false)} onPaid={() => { setCheckout(false); navigate(`/tickets/${event.id}`); }} />}
    </>
  );
}

export default function EventDetail() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { clubStyle, prefs } = useTheme();
  const q = useQuery({ queryKey: ['event', id], queryFn: () => API.getEvent(id) });
  const membership = useQuery({ queryKey: ['my-memberships'], queryFn: () => API.getMyMemberships().then((r) => r.memberships) });
  const cancel = useMutation({
    mutationFn: () => API.cancelEvent(id),
    onSuccess: () => { void qc.invalidateQueries(); showToast('Event canceled'); },
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <div className="page"><TopBar back /><Empty title="That event could not be found" action={<Link to="/events" className="btn btn-primary">See all events</Link>} /></div>;

  const { event, guests } = q.data;
  const club = event.club;
  const photo = photoSrc(event.coverPhoto);
  const isMember = club.myMembership?.status === 'active';
  const myTier = membership.data?.find((m) => m.club.id === club.id && m.membership.status === 'active');
  const tierPasses = myTier ? club.tiers.find((t) => t.id === myTier.membership.tierId)?.guestPasses ?? 0 : 0;
  const past = new Date(event.endsAt).getTime() < Date.now();
  const paper = presetById(prefs.themeId).highContrast ? '#FFFFFF' : '#F7F2E8';
  // The invitation is printed in the club's color, deepened until it reads on ivory.
  const rule = presetById(prefs.themeId).highContrast ? '#000000' : ensureContrast(club.colors[0], paper, 3);
  const going = event.myRsvp?.status === 'going';

  return (
    <div style={clubStyle(club.colors)}>
      <TopBar back title={event.title} actions={event.canManage && !event.canceled && !past ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { if (window.confirm('Cancel this event? Everyone on the guest list will see it as canceled.')) cancel.mutate(); }}>Cancel event</button>
      ) : undefined} />
      <div className="page page-narrow" style={{ paddingTop: 20 }}>
        {photo && <div className="invite-photo" style={{ borderRadius: 'var(--r-lg)' }}><img src={photo} alt="" /></div>}
        <article className="invite" style={{ ['--rule' as string]: rule, marginTop: photo ? -36 : 0, marginInline: photo ? 10 : 0 }} aria-labelledby="invite-title">
          <p className="script">{club.name}</p>
          <p className="requests">requests the pleasure of {event.membersOnly ? 'its members’' : 'your'} company at</p>
          <h1 id="invite-title">{event.title}</h1>
          <p className="when">{formalDate(event.startsAt)}<br />{formalTime(event.startsAt)}</p>
          <p className="where">
            <span className="strong">{event.venue}</span>
            {event.address && <><br /><span className="muted">{event.address}</span></>}
          </p>
          <p className="dress">Dress: {event.dressCode}</p>
          <div className={`seal-wrap${going ? ' seal-press' : ''}`} key={going ? 'pressed' : 'plain'}>
            <Seal color={club.colors[0]} monogram={club.monogram} size={72} label={`${club.name} seal`} />
          </div>
        </article>

        <section className="reply-card" aria-labelledby="reply-h">
          <h2 id="reply-h" className="display display-m">
            {event.canceled ? 'This evening was canceled' : past ? 'This evening has passed' : 'Tickets'}
          </h2>
          {event.canceled ? (
            <p className="muted" style={{ marginTop: 8 }}>The hosts called it off. Watch the club board for the next one.</p>
          ) : past ? (
            <p className="muted" style={{ marginTop: 8 }}>{plural(event.goingCount, 'member')} attended.</p>
          ) : event.membersOnly && !isMember ? (
            <>
              <p className="muted" style={{ marginTop: 8 }}>
                {Icon.lock && <span style={{ display: 'inline-flex', width: 16, verticalAlign: '-3px', marginRight: 6 }}>{Icon.lock}</span>}
                Tickets are for members of {club.name}, from {money(Math.min(...event.ticketTypes.map((t) => t.price)))}.{club.myMembership?.status === 'pending' ? ' Your application is with the founder.' : ''}
              </p>
              {!club.myMembership && <Link to={`/clubs/${club.id}`} className="btn btn-primary" style={{ marginTop: 14 }}>{club.access === 'application' ? 'Apply to join' : 'Join the club'}</Link>}
            </>
          ) : (
            <TicketsPanel key={event.myRsvp?.status ?? 'none'} event={event} tierPasses={tierPasses} isMember={isMember} />
          )}

          <div className="capacity">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="small strong">
                {event.capacity != null ? `${event.taken} of ${event.capacity} places taken` : `${plural(event.taken, 'guest')} so far`}
              </span>
              {event.waitlistCount > 0 && <span className="small muted">{event.waitlistCount} waiting</span>}
            </div>
            {event.capacity != null && (
              <div className="capacity-bar" role="progressbar" aria-label="Places taken" aria-valuemin={0} aria-valuemax={event.capacity} aria-valuenow={Math.min(event.taken, event.capacity)}>
                <span style={{ width: `${Math.min(100, (event.taken / event.capacity) * 100)}%` }} />
              </div>
            )}
          </div>
        </section>

        {event.description && (
          <section className="section">
            <h2 className="display display-s" style={{ marginBottom: 10 }}>About the evening</h2>
            <div className="prose"><p>{event.description}</p></div>
            <p className="small muted" style={{ marginTop: 12 }}>{clock(event.startsAt)} to {clock(event.endsAt)}</p>
          </section>
        )}

        <section className="section" aria-labelledby="guests-h">
          <h2 id="guests-h" className="display display-s" style={{ marginBottom: 14 }}>Guest list</h2>
          {guests.length === 0 ? <p className="muted">No one yet. Be the first.</p> : (
            <ul className="guest-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {guests.map(({ user, rsvp }) => (
                <li key={user.id}>
                  <Link to={`/people/${user.id}`} className="guest">
                    <Avatar src={user.photoUrl} name={user.name} size={48} />
                    <span>{firstName(user.name)}{rsvp.guests ? ` +${rsvp.guests}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="section">
          <h2 className="sr-only">Hosted by</h2>
          <Link to={`/clubs/${club.id}`} className="club-row" style={{ borderTop: '1px solid var(--line)' }}>
            <Seal color={club.colors[0]} monogram={club.monogram} size={48} />
            <div>
              <div className="small muted">Hosted by</div>
              <div className="club-row-name">{club.name}</div>
            </div>
            <span aria-hidden="true" style={{ display: 'flex', width: 20, transform: 'rotate(180deg)' }}>{Icon.back}</span>
          </Link>
        </section>
      </div>
    </div>
  );
}
