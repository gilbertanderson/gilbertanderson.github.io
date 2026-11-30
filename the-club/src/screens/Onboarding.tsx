import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { INTERESTS, type Club } from '@/types';
import { useMe } from '@/hooks/useMe';
import { useAuth } from '@/context/AuthContext';
import { Avatar } from '@/components/atoms/Avatar';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { Loading } from '@/components/ui';
import { JoinSheet } from '@/components/sheets/JoinSheet';
import { plural } from '@/lib/format';
import { APP_NAME } from '@/brand';

const suggestHandle = (name: string) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 20);

export default function Onboarding() {
  const { data: me } = useMe();
  const { refreshAuth } = useAuth();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [city, setCity] = useState('Austin, TX');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState<Club | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const handleTouched = useRef(false);

  useEffect(() => {
    if (!me) return;
    setName((n) => n || me.name);
    setCity((c) => me.city || c);
  }, [me]);

  useEffect(() => {
    if (!handleTouched.current) setHandle(suggestHandle(name));
  }, [name]);

  // Move focus to each step's heading so screen readers announce the change.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const save = useMutation({
    mutationFn: (patch: Parameters<typeof API.updateProfile>[0]) => API.updateProfile(patch),
    onSuccess: async (_r, patch) => {
      setError(null);
      void qc.invalidateQueries({ queryKey: ['me'] });
      if (patch.finishOnboarding) await refreshAuth();
      else setStep((s) => s + 1);
    },
    onError: (e: Error) => setError(e.message),
  });

  const suggested = useQuery({ queryKey: ['suggested'], queryFn: () => API.suggestedClubs().then((r) => r.clubs), enabled: step === 2 });

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try {
      setPhotoUrl((await API.uploadPhoto(file)).url);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const toggle = (i: string) => setInterests((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : xs.length >= 8 ? xs : [...xs, i]));

  const titles = ['Make your profile', 'What are you into?', 'Clubs you might like'];
  const subs = [
    'This is what other members see on guest lists and the board.',
    'Pick up to eight. We use them to suggest clubs.',
    'Join a few now, or browse later in Discover.',
  ];

  return (
    <div className="page page-narrow" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <span className="script" style={{ fontSize: '2.4rem', color: 'var(--primary)' }} aria-hidden="true">{APP_NAME}</span>
      <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} className={i <= step ? 'done' : ''} />)}</div>
      <p className="tiny muted">Step {step + 1} of 3</p>
      <h1 ref={headingRef} tabIndex={-1} className="display display-l" style={{ marginTop: 6, outline: 'none' }}>{titles[step]}</h1>
      <p className="muted" style={{ marginTop: 8 }}>{subs[step]}</p>

      {error && <div className="form-error" role="alert" style={{ marginTop: 20 }}>{error}</div>}

      {step === 0 && (
        <form style={{ marginTop: 24 }} onSubmit={(e) => { e.preventDefault(); save.mutate({ name, handle, pronouns, city, bio, photoUrl }); }}>
          <div className="photo-pick" style={{ marginBottom: 24 }}>
            <Avatar src={photoUrl} name={name || '?'} size={80} />
            <div className="stack-8">
              <label className="btn btn-quiet btn-sm" style={{ cursor: 'pointer' }}>
                {Icon.camera}{photoUrl ? 'Change photo' : 'Add a photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
              </label>
              {photoUrl && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPhotoUrl('')}>Remove photo</button>}
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="ob-name">Name</label>
            <input id="ob-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </div>
          <div className="field">
            <label className="label" htmlFor="ob-handle">Handle</label>
            <div className="input-prefix">
              <span aria-hidden="true">@</span>
              <input id="ob-handle" className="input" value={handle} onChange={(e) => { handleTouched.current = true; setHandle(e.target.value); }} autoCapitalize="none" spellCheck={false} aria-describedby="ob-handle-hint" required />
            </div>
            <p id="ob-handle-hint" className="hint">3 to 20 letters, numbers, dots or underscores.</p>
          </div>
          <div className="field-row">
            <div className="field">
              <label className="label" htmlFor="ob-pronouns">Pronouns <span className="muted">(optional)</span></label>
              <input id="ob-pronouns" className="input" value={pronouns} onChange={(e) => setPronouns(e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="ob-city">City</label>
              <input id="ob-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="ob-bio">A line about you <span className="muted">(optional)</span></label>
            <textarea id="ob-bio" className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={280} />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={save.isPending} style={{ marginTop: 28 }}>Continue</button>
        </form>
      )}

      {step === 1 && (
        <div style={{ marginTop: 24 }}>
          <div className="chips" role="group" aria-label="Interests">
            {INTERESTS.map((i) => (
              <button key={i} type="button" className="chip" aria-pressed={interests.includes(i)} onClick={() => toggle(i)}>
                {interests.includes(i) && Icon.check}{i}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 12 }} aria-live="polite">{interests.length} of 8 picked</p>
          <div className="btn-row" style={{ marginTop: 28 }}>
            <button type="button" className="btn btn-quiet" onClick={() => setStep(0)}>Back</button>
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={save.isPending} onClick={() => save.mutate({ interests })}>Continue</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ marginTop: 16 }}>
          {suggested.isLoading ? <Loading /> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {(suggested.data ?? []).slice(0, 5).map((c) => {
                const m = c.myMembership;
                return (
                  <li key={c.id} className="club-row" style={{ gridTemplateColumns: 'auto 1fr auto' }}>
                    <Seal color={c.colors[0]} monogram={c.monogram} size={48} />
                    <div style={{ minWidth: 0 }}>
                      <div className="club-row-name">{c.name}</div>
                      <div className="club-row-meta"><span>{plural(c.memberCount, 'member')}</span><span>{c.category}</span></div>
                    </div>
                    {m ? (
                      <span className={`pill ${m.status === 'active' ? 'pill-success' : 'pill-warning'}`}>{m.status === 'active' ? 'Joined' : 'Applied'}</span>
                    ) : (
                      <button type="button" className="btn btn-quiet btn-sm" onClick={() => setJoining(c)} aria-label={`${c.access === 'application' ? 'Apply to' : 'Join'} ${c.name}`}>
                        {c.access === 'application' ? 'Apply' : 'Join'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="btn-row" style={{ marginTop: 28 }}>
            <button type="button" className="btn btn-quiet" onClick={() => setStep(1)}>Back</button>
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={save.isPending} onClick={() => save.mutate({ finishOnboarding: true })}>Finish</button>
          </div>
        </div>
      )}

      {joining && <JoinSheet club={joining} onClose={() => setJoining(null)} />}
    </div>
  );
}
