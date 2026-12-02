import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { SiteFooter, SiteHeader } from '@/components/Chrome';
import { StudioSheet } from '@/components/ContactSheet';
import { Lightbox, boxStyle } from '@/components/Lightbox';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import StudioGuests from './StudioGuests';
import StudioBranding from './StudioBranding';
import { useDb } from '@/lib/useDb';
import { guestsOf, photosOf } from '@/lib/select';
import { clockTime, longDate, plural } from '@/lib/format';
import { mutate, uid } from '@/lib/store';
import { onMatchStatus, runMatching, type MatchStatus } from '@/lib/matching';
import { idbPut } from '@/lib/idb';
import { req } from '@/lib/img';
import { prepareUpload, UploadError } from '@/lib/upload';
import type { Db, Photo } from '@/lib/types';
import { BRAND } from '@/brand';

const TABS = [
  { id: 'sheet', label: 'Contact sheet' },
  { id: 'guests', label: 'Guests' },
  { id: 'branding', label: 'Branding' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function Studio() {
  const { data: db } = useDb();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'sheet') as TabId;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (db) document.title = `Studio: ${db.events[0].name} | ${BRAND}`;
  }, [db]);
  if (!db) return null;
  const event = db.events[0];
  const photos = photosOf(db, event.id);
  const guests = guestsOf(db, event.id);
  const highlights = photos.filter((p) => p.highlight).length;

  function select(id: TabId, focus = false) {
    setParams(id === 'sheet' ? {} : { tab: id }, { replace: true });
    if (focus) tabRefs.current[id]?.focus();
  }
  function onTabKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      select(TABS[e.key === 'Home' ? 0 : TABS.length - 1].id, true);
    } else if (d) {
      e.preventDefault();
      select(TABS[(i + d + TABS.length) % TABS.length].id, true);
    }
  }

  return (
    <div className="site">
      <SiteHeader />
      <main id="main" tabIndex={-1} className="studio">
        <header className="studio-head">
          <p className="muted">Studio</p>
          <h1>{event.name}</h1>
          <p>
            {longDate(event.date)}, {event.venue}
          </p>
          <p className="studio-stats">
            {plural(photos.length, 'photo')}, {plural(guests.length, 'guest')} opted in, {plural(highlights, 'highlight')} going to everyone.
          </p>
        </header>

        <div className="tabs" role="tablist" aria-label="Studio sections">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="panel">
          {tab === 'sheet' && <SheetPanel db={db} photos={photos} />}
          {tab === 'guests' && <StudioGuests db={db} />}
          {tab === 'branding' && <StudioBranding event={event} sample={photos.find((p) => p.people.length >= 2) ?? photos[0]} />}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

type Filter = 'all' | 'highlights' | 'none';

function SheetPanel({ db, photos }: { db: Db; photos: Photo[] }) {
  const event = db.events[0];
  const { showToast } = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [justMarked, setJustMarked] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const names = useMemo(() => new Map(db.guests.map((g) => [g.id, g.name])), [db.guests]);

  const shown = photos.filter((p) => (filter === 'highlights' ? p.highlight : filter === 'none' ? p.people.length === 0 : true));

  async function toggleHighlight(p: Photo) {
    const on = !p.highlight;
    await mutate((d) => {
      const x = d.photos.find((y) => y.id === p.id);
      if (x) x.highlight = on;
    });
    setJustMarked(on ? p.id : null);
    showToast(on ? `Frame ${p.n} will go to every guest` : `Frame ${p.n} is no longer a highlight`);
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files];
    const problems: string[] = [];
    const added: Photo[] = [];
    let n = photos.reduce((m, p) => Math.max(m, p.n), 0);
    for (let i = 0; i < list.length; i++) {
      setStatus(`Adding ${i + 1} of ${list.length}…`);
      try {
        const { blob, w, h } = await prepareUpload(list[i]);
        const key = `events/${event.id}/photos/original/${uid()}.jpg`;
        await idbPut('blobs', key, blob);
        added.push({ id: uid(), eventId: event.id, key, n: ++n, w, h, takenAt: new Date().toISOString(), people: [], highlight: false, source: 'upload', checkFaces: true });
      } catch (e) {
        problems.push(e instanceof UploadError ? e.message : `${list[i].name} couldn't be added.`);
      }
    }
    if (added.length) await mutate((d) => void d.photos.push(...added));
    setErrors(problems);
    setStatus(added.length ? `Added ${plural(added.length, 'photo')}. Checking ${added.length === 1 ? 'it' : 'them'} for guests' faces now.` : '');
    if (added.length) void runMatching();
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <>
      <div className="toolbar">
        <fieldset className="segmented">
          <legend className="visually-hidden">Show</legend>
          {(
            [
              ['all', `All frames (${photos.length})`],
              ['highlights', `Highlights (${photos.filter((p) => p.highlight).length})`],
              ['none', `No one found (${photos.filter((p) => !p.people.length).length})`],
            ] as [Filter, string][]
          ).map(([id, label]) => (
            <label key={id}>
              <input type="radio" name="sheet-filter" value={id} checked={filter === id} onChange={() => setFilter(id)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          {Icon.plus} Add photos
        </button>
      </div>
      <MatchBar />
      <p className="hint">Circle a frame to make it a highlight: it goes to every guest's gallery, including guests who weren't found in any photo.</p>
      <div aria-live="polite" className="status">
        {status && <p>{status}</p>}
        {errors.length > 0 && (
          <ul className="errors">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>
      {shown.length ? (
        <StudioSheet photos={shown} names={names} justMarked={justMarked} onOpen={setOpen} onToggleHighlight={toggleHighlight} />
      ) : (
        <p className="empty">{filter === 'highlights' ? 'No highlights yet. Circle a frame to add one.' : 'Every frame has someone in it.'}</p>
      )}
      {open != null && shown[open] && (
        <Lightbox
          photos={shown}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          label={(p) => `Frame ${p.n}`}
          request={(p) => req(p.key, { resize: { width: 1600 } })}
          layer={(p) => (
            <>
              {p.people.map((x) => (
                <span key={x.guestId} className="face-box" style={boxStyle(p, x.face, 0.12)}>
                  <span>
                    {names.get(x.guestId)}
                    {x.source === 'match' && x.score != null ? `, ${Math.round(x.score * 100)}% match` : ''}
                  </span>
                </span>
              ))}
              {(p.faces ?? [])
                .filter((f) => !p.people.some((x) => x.face.join() === f.box.join()))
                .map((f) => (
                  <span key={f.box.join()} className="face-box is-unknown" style={boxStyle(p, f.box, 0.12)}>
                    <span>Face, no match</span>
                  </span>
                ))}
            </>
          )}
          caption={(p) => (
            <p>
              Frame {p.n}
              {p.source === 'seed' ? `, ${clockTime(p.takenAt)}` : ', added by you'}.{' '}
              {p.people.length ? `In it: ${p.people.map((x) => names.get(x.guestId)).join(', ')}.` : p.checkFaces && !p.faces ? 'Not checked for faces yet.' : 'No guests found in it.'}
              {p.people.some((x) => x.source === 'match') ? ' Found by face matching.' : p.people.length ? ' Tagged by hand in the demo data.' : ''}
            </p>
          )}
          actions={(p) => (
            <button type="button" className="btn" aria-pressed={p.highlight} onClick={() => toggleHighlight(p)}>
              {Icon.circle} Highlight for everyone
            </button>
          )}
        />
      )}
    </>
  );
}

/** What face matching is doing, and a way to run it again from scratch. */
function MatchBar() {
  const [s, setS] = useState<MatchStatus>({ running: false, done: 0, total: 0 });
  useEffect(() => onMatchStatus(setS), []);
  return (
    <div className="match-bar" role="status">
      {s.running ? (
        <>
          <progress max={s.total} value={s.done} aria-label="Photos checked" />
          <span>Finding guests' faces: {s.done} of {s.total} checked…</span>
        </>
      ) : s.error ? (
        <span className="errors">Face matching stopped: {s.error}</span>
      ) : (
        <span className="muted">Real photos are checked against each guest's opt-in selfie, in your browser.</span>
      )}
      <button type="button" className="btn btn-quiet" disabled={s.running} onClick={() => void runMatching({ redo: true })}>
        Check all photos again
      </button>
    </div>
  );
}
