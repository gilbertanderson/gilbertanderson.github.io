import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { DRESS_CODES } from '@/types';
import { useToast } from '@/components/atoms/Toast';
import { Icon } from '@/components/atoms/Icon';
import { Empty, Loading, TopBar } from '@/components/ui';
import { toInputs } from '@/lib/format';

interface DraftTicket { name: string; price: number; membersOnly: boolean }

export default function EventEditor() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const memberships = useQuery({ queryKey: ['my-memberships'], queryFn: () => API.getMyMemberships().then((r) => r.memberships) });
  const hostable = (memberships.data ?? []).filter((m) => m.membership.status === 'active' && m.membership.role !== 'member').map((m) => m.club);

  const start = useMemo(() => {
    const d = new Date(Date.now() + 7 * 86_400_000);
    d.setHours(20, 0, 0, 0);
    return toInputs(d.toISOString());
  }, []);
  const [clubId, setClubId] = useState(params.get('club') ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(start.date);
  const [from, setFrom] = useState('20:00');
  const [to, setTo] = useState('23:00');
  const [venue, setVenue] = useState('');
  const [address, setAddress] = useState('');
  const [dressCode, setDressCode] = useState<string>('Cocktail');
  const [capacity, setCapacity] = useState('40');
  const [membersOnly, setMembersOnly] = useState(false);
  const [tickets, setTickets] = useState<DraftTicket[]>([{ name: 'Member', price: 0, membersOnly: true }, { name: 'General admission', price: 25, membersOnly: false }]);
  const [error, setError] = useState<string | null>(null);

  const club = hostable.find((c) => c.id === clubId) ?? hostable[0];

  const create = useMutation({
    mutationFn: () => {
      const startsAt = new Date(`${date}T${from}`);
      let endsAt = new Date(`${date}T${to}`);
      if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 86_400_000); // runs past midnight
      return API.createEvent({
        clubId: club!.id, title, description, venue, address, dressCode, membersOnly,
        startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
        capacity: capacity.trim() === '' ? null : Number(capacity),
        ticketTypes: membersOnly ? tickets.filter((t) => t.membersOnly).concat(tickets.every((t) => !t.membersOnly) ? [{ ...tickets[0], membersOnly: true }] : []) : tickets,
      });
    },
    onSuccess: (r) => { void qc.invalidateQueries(); showToast('Invitations are out'); navigate(`/events/${r.event.id}`, { replace: true }); },
    onError: (e: Error) => setError(e.message),
  });

  if (memberships.isLoading) return <Loading />;
  if (!club) {
    return <div className="page"><TopBar back /><Empty title="Host events from a club you run" desc="Founders and officers can host. Start a club to send your first invitation." action={<Link to="/clubs/new" className="btn btn-primary">Start a club</Link>} /></div>;
  }
  const setTicket = (i: number, patch: Partial<DraftTicket>) => setTickets(tickets.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  return (
    <div>
      <TopBar back title="Host an event" />
      <form className="page page-narrow" style={{ paddingTop: 20 }} onSubmit={(e) => { e.preventDefault(); setError(null); create.mutate(); }}>
        {hostable.length > 1 && (
          <div className="field">
            <label className="label" htmlFor="ev-club">Hosted by</label>
            <select id="ev-club" className="input" value={club.id} onChange={(e) => setClubId(e.target.value)}>{hostable.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
        )}
        <div className="field"><label className="label" htmlFor="ev-title">Title</label><input id="ev-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></div>
        <div className="field"><label className="label" htmlFor="ev-desc">Description</label><textarea id="ev-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1500} /></div>
        <div className="field"><label className="label" htmlFor="ev-date">Date</label><input id="ev-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="field-row">
          <div className="field"><label className="label" htmlFor="ev-from">Starts</label><input id="ev-from" className="input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="field"><label className="label" htmlFor="ev-to">Ends</label><input id="ev-to" className="input" type="time" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        <div className="field"><label className="label" htmlFor="ev-venue">Venue</label><input id="ev-venue" className="input" value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={80} /></div>
        <div className="field"><label className="label" htmlFor="ev-address">Address <span className="muted">(optional)</span></label><input id="ev-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={120} /></div>
        <div className="field-row">
          <div className="field"><label className="label" htmlFor="ev-dress">Dress code</label><select id="ev-dress" className="input" value={dressCode} onChange={(e) => setDressCode(e.target.value)}>{DRESS_CODES.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div className="field"><label className="label" htmlFor="ev-cap">Capacity</label><input id="ev-cap" className="input" type="number" inputMode="numeric" min={2} max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} aria-describedby="ev-cap-hint" /><p id="ev-cap-hint" className="hint">Leave empty for no limit.</p></div>
        </div>
        <label className="check" style={{ marginTop: 18 }}>
          <input type="checkbox" checked={membersOnly} onChange={(e) => setMembersOnly(e.target.checked)} />
          <span><span className="strong">Members only</span><br /><span className="hint">Only members of {club.name} can get tickets.</span></span>
        </label>

        <h2 className="display display-s" style={{ marginTop: 28 }}>Tickets</h2>
        {tickets.map((t, i) => (
          <div key={i} className="tier-option" style={{ marginTop: 12, cursor: 'default' }}>
            <div className="field-row">
              <div className="field"><label className="label" htmlFor={`tk-name-${i}`}>Ticket name</label><input id={`tk-name-${i}`} className="input" value={t.name} onChange={(e) => setTicket(i, { name: e.target.value })} /></div>
              <div className="field"><label className="label" htmlFor={`tk-price-${i}`}>Price</label><div className="input-prefix"><span aria-hidden="true">$</span><input id={`tk-price-${i}`} className="input" type="number" inputMode="numeric" min={0} value={t.price} onChange={(e) => setTicket(i, { price: Number(e.target.value) })} /></div></div>
            </div>
            <label className="check" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={t.membersOnly || membersOnly} disabled={membersOnly} onChange={(e) => setTicket(i, { membersOnly: e.target.checked })} />
              <span className="small">Members only</span>
            </label>
            {tickets.length > 1 && <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => setTickets(tickets.filter((_, j) => j !== i))}>Remove ticket type</button>}
          </div>
        ))}
        {tickets.length < 4 && <button type="button" className="btn btn-quiet btn-sm" style={{ marginTop: 12 }} onClick={() => setTickets([...tickets, { name: '', price: 0, membersOnly: false }])}>{Icon.plus}Add a ticket type</button>}

        {error && <div className="form-error" role="alert" style={{ marginTop: 20 }}>{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={create.isPending} style={{ marginTop: 28 }}>Send invitations</button>
      </form>
    </div>
  );
}
