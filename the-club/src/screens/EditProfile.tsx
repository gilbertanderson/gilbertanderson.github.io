import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { INTERESTS } from '@/types';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/components/atoms/Toast';
import { Avatar } from '@/components/atoms/Avatar';
import { Icon } from '@/components/atoms/Icon';
import { Loading, TopBar } from '@/components/ui';

export default function EditProfile() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const [form, setForm] = useState({ name: '', handle: '', pronouns: '', city: '', bio: '', photoUrl: '', interests: [] as string[] });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (me) setForm({ name: me.name, handle: me.handle, pronouns: me.pronouns ?? '', city: me.city ?? '', bio: me.bio ?? '', photoUrl: me.photoUrl ?? '', interests: me.interests });
  }, [me]);

  const save = useMutation({
    mutationFn: () => API.updateProfile(form),
    onSuccess: () => { void qc.invalidateQueries(); showToast('Profile saved'); navigate('/profile'); },
    onError: (e: Error) => setError(e.message),
  });

  if (!me) return <Loading />;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const { url } = await API.uploadPhoto(file);
      setForm((f) => ({ ...f, photoUrl: url }));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const toggle = (i: string) => setForm((f) => ({ ...f, interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : f.interests.length >= 8 ? f.interests : [...f.interests, i] }));

  return (
    <div>
      <TopBar back="/profile" title="Edit profile" />
      <form className="page page-narrow" style={{ paddingTop: 24 }} onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
        <div className="photo-pick" style={{ marginBottom: 24 }}>
          <Avatar src={form.photoUrl} name={form.name} size={80} />
          <div className="stack-8">
            <label className="btn btn-quiet btn-sm" style={{ cursor: 'pointer' }}>
              {Icon.camera}{form.photoUrl ? 'Change photo' : 'Add a photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            {form.photoUrl && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, photoUrl: '' })}>Remove photo</button>}
          </div>
        </div>
        <div className="field"><label className="label" htmlFor="ep-name">Name</label><input id="ep-name" className="input" value={form.name} onChange={set('name')} autoComplete="name" /></div>
        <div className="field">
          <label className="label" htmlFor="ep-handle">Handle</label>
          <div className="input-prefix"><span aria-hidden="true">@</span><input id="ep-handle" className="input" value={form.handle} onChange={set('handle')} autoCapitalize="none" spellCheck={false} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label className="label" htmlFor="ep-pronouns">Pronouns</label><input id="ep-pronouns" className="input" value={form.pronouns} onChange={set('pronouns')} /></div>
          <div className="field"><label className="label" htmlFor="ep-city">City</label><input id="ep-city" className="input" value={form.city} onChange={set('city')} /></div>
        </div>
        <div className="field"><label className="label" htmlFor="ep-bio">Bio</label><textarea id="ep-bio" className="input" value={form.bio} onChange={set('bio')} maxLength={280} /></div>
        <fieldset style={{ border: 0, padding: 0, margin: '20px 0 0' }}>
          <legend className="label" style={{ marginBottom: 8 }}>Interests</legend>
          <div className="chips">
            {INTERESTS.map((i) => (
              <button key={i} type="button" className="chip" aria-pressed={form.interests.includes(i)} onClick={() => toggle(i)}>{form.interests.includes(i) && Icon.check}{i}</button>
            ))}
          </div>
        </fieldset>
        {error && <div className="form-error" role="alert" style={{ marginTop: 20 }}>{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={save.isPending} style={{ marginTop: 28 }}>Save profile</button>
      </form>
    </div>
  );
}
