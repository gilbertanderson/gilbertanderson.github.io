import React, { useDeferredValue, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { CATEGORIES } from '@/types';
import { Icon } from '@/components/atoms/Icon';
import { ClubRow } from '@/components/club';
import { EventCard } from '@/components/tickets';
import { PostGrid } from '@/components/social';
import { Empty, Loading } from '@/components/ui';
import { plural } from '@/lib/format';

type Tab = 'events' | 'clubs' | 'photos';
type When = 'tonight' | 'weekend' | 'week' | undefined;
const WHEN: Array<[When, string]> = [[undefined, 'Any time'], ['tonight', 'Tonight'], ['weekend', 'This weekend'], ['week', 'Next 7 days']];

export default function Discover() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'events';
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<string | undefined>();
  const [when, setWhen] = useState<When>();
  const [free, setFree] = useState(false);
  const query = useDeferredValue(q);

  const events = useQuery({
    queryKey: ['discover-events', query, category, when, free],
    queryFn: () => API.listEvents({ q: query, category, when, free }).then((r) => r.events.filter((e) => !e.canceled)),
    enabled: tab === 'events',
    placeholderData: (prev) => prev,
  });
  const clubs = useQuery({
    queryKey: ['clubs', query, category],
    queryFn: () => API.listClubs({ q: query, category }).then((r) => r.clubs),
    enabled: tab === 'clubs',
    placeholderData: (prev) => prev,
  });
  const photos = useQuery({ queryKey: ['discover-photos'], queryFn: () => API.getDiscoverPhotos().then((r) => r.posts), enabled: tab === 'photos' });

  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  return (
    <div className="page">
      <header className="screen-head">
        <div>
          <h1 className="display display-l">Discover</h1>
          <p className="sub">Evenings to dress up for, clubs to join, and the photos from last time.</p>
        </div>
      </header>

      <div className="segmented" role="tablist" aria-label="What to discover" style={{ marginTop: 12 }}>
        {(['events', 'clubs', 'photos'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} aria-controls="discover-panel" onClick={() => setTab(t)}>
            {t === 'events' ? 'Events' : t === 'clubs' ? 'Clubs' : 'Photos'}
          </button>
        ))}
      </div>

      {tab !== 'photos' && (
        <>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="discover-search" className="sr-only">{tab === 'events' ? 'Search events' : 'Search clubs'}</label>
            <div className="input-prefix">
              <span aria-hidden="true" style={{ display: 'flex', width: 18 }}>{Icon.search}</span>
              <input id="discover-search" className="input" type="search" placeholder={tab === 'events' ? 'Search events, venues, clubs' : 'Search clubs by name or interest'} value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 42 }} />
            </div>
          </div>
          {tab === 'events' && (
            <div className="chips scroll" role="group" aria-label="When" style={{ marginTop: 12 }}>
              {WHEN.map(([w, label]) => (
                <button key={label} type="button" className="chip" aria-pressed={when === w} onClick={() => setWhen(w)}>{label}</button>
              ))}
              <button type="button" className="chip" aria-pressed={free} onClick={() => setFree(!free)}>Free</button>
            </div>
          )}
          <div className="chips scroll" role="group" aria-label="Category" style={{ marginTop: 10 }}>
            <button type="button" className="chip" aria-pressed={!category} onClick={() => setCategory(undefined)}>All</button>
            {CATEGORIES.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(category === c ? undefined : c)}>{c}</button>
            ))}
          </div>
        </>
      )}

      <section id="discover-panel" role="tabpanel" style={{ marginTop: 20 }} aria-live="polite">
        {tab === 'events' && (events.isLoading ? <Loading /> : (events.data?.length ?? 0) === 0 ? (
          <Empty title="Nothing matches those filters" desc="Try another date or category." action={<button type="button" className="btn btn-quiet" onClick={() => { setWhen(undefined); setCategory(undefined); setFree(false); setQ(''); }}>Clear filters</button>} />
        ) : (
          <>
            <p className="small muted" style={{ marginBottom: 12 }}>{plural(events.data!.length, 'event')}</p>
            <div className="event-grid">{events.data!.map((e) => <EventCard key={e.id} event={e} />)}</div>
          </>
        ))}

        {tab === 'clubs' && (clubs.isLoading ? <Loading /> : (clubs.data?.length ?? 0) === 0 ? (
          <Empty title="No clubs match that yet" desc="Try another word or category, or start the club yourself." action={<Link to="/clubs/new" className="btn btn-primary">Start a club</Link>} />
        ) : (
          <>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <p className="small muted">{plural(clubs.data!.length, 'club')}</p>
              <Link to="/clubs/new" className="btn btn-quiet btn-sm">{Icon.plus}Start a club</Link>
            </div>
            {clubs.data!.map((c) => <ClubRow key={c.id} club={c} />)}
          </>
        ))}

        {tab === 'photos' && (photos.isLoading ? <Loading /> : (photos.data?.length ?? 0) === 0 ? (
          <Empty title="No photos yet" desc="Share the first one from an event." action={<Link to="/create" className="btn btn-primary">New post</Link>} />
        ) : <PostGrid posts={photos.data!} />)}
      </section>
    </div>
  );
}
