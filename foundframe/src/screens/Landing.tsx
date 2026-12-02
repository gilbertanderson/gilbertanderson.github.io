import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { SiteFooter, SiteHeader } from '@/components/Chrome';
import { SheetPreview } from '@/components/ContactSheet';
import { Avatar } from '@/components/Avatar';
import { useDb } from '@/lib/useDb';
import { firstName, galleryPath, guestsOf, highlightsFor, isIn, photosOf, photosWith, portraitOf } from '@/lib/select';
import { longDate, plural } from '@/lib/format';
import { BRAND } from '@/brand';

export default function Landing() {
  const { data: db } = useDb();
  useEffect(() => {
    document.title = `${BRAND} | Event photos that find the people in them`;
  }, []);
  if (!db) return null;
  const event = db.events[0];
  const photos = photosOf(db, event.id);
  const guests = guestsOf(db, event.id);
  // The guest the hero follows: the first in the list with photos.
  const star = guests.find((g) => photosWith(db, g.id).length > 0) ?? guests[0];
  const starPhotos = star ? photosWith(db, star.id) : [];
  const shared = highlightsFor(db, event.id, star?.id).length;

  return (
    <div className="site">
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">Photos that find the people in them.</h1>
          <p className="lede">
            A photographer shoots the event. Guests opt in with a selfie. Each one gets a private gallery of the frames they're in, and nothing else.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" to="/studio">Open the studio</Link>
            {star && <Link className="btn" to={galleryPath(star)}>See {firstName(star.name)}'s gallery</Link>}
            <Link className="btn" to={`/join/${event.id}`}>Sign up as a guest</Link>
          </div>
          <figure className="hero-sheet">
            <SheetPreview photos={photos} circled={(p) => !!star && isIn(p, star.id)} />
            {star && (
              <figcaption>
                The contact sheet from {event.name}, all {photos.length} frames. Circled: the {starPhotos.length} that {star.name} is in. {firstName(star.name)}'s gallery shows those, plus {plural(shared, 'highlight')} the photographer shared with everyone.
              </figcaption>
            )}
          </figure>
        </section>

        <section className="steps" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol>
            <li>
              <h3>The photographer shoots</h3>
              <p>Photos go into the event as they're taken, from the camera or a card.</p>
            </li>
            <li>
              <h3>Guests opt in</h3>
              <p>A QR code at the venue. Each guest takes a selfie, reads the terms and says where to send their link. No one is looked for without saying yes.</p>
            </li>
            <li>
              <h3>Each guest gets their own gallery</h3>
              <p>A private link that fills up during the event with the photos they're in, printed with the event's branding, ready to save or share.</p>
            </li>
          </ol>
        </section>

        <section className="try" aria-labelledby="try-title">
          <h2 id="try-title">Open a guest's gallery</h2>
          <p>These guests opted in at {event.name} on {longDate(event.date)}. Each link is private to that guest.</p>
          <ul className="guest-picks">
            {guests.map((g) => (
              <li key={g.id}>
                <Link to={galleryPath(g)}>
                  <Avatar name={g.name} portrait={portraitOf(db, g.id)} />
                  <span>
                    <strong>{g.name}</strong>
                    <span className="muted">{plural(photosWith(db, g.id).length, 'photo')}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="notes" aria-labelledby="notes-title">
          <h2 id="notes-title">About this demo</h2>
          <p>
            Everything runs in your browser. Photos are stored on this device and drawn by a background worker that takes the same request format a cloud image service uses: a storage key plus resize and branding instructions. Nothing is uploaded.
          </p>
          <p>
            Face matching runs in your browser too. The last frames on the roll are real photos of Gilbert Anderson, used with his permission, and a face model compares each one with his opt-in selfie, so his gallery fills itself in as you watch. It finds the straight-on, mirror and three-quarter shots and misses the side profiles, which is what a photographer's Manual Select is for. The other guests are illustrations, tagged by hand. You can sign up as a guest yourself with your own camera: your selfie is checked and matched on this device and never uploaded.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
