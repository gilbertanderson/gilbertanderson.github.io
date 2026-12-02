import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { mutate } from '@/lib/store';
import { idbDelete } from '@/lib/idb';
import { Photo } from '@/components/Photo';
import { Lightbox, boxStyle } from '@/components/Lightbox';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { SkipLink } from '@/components/Chrome';
import { useDb } from '@/lib/useDb';
import { eventOf, faceOf, firstName, guestByToken, highlightsFor, photosWith } from '@/lib/select';
import { clockTime, longDate, plural, slug } from '@/lib/format';
import { galleryVars } from '@/lib/galleryTheme';
import { imageBlob, overlayFor, req } from '@/lib/img';
import type { EventRec, Photo as PhotoRec } from '@/lib/types';
import { BRAND } from '@/brand';

export default function GuestGallery() {
  const { eventId = '', token = '' } = useParams();
  const { data: db } = useDb();
  const event = db ? eventOf(db, eventId) : undefined;
  const guest = db && event ? guestByToken(db, event.id, token) : undefined;

  useEffect(() => {
    document.title = guest && event ? `${firstName(guest.name)}'s photos from ${event.name}` : `Gallery link not recognized | ${BRAND}`;
  }, [guest, event]);

  if (!db) return null;
  if (!event || !guest) return <BadLink />;
  return <Gallery key={guest.id} event={event} guestId={guest.id} guestName={guest.name} mine={photosWith(db, guest.id)} shared={highlightsFor(db, event.id, guest.id)} />;
}

function BadLink() {
  return (
    <div className="site">
      <main id="main" tabIndex={-1} className="bad-link">
        <h1>This gallery link doesn't work.</h1>
        <p>Gallery links are private and long, so a missing or changed character breaks them. Open the link from your text or email again, or ask the photographer to resend it.</p>
        <p>
          <Link className="btn" to="/">Go to {BRAND}</Link>
        </p>
      </main>
    </div>
  );
}

interface GalleryProps {
  event: EventRec;
  guestId: string;
  guestName: string;
  mine: PhotoRec[];
  shared: PhotoRec[];
}

function Gallery({ event, guestId, guestName, mine, shared }: GalleryProps) {
  const { showToast } = useToast();
  const all = useMemo(() => [...mine, ...shared], [mine, shared]);
  const [open, setOpen] = useState<number | null>(null);
  const [showMe, setShowMe] = useState(false);
  const overlay = overlayFor(event);
  const first = firstName(guestName);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Announce photos that arrive while the gallery is open.
  const seen = useRef(mine.length);
  useEffect(() => {
    if (mine.length > seen.current) showToast(`${plural(mine.length - seen.current, 'new photo')} of you`);
    seen.current = mine.length;
  }, [mine.length, showToast]);

  async function deleteMe() {
    let selfieKey: string | undefined;
    await mutate((d) => {
      selfieKey = d.guests.find((g) => g.id === guestId)?.selfieKey;
      d.guests = d.guests.filter((g) => g.id !== guestId);
      for (const p of d.photos) p.people = p.people.filter((x) => x.guestId !== guestId);
    });
    if (selfieKey) await idbDelete('blobs', selfieKey);
    showToast('Your selfie and gallery were deleted');
    navigate('/', { replace: true });
  }

  const thumb = (p: PhotoRec) => req(p.key, { resize: { width: 720 }, overlay });
  const full = useCallback((p: PhotoRec) => req(p.key, { resize: { width: 2000 }, overlay }), [overlay]);
  const label = (p: PhotoRec, i: number) =>
    i < mine.length ? `Your photo ${i + 1} of ${mine.length}, ${clockTime(p.takenAt)}` : `Highlight ${i - mine.length + 1} of ${shared.length}`;

  async function fileFor(p: PhotoRec): Promise<File> {
    const blob = await imageBlob(full(p));
    return new File([blob], `${slug(event.name)}-${p.n}.jpg`, { type: 'image/jpeg' });
  }

  async function download(p: PhotoRec) {
    try {
      const file = await fileFor(p);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      showToast('Photo saved');
    } catch {
      showToast("The photo couldn't be saved. Try again.");
    }
  }

  async function share(p: PhotoRec) {
    try {
      const file = await fileFor(p);
      if (!navigator.canShare({ files: [file] })) {
        showToast("This browser can't share photos. Save it instead.");
        return;
      }
      await navigator.share({ files: [file], title: event.name });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) showToast("The photo couldn't be shared. Save it instead.");
    }
  }

  const grid = (list: PhotoRec[], offset: number) => (
    <ul className="g-grid">
      {list.map((p, i) => (
        <li key={p.id}>
          <button type="button" onClick={() => setOpen(offset + i)} aria-label={`Open ${label(p, offset + i).replace(/^Your/, 'your').replace(/^Highlight/, 'highlight')}`}>
            <Photo request={thumb(p)} alt="" ratio={p.w / p.h} />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="gallery" style={galleryVars(event.brand)} data-mode={event.brand.mode}>
      <SkipLink />
      <header className="g-head">
        <span className="g-mark" aria-hidden="true">{event.brand.mark.slice(0, 3).toUpperCase()}</span>
        <span>
          <strong>{event.name}</strong>
          <span>
            {longDate(event.date)}
            {event.venue ? `, ${event.venue}` : ''}
          </span>
        </span>
      </header>
      <main id="main" tabIndex={-1}>
        <h1 className="g-title">{first}, here are your photos.</h1>
        <p className="g-lede">
          {mine.length
            ? `You're in ${plural(mine.length, 'photo')}.${shared.length ? ` There ${shared.length === 1 ? 'is' : 'are'} also ${plural(shared.length, 'highlight')} from the night that everyone gets.` : ''} Open one to save or share it.`
            : `No photos of you yet. They'll show up here as the photographer finds you.${shared.length ? ' The highlights below are for everyone.' : ''}`}
        </p>
        {mine.length > 0 && (
          <section aria-labelledby="mine-title">
            <h2 id="mine-title" className="g-section">You're in these</h2>
            {grid(mine, 0)}
          </section>
        )}
        {shared.length > 0 && (
          <section aria-labelledby="shared-title">
            <h2 id="shared-title" className="g-section">Highlights from the night</h2>
            {grid(shared, mine.length)}
          </section>
        )}
      </main>
      <footer className="g-foot">
        <p>This page is private to you. It only shows photos you're in, plus highlights the photographer chose for everyone.</p>
        <p>
          Delivered with <Link to="/">{BRAND}</Link>, a demo. Nothing here leaves your device.
        </p>
        <div className="reset" role="group" aria-label="Delete my data">
          {!confirmDelete ? (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(true)}>Delete my selfie and gallery</button>
          ) : (
            <>
              <span>Delete your selfie, your face matches and this gallery link? This can't be undone.</span>
              <button type="button" className="btn btn-danger" onClick={deleteMe}>Delete</button>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(false)}>Keep them</button>
            </>
          )}
        </div>
      </footer>

      {open != null && all[open] && (
        <Lightbox
          className="g-lightbox"
          style={galleryVars(event.brand)}
          photos={all}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          label={label}
          request={full}
          layer={(p) => {
            const face = faceOf(p, guestId);
            return showMe && face ? <span className="finder" style={boxStyle(p, face, 0.35)} aria-hidden="true"><i /><i /><i /><i /></span> : null;
          }}
          actions={(p) => (
            <>
              {faceOf(p, guestId) && (
                <button type="button" className="btn" aria-pressed={showMe} onClick={() => setShowMe((v) => !v)}>
                  {Icon.find} Show where I am
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => download(p)}>
                {Icon.download} Save photo
              </button>
              {canShare && (
                <button type="button" className="btn" onClick={() => share(p)}>
                  {Icon.share} Share
                </button>
              )}
            </>
          )}
        />
      )}
    </div>
  );
}
