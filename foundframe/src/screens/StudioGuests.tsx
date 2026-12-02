import React from 'react';
import { Link } from 'react-router';
import { Avatar } from '@/components/Avatar';
import { QrCode } from '@/components/QrCode';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { galleryPath, guestsOf, photosWith, portraitOf } from '@/lib/select';
import { clockTime, maskContact, plural } from '@/lib/format';
import type { Db } from '@/lib/types';

/** Who opted in, how many photos each is in, and their private gallery links. */
export default function StudioGuests({ db }: { db: Db }) {
  const { showToast } = useToast();
  const event = db.events[0];
  const guests = guestsOf(db, event.id);

  async function copy(path: string, name: string) {
    const url = `${location.origin}${location.pathname}#${path}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied ${name}'s gallery link`);
    } catch {
      showToast('Copying is blocked here. Open the gallery and copy the address instead.');
    }
  }

  const joinUrl = `${location.origin}${location.pathname}#/join/${event.id}`;
  return (
    <>
      <section className="optin" aria-labelledby="optin-title">
        <QrCode value={joinUrl} size={150} label={`QR code that opens the sign-up page for ${event.name}`} />
        <div>
          <h2 id="optin-title">Guest sign-up</h2>
          <p className="muted">Print this at the venue. Guests scan it, agree to face matching, take a selfie and say where to send their link.</p>
          <div className="form-actions">
            <Link className="btn" to={`/join/${event.id}`}>{Icon.open}<span>Open the sign-up page</span></Link>
            <button type="button" className="btn btn-quiet" onClick={async () => { try { await navigator.clipboard.writeText(joinUrl); showToast('Copied the sign-up link'); } catch { showToast('Copying is blocked here.'); } }}>
              {Icon.link}<span>Copy sign-up link</span>
            </button>
          </div>
        </div>
      </section>
      <p className="hint">
        Each guest opted in with a selfie and a phone number or email. Their link is a 40-character secret, so only they can open their gallery. The demo never sends anything. The illustrated guests are tagged by hand; guests with a real selfie are found by face matching.
      </p>
      <ul className="guest-list">
        {guests.map((g) => {
          const n = photosWith(db, g.id).length;
          return (
            <li key={g.id}>
              <Avatar name={g.name} portrait={portraitOf(db, g.id)} size={48} />
              <div className="guest-who">
                <strong>{g.name}</strong>
                <span className="muted">
                  {maskContact(g.contact)}, opted in at {clockTime(g.consentAt)}
                </span>
              </div>
              <span className="guest-count">{plural(n, 'photo')}</span>
              <div className="guest-actions">
                <Link className="btn" to={galleryPath(g)}>
                  {Icon.open}
                  <span>
                    Open<span className="visually-hidden"> {g.name}'s</span> gallery
                  </span>
                </Link>
                <button type="button" className="btn btn-quiet" onClick={() => copy(galleryPath(g), g.name)}>
                  {Icon.link}
                  <span>
                    Copy link<span className="visually-hidden"> to {g.name}'s gallery</span>
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
