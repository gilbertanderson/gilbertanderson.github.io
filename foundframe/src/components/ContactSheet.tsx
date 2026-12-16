import React from 'react';
import { Photo } from './Photo';
import { GreaseLoop } from './GreaseLoop';
import { Icon } from './Icon';
import { req } from '@/lib/img';
import { initials } from '@/lib/select';
import type { Photo as PhotoRec } from '@/lib/types';

/** Every frame is printed the same size, letterboxed on film, like a real contact sheet. */
export const frameRequest = (p: PhotoRec) => req(p.key, { resize: { width: 480, height: 320, fit: 'contain', background: '#111214' } });

function Edge({ n }: { n: number }) {
  return (
    <span className="frame-edge" aria-hidden="true">
      <span>{n}</span>
      <span>▸{n}A</span>
    </span>
  );
}

/** The landing page's illustration: a whole roll, with one guest's frames circled. */
export function SheetPreview({ photos, circled }: { photos: PhotoRec[]; circled: (p: PhotoRec) => boolean }) {
  return (
    <ol className="sheet sheet-preview" aria-hidden="true">
      {photos.map((p) => (
        <li key={p.id} className="frame">
          <span className="frame-film">
            <Photo request={frameRequest(p)} alt="" ratio={1.5} />
            <Edge n={p.n} />
          </span>
          {circled(p) && <GreaseLoop seed={p.n} />}
        </li>
      ))}
    </ol>
  );
}

interface StudioProps {
  photos: PhotoRec[];
  names: Map<string, string>;
  justMarked: string | null;
  onOpen: (index: number) => void;
  onToggleHighlight: (p: PhotoRec) => void;
}

/** The studio's working contact sheet: open a frame, or circle it as a highlight for everyone. */
/** A short note on a frame's diffusion upscaling, if it has any. */
export function upscaleTag(p: PhotoRec): string | null {
  const u = p.upscale;
  if (!u) return null;
  if (u.state === 'done') return `Upscaled ${Math.round((p.w / Math.max(1, u.from[0])) * 10) / 10}×`;
  if (u.state === 'failed' || u.state === 'skipped') return 'Not upscaled';
  return 'Upscaling…';
}

export function StudioSheet({ photos, names, justMarked, onOpen, onToggleHighlight }: StudioProps) {
  return (
    <ol className="sheet" aria-label="Frames">
      {photos.map((p, i) => {
        const who = p.people.map((x) => names.get(x.guestId) ?? 'Unknown guest');
        const up = upscaleTag(p);
        const label = `Frame ${p.n}${who.length ? `: ${who.join(', ')}` : ', no one found'}${p.highlight ? ', highlight' : ''}${up ? `, ${up.toLowerCase()}` : ''}`;
        return (
          <li key={p.id} className={`frame ${p.highlight ? 'is-highlight' : ''}`}>
            <span className="frame-film">
              <button type="button" className="frame-open" onClick={() => onOpen(i)} aria-label={`Open frame ${p.n}`}>
                <Photo request={frameRequest(p)} alt={label} ratio={1.5} />
              </button>
              <Edge n={p.n} />
              {p.highlight && <GreaseLoop seed={p.n} drawn={justMarked === p.id} />}
            </span>
            <span className="frame-meta">
              <span className="frame-people">
                {who.length ? (
                  who.map((name) => (
                    <span key={name} className="chip" title={name}>
                      <span aria-hidden="true">{initials(name)}</span>
                      <span className="visually-hidden">{name}</span>
                    </span>
                  ))
                ) : (
                  <span className="frame-none">No one found</span>
                )}
              </span>
              {up && <span className="frame-tag" aria-hidden="true">{up}</span>}
              <button
                type="button"
                className="mark-btn"
                aria-pressed={p.highlight}
                onClick={() => onToggleHighlight(p)}
                title={p.highlight ? 'Highlight: goes to every guest' : 'Make this a highlight for every guest'}
              >
                {Icon.circle}
                <span className="visually-hidden">Highlight frame {p.n}</span>
              </button>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
