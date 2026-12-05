import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { SkipLink } from '@/components/Chrome';
import { Icon } from '@/components/Icon';
import { useDb } from '@/lib/useDb';
import { eventOf, galleryPath, photosWith, highlightsFor, firstName } from '@/lib/select';
import { longDate, plural } from '@/lib/format';
import { galleryVars } from '@/lib/galleryTheme';
import { checkSelfie, extraViews, SelfieError, type CheckedSelfie } from '@/lib/selfie';
import { mutate, newToken, uid } from '@/lib/store';
import { rematchAll } from '@/lib/matching';
import { idbGet } from '@/lib/idb';
import type { EventRec, Guest } from '@/lib/types';
import { BRAND } from '@/brand';

type Step = 'consent' | 'selfie' | 'details' | 'done';

/** A guest's opt-in: consent first, then a selfie, then where to send the link. */
export default function Join() {
  const { eventId = '' } = useParams();
  const { data: db } = useDb();
  const event = db ? eventOf(db, eventId) : undefined;
  useEffect(() => {
    document.title = event ? `Get your photos from ${event.name}` : `Event not found | ${BRAND}`;
  }, [event]);
  if (!db) return null;
  if (!event) {
    return (
      <div className="site">
        <main id="main" tabIndex={-1} className="bad-link">
          <h1>This sign-up link doesn't work.</h1>
          <p>Scan the QR code at the event again, or ask the photographer for the link.</p>
          <p><Link className="btn" to="/">Go to {BRAND}</Link></p>
        </main>
      </div>
    );
  }
  return <JoinFlow event={event} />;
}

function JoinFlow({ event }: { event: EventRec }) {
  const [step, setStep] = useState<Step>('consent');
  const [selfie, setSelfie] = useState<CheckedSelfie | null>(null);
  const [guest, setGuest] = useState<Guest | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Each step moves focus to its heading, so screen readers announce it.
  useEffect(() => {
    if (step !== 'consent') headingRef.current?.focus();
  }, [step]);

  return (
    <div className="gallery join" style={galleryVars(event.brand)} data-mode={event.brand.mode}>
      <SkipLink />
      <header className="g-head">
        <span className="g-mark" aria-hidden="true">{event.brand.mark.slice(0, 3).toUpperCase()}</span>
        <span>
          <strong>{event.name}</strong>
          <span>{longDate(event.date)}{event.venue ? `, ${event.venue}` : ''}</span>
        </span>
      </header>
      <main id="main" tabIndex={-1}>
        <ol className="join-steps" aria-label="Steps">
          {(['consent', 'selfie', 'details'] as const).map((s, i) => (
            <li key={s} aria-current={step === s ? 'step' : undefined} className={stepIndex(step) > i ? 'is-done' : ''}>
              {['Agree', 'Selfie', 'Your link'][i]}
            </li>
          ))}
        </ol>
        {step === 'consent' && <Consent event={event} onNext={() => setStep('selfie')} />}
        {step === 'selfie' && <Selfie headingRef={headingRef} event={event} onDone={(s) => { setSelfie(s); setStep('details'); }} />}
        {step === 'details' && selfie && (
          <Details headingRef={headingRef} event={event} selfie={selfie} onRetake={() => setStep('selfie')} onDone={(g) => { setGuest(g); setStep('done'); }} />
        )}
        {step === 'done' && guest && <Done headingRef={headingRef} event={event} guest={guest} />}
      </main>
      <footer className="g-foot">
        <p>This is a demo. Your selfie and details stay in this browser on this device, and nothing is sent. Resetting the demo deletes them.</p>
      </footer>
    </div>
  );
}

const stepIndex = (s: Step) => ['consent', 'selfie', 'details', 'done'].indexOf(s);

function Consent({ event, onNext }: { event: EventRec; onNext: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  return (
    <form
      className="join-step"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (agreed) onNext();
      }}
    >
      <h1 className="g-title">Get your photos from {event.name}.</h1>
      <p className="g-lede">Take a selfie and we'll find the photos you're in. You'll get a private link to a gallery of just those photos, and it keeps filling up during the event.</p>
      <div className="terms">
        <h2>Before you start</h2>
        <ul>
          <li>Your selfie is turned into a face description and compared only with this event's photos.</li>
          <li>It's never used for anything else, never shared, and is deleted when the event's galleries close.</li>
          <li>You can delete your selfie and your gallery at any time.</li>
          <li>Photos of you that aren't matched still reach you if the photographer shares them with everyone.</li>
        </ul>
      </div>
      <label className="agree">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-invalid={tried && !agreed} aria-describedby={tried && !agreed ? 'agree-err' : undefined} />
        <span>I agree to have my face matched in this event's photos.</span>
      </label>
      {tried && !agreed && <p className="field-error" id="agree-err">Check the box to continue. Nothing is matched without your OK.</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary">Continue</button>
      </div>
    </form>
  );
}

function Selfie({ event, onDone, headingRef }: { event: EventRec; onDone: (s: CheckedSelfie) => void; headingRef: React.RefObject<HTMLHeadingElement> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<'off' | 'starting' | 'on'>('off');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const canUseCamera = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera('off');
  };
  useEffect(() => stop, []);
  // The <video> only exists once 'on' has rendered, so the stream is attached after that render.
  useEffect(() => {
    const v = videoRef.current;
    if (camera !== 'on' || !v) return;
    v.srcObject = streamRef.current;
    void v.play().catch(() => undefined);
  }, [camera]);

  async function start() {
    setProblem('');
    setCamera('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false });
      streamRef.current = stream;
      setCamera('on');
    } catch {
      setCamera('off');
      setProblem("The camera didn't start. Allow camera access for this site, or choose a photo instead.");
    }
  }

  async function check(file: File, more: File[] = []) {
    setBusy(true);
    setProblem('');
    try {
      const s = await checkSelfie(event.id, file);
      stop();
      onDone({ ...s, extra: await extraViews(event.id, more) });
    } catch (e) {
      setProblem(e instanceof SelfieError ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // Three frames a moment apart: the first is the selfie, the others add views of the same face.
  async function frame(): Promise<File | null> {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
    return blob ? new File([blob], 'selfie.jpg', { type: 'image/jpeg' }) : null;
  }
  async function capture() {
    setBusy(true);
    const frames: File[] = [];
    for (let i = 0; i < 3; i++) {
      const f = await frame();
      if (f) frames.push(f);
      if (i < 2) await new Promise((r) => setTimeout(r, 350));
    }
    if (frames.length) await check(frames[0], frames.slice(1));
    else setBusy(false);
  }

  return (
    <section className="join-step" aria-labelledby="selfie-title">
      <h1 id="selfie-title" className="g-title" tabIndex={-1} ref={headingRef}>Take a selfie.</h1>
      <p className="g-lede">Look straight at the camera, in good light, with just you in the picture. Hold still for a second: it takes three quick frames.</p>
      <div className={`camera ${camera === 'on' ? 'is-on' : ''}`}>
        {camera === 'on' ? (
          <video ref={videoRef} playsInline muted aria-label="Camera preview" />
        ) : (
          <div className="camera-off">{Icon.find}<span>{camera === 'starting' ? 'Starting the camera…' : 'Camera is off'}</span></div>
        )}
      </div>
      <div aria-live="polite" className="status">
        {busy && <p>Checking your selfie…</p>}
        {problem && <p className="field-error">{problem}</p>}
      </div>
      <div className="form-actions">
        {camera === 'on' ? (
          <button type="button" className="btn btn-primary" onClick={capture} disabled={busy}>Take selfie</button>
        ) : (
          canUseCamera && <button type="button" className="btn btn-primary" onClick={start} disabled={busy || camera === 'starting'}>Turn on camera</button>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void check(f); e.target.value = ''; }} />
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>Choose a photo instead</button>
      </div>
    </section>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,20}$/;

function Details({ event, selfie, onDone, onRetake, headingRef }: { event: EventRec; selfie: CheckedSelfie; onDone: (g: Guest) => void; onRetake: () => void; headingRef: React.RefObject<HTMLHeadingElement> }) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    let url: string | undefined;
    void idbGet<Blob>('blobs', selfie.key).then((b) => { if (b) setPreview((url = URL.createObjectURL(b))); });
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [selfie.key]);
  const nameErr = !name.trim() ? 'Add your name, so the photographer knows who the gallery is for.' : '';
  const contactErr = !EMAIL.test(contact.trim()) && !PHONE.test(contact.trim()) ? 'Add an email address or a phone number.' : '';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (nameErr || contactErr) return;
    setBusy(true);
    const guest: Guest = {
      id: `g-${uid()}`,
      eventId: event.id,
      name: name.trim().slice(0, 60),
      contact: contact.trim().slice(0, 80),
      token: newToken(),
      consentAt: new Date().toISOString(),
      selfieKey: selfie.key,
      embedding: selfie.embedding,
      refs: (selfie.extra ?? []).map((embedding) => ({ embedding })),
    };
    await mutate((d) => void d.guests.push(guest));
    await rematchAll();
    onDone(guest);
  }

  return (
    <form className="join-step" onSubmit={submit} noValidate aria-labelledby="details-title">
      <h1 id="details-title" className="g-title" tabIndex={-1} ref={headingRef}>Where should your link go?</h1>
      <div className="selfie-ok">
        {preview && <img src={preview} alt="Your selfie" />}
        <p>Your selfie looks good. <button type="button" className="link-btn" onClick={onRetake}>Take another</button></p>
      </div>
      <div className="field">
        <label htmlFor="g-name">Your name</label>
        <input id="g-name" className="input" value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} aria-invalid={tried && !!nameErr} aria-describedby={tried && nameErr ? 'g-name-err' : undefined} />
        {tried && nameErr && <p className="field-error" id="g-name-err">{nameErr}</p>}
      </div>
      <div className="field">
        <label htmlFor="g-contact">Email or phone</label>
        <input id="g-contact" className="input" value={contact} maxLength={80} autoComplete="email" inputMode="email" onChange={(e) => setContact(e.target.value)} aria-invalid={tried && !!contactErr} aria-describedby={tried && contactErr ? 'g-contact-err' : 'g-contact-hint'} />
        <p className="field-hint" id="g-contact-hint">In the demo, nothing is sent: you'll see the message here instead.</p>
        {tried && contactErr && <p className="field-error" id="g-contact-err">{contactErr}</p>}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Finding your photos…' : 'Get my gallery'}</button>
      </div>
    </form>
  );
}

function Done({ event, guest, headingRef }: { event: EventRec; guest: Guest; headingRef: React.RefObject<HTMLHeadingElement> }) {
  const { data: db } = useDb();
  const mine = db ? photosWith(db, guest.id).length : 0;
  const shared = db ? highlightsFor(db, event.id, guest.id).length : 0;
  const url = `${location.origin}${location.pathname}#${galleryPath(guest)}`;
  const isEmail = guest.contact.includes('@');
  return (
    <section className="join-step" aria-labelledby="done-title">
      <h1 id="done-title" className="g-title" tabIndex={-1} ref={headingRef}>You're in, {firstName(guest.name)}.</h1>
      <p className="g-lede">
        {mine ? `We found you in ${plural(mine, 'photo')} so far.` : "We haven't found you in any photos yet."} New ones show up in your gallery as the photographer adds them.
      </p>
      <figure className="outbox">
        <figcaption>{isEmail ? 'The email' : 'The text'} we'd send to {guest.contact}</figcaption>
        <div className="outbox-msg">
          <p>{`Your photos from ${event.name} are ready${mine ? `: you're in ${plural(mine, 'photo')}` : ''}${shared ? `, plus ${plural(shared, 'highlight')}` : ''}. This link is just for you:`}</p>
          <p className="outbox-link">{url}</p>
        </div>
      </figure>
      <div className="form-actions">
        <Link className="btn btn-primary" to={galleryPath(guest)}>Open my gallery</Link>
      </div>
    </section>
  );
}
