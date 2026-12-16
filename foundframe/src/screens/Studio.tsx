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
import { onMatchStatus, processPhotos, runMatching, type MatchStatus } from '@/lib/matching';
import { CPU_WORK_EDGE, needsUpscale, onUpscaleStatus, UPSCALE_BELOW, type UpscaleStatus } from '@/lib/upscale';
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
  const [showOriginal, setShowOriginal] = useState(false);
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
        added.push({
          id: uid(), eventId: event.id, key, n: ++n, w, h, takenAt: new Date().toISOString(), people: [], highlight: false, source: 'upload', checkFaces: true,
          ...(needsUpscale(w, h) ? { upscale: { state: 'queued' as const, from: [w, h] as [number, number] } } : {}),
        });
      } catch (e) {
        problems.push(e instanceof UploadError ? e.message : `${list[i].name} couldn't be added.`);
      }
    }
    if (added.length) await mutate((d) => void d.photos.push(...added));
    setErrors(problems);
    const small = added.filter((p) => p.upscale).length;
    const which = small === added.length ? (small === 1 ? 'it' : 'them') : `the ${small === 1 ? 'one' : small} under ${UPSCALE_LABEL}`;
    setStatus(
      added.length
        ? `Added ${plural(added.length, 'photo')}. ${small ? `Upscaling ${which} with diffusion first, then checking` : 'Checking'} for guests' faces now.`
        : '',
    );
    if (added.length) void processPhotos();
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
      <UpscaleBar />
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
          request={(p) => req(showOriginal && p.upscale?.originalKey ? p.upscale.originalKey : p.key, { resize: { width: 1600 } })}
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
              {upscaleCaption(p, showOriginal)}
            </p>
          )}
          actions={(p) => (
            <>
              <button type="button" className="btn" aria-pressed={p.highlight} onClick={() => toggleHighlight(p)}>
                {Icon.circle} Highlight for everyone
              </button>
              {p.upscale?.state === 'done' && p.upscale.originalKey && (
                <button type="button" className="btn btn-quiet" aria-pressed={showOriginal} onClick={() => setShowOriginal((v) => !v)}>
                  Show the photo as added
                </button>
              )}
            </>
          )}
        />
      )}
    </>
  );
}

const UPSCALE_LABEL = `${UPSCALE_BELOW.toLocaleString('en-US')} px`;
const CPU_LABEL = `${Math.floor((CPU_WORK_EDGE * 4) / 1.25)} px`;

function upscaleCaption(p: Photo, showingOriginal: boolean): string {
  const u = p.upscale;
  if (!u) return '';
  const added = `${u.from[0]} × ${u.from[1]}`;
  if (u.state === 'done') {
    const where = u.backend === 'webgpu' ? 'on your GPU' : 'on your CPU';
    const secs = u.ms != null ? ` in ${Math.max(1, Math.round(u.ms / 1000))} s` : '';
    return showingOriginal
      ? ` Showing the photo as added, ${added}.`
      : ` Upscaled with diffusion from ${added} to ${p.w} × ${p.h}, ${where}${secs}.`;
  }
  if (u.state === 'failed') return ` Kept at ${added}: upscaling didn't finish (${u.error ?? 'unknown error'}).`;
  if (u.state === 'skipped')
    return u.skipped === 'no-webgpu'
      ? ` Kept at ${added}: without WebGPU this browser upscales only photos under ${CPU_LABEL}.`
      : ` Kept at ${added}: it's already close to full size.`;
  return ` Waiting to be upscaled from ${added}.`;
}

/** Diffusion upscaling of small photos: model download, then tile-by-tile progress. */
function UpscaleBar() {
  const [s, setS] = useState<UpscaleStatus>({ running: false, done: 0, total: 0 });
  useEffect(() => onUpscaleStatus(setS), []);
  if (!s.running && !s.error) return null;
  const st = s.step;
  const mb = (b: number) => Math.round(b / 1e6);
  let text = `Upscaling small photos with diffusion: ${s.done} of ${s.total} done…`;
  if (s.running && st?.phase === 'download') text = `Downloading the diffusion upscaler (one time): ${mb(st.done)} of ${mb(st.total)} MB…`;
  else if (s.running && st?.phase === 'prepare') text = 'Starting the diffusion upscaler…';
  else if (s.running && st?.phase === 'upscale') {
    const left = st.msLeft != null && st.done > 0 ? `, about ${formatLeft(st.msLeft)} left` : '';
    text = `Upscaling frame ${s.frame} with diffusion ${st.backend === 'webgpu' ? 'on your GPU' : 'on your CPU (slower without WebGPU)'}: tile ${st.done} of ${st.total}${left}…`;
  }
  return (
    <div className="match-bar upscale-bar" role="status">
      {s.running ? (
        <>
          <progress max={st?.total || 1} value={st?.done ?? 0} aria-label="Upscaling progress" />
          <span>{text}</span>
        </>
      ) : (
        <span className="errors">Upscaling stopped: {s.error} The photo is kept as added.</span>
      )}
    </div>
  );
}

function formatLeft(ms: number) {
  const s = Math.round(ms / 1000);
  return s < 90 ? `${Math.max(1, s)} s` : `${Math.round(s / 60)} min`;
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
