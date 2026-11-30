import React, { useEffect, useState } from 'react';
import { Photo } from '@/components/Photo';
import { useToast } from '@/components/Toast';
import { overlayFor, req } from '@/lib/img';
import { galleryVars } from '@/lib/galleryTheme';
import { isHex, parseHex, toHex } from '@/lib/color';
import { longDate } from '@/lib/format';
import { mutate } from '@/lib/store';
import type { Brand, EventRec, Photo as PhotoRec } from '@/lib/types';

type Draft = { name: string; date: string; venue: string } & Brand;

const fromEvent = (e: EventRec): Draft => ({ name: e.name, date: e.date, venue: e.venue, ...e.brand });

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function validate(d: Draft): Partial<Record<keyof Draft, string>> {
  const e: Partial<Record<keyof Draft, string>> = {};
  if (!d.name.trim()) e.name = 'Give the event a name.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) e.date = 'Pick the date of the event.';
  if (!isHex(d.accent)) e.accent = 'Use a hex color like #2F6F63.';
  if (!/^[A-Za-z0-9&]{1,3}$/.test(d.mark.trim())) e.mark = 'Use one to three letters or numbers.';
  return e;
}

/** Event details and how delivered photos and galleries are branded, with a live preview. */
export default function StudioBranding({ event, sample }: { event: EventRec; sample?: PhotoRec }) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<Draft>(() => fromEvent(event));
  const [tried, setTried] = useState(false);
  const errors = validate(draft);
  const valid = Object.keys(errors).length === 0;
  const shown = useDebounced(draft, 250);
  const previewBrand: Brand = { accent: isHex(shown.accent) ? toHex(parseHex(shown.accent)) : event.brand.accent, mode: shown.mode, frame: shown.frame, mark: shown.mark.trim() || event.brand.mark };
  const previewEvent: EventRec = { ...event, name: shown.name.trim() || event.name, date: shown.date, venue: shown.venue, brand: previewBrand };
  const overlay = overlayFor(previewEvent);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    await mutate((db) => {
      const ev = db.events.find((x) => x.id === event.id)!;
      ev.name = draft.name.trim().slice(0, 60);
      ev.date = draft.date;
      ev.venue = draft.venue.trim().slice(0, 60);
      ev.brand = { accent: toHex(parseHex(draft.accent)), mode: draft.mode, frame: draft.frame, mark: draft.mark.trim().toUpperCase() };
    });
    showToast('Branding saved');
  }

  const err = (k: keyof Draft) => (tried && errors[k] ? <p className="field-error" id={`err-${k}`}>{errors[k]}</p> : null);
  const described = (k: keyof Draft) => (tried && errors[k] ? { 'aria-invalid': true, 'aria-describedby': `err-${k}` } : {});

  return (
    <div className="branding">
      <form className="form" onSubmit={save} noValidate>
        <div className="field">
          <label htmlFor="ev-name">Event name</label>
          <input id="ev-name" className="input" value={draft.name} maxLength={60} onChange={(e) => set('name', e.target.value)} {...described('name')} />
          {err('name')}
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="ev-date">Date</label>
            <input id="ev-date" type="date" className="input" value={draft.date} onChange={(e) => set('date', e.target.value)} {...described('date')} />
            {err('date')}
          </div>
          <div className="field">
            <label htmlFor="ev-venue">Where</label>
            <input id="ev-venue" className="input" value={draft.venue} maxLength={60} onChange={(e) => set('venue', e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="ev-accent">Event color</label>
          <div className="color-field">
            <input
              type="color"
              aria-label="Pick the event color"
              value={isHex(draft.accent) ? toHex(parseHex(draft.accent)).toLowerCase() : '#000000'}
              onChange={(e) => set('accent', e.target.value.toUpperCase())}
            />
            <input id="ev-accent" className="input" value={draft.accent} maxLength={7} spellCheck={false} onChange={(e) => set('accent', e.target.value)} {...described('accent')} />
          </div>
          <p className="field-hint">Text in this color is adjusted where needed so it stays readable.</p>
          {err('accent')}
        </div>
        <fieldset className="field choice">
          <legend>Gallery page</legend>
          {(['light', 'dark'] as const).map((m) => (
            <label key={m}>
              <input type="radio" name="mode" checked={draft.mode === m} onChange={() => set('mode', m)} />
              {m === 'light' ? 'Light' : 'Dark'}
            </label>
          ))}
        </fieldset>
        <fieldset className="field choice">
          <legend>Printed on each photo</legend>
          {(
            [
              ['band', 'A band with the event name'],
              ['mark', 'A round mark'],
              ['none', 'Nothing'],
            ] as const
          ).map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="frame" checked={draft.frame === v} onChange={() => set('frame', v)} />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="ev-mark">Mark letters</label>
          <input id="ev-mark" className="input input-short" value={draft.mark} maxLength={3} onChange={(e) => set('mark', e.target.value)} {...described('mark')} />
          <p className="field-hint">Used in the round mark and the gallery header.</p>
          {err('mark')}
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">Save branding</button>
          <button type="button" className="btn btn-quiet" onClick={() => { setDraft(fromEvent(event)); setTried(false); }}>
            Undo changes
          </button>
        </div>
      </form>

      <div className="preview" aria-label="Preview">
        <h2 className="preview-title">Preview</h2>
        {sample && (
          <figure>
            <Photo request={req(sample.key, { resize: { width: 900 }, overlay })} alt={`Frame ${sample.n} as guests receive it`} ratio={sample.w / sample.h} />
            <figcaption className="muted">How a delivered photo looks.</figcaption>
          </figure>
        )}
        <figure>
          <div className="gallery-sample" style={galleryVars(previewBrand)}>
            <span className="g-mark" aria-hidden="true">{previewBrand.mark.slice(0, 3).toUpperCase()}</span>
            <span>
              <strong>{previewEvent.name}</strong>
              <span>{longDate(previewEvent.date)}</span>
            </span>
          </div>
          <figcaption className="muted">The top of each guest's gallery.</figcaption>
        </figure>
      </div>
    </div>
  );
}
