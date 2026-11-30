import React, { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { Ticket } from '@/components/club';
import { Empty, Loading } from '@/components/ui';

type Scope = 'upcoming' | 'saved' | 'past';
const LABELS: Record<Scope, string> = { upcoming: 'Upcoming', saved: 'Saved', past: 'Past' };

export default function Tickets() {
  const [scope, setScope] = useState<Scope>('upcoming');
  const q = useQuery({ queryKey: ['tickets', scope], queryFn: () => API.getMyTickets(scope).then((r) => r.events) });
  const events = q.data ?? [];

  return (
    <div className="page">
      <header className="screen-head">
        <div>
          <h1 className="display display-l">Tickets</h1>
          <p className="sub">Show the code at the door. Saved events wait here until you decide.</p>
        </div>
      </header>
      <div className="segmented" role="tablist" aria-label="Tickets" style={{ marginTop: 12 }}>
        {(Object.keys(LABELS) as Scope[]).map((s) => (
          <button key={s} type="button" role="tab" aria-selected={scope === s} aria-controls="tickets-panel" onClick={() => setScope(s)}>{LABELS[s]}</button>
        ))}
      </div>
      <section id="tickets-panel" role="tabpanel" style={{ marginTop: 20 }}>
        {q.isLoading ? <Loading /> : events.length === 0 ? (
          <Empty
            title={scope === 'upcoming' ? 'No tickets yet' : scope === 'saved' ? 'Nothing saved' : 'No past events'}
            desc={scope === 'upcoming' ? 'Get tickets from any event page and they’ll appear here with a door code.' : scope === 'saved' ? 'Tap Save on an event to keep it here while you decide.' : 'Events you went to will collect here.'}
            action={scope !== 'past' ? <Link to="/discover" className="btn btn-primary">Discover events</Link> : undefined}
          />
        ) : (
          events.map((e) => <Ticket key={e.id} event={e} to={scope === 'upcoming' ? `/tickets/${e.id}` : undefined} />)
        )}
      </section>
    </div>
  );
}
