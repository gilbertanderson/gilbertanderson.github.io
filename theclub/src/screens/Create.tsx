import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API } from '@/lib/api';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/components/atoms/Toast';
import { Icon } from '@/components/atoms/Icon';
import { Seal } from '@/components/atoms/Seal';
import { Avatar } from '@/components/atoms/Avatar';

export default function Create() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { data: me } = useMe();
  const [photo, setPhoto] = useState('');
  const [body, setBody] = useState('');
  const [where, setWhere] = useState<string>(params.get('club') ?? '');
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const memberships = useQuery({ queryKey: ['my-memberships'], queryFn: () => API.getMyMemberships().then((r) => r.memberships) });
  const active = (memberships.data ?? []).filter((m) => m.membership.status === 'active');
  const officerOf = active.filter((m) => m.membership.role !== 'member');
  const canNotice = !!where && officerOf.some((m) => m.club.id === where);

  const share = useMutation({
    mutationFn: () => API.createPost({ clubId: where || null, body, photo, kind: canNotice && notice ? 'announcement' : 'note' }),
    onSuccess: (r) => {
      void qc.invalidateQueries();
      showToast(r.post.kind === 'announcement' ? 'Club notice shared' : 'Shared');
      navigate(`/posts/${r.post.id}`, { replace: true });
    },
    onError: (e: Error) => setError(e.message),
  });

  const pick = async (file?: File) => {
    if (!file) return;
    setReading(true);
    try {
      setPhoto((await API.uploadPhoto(file, false)).url);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  };

  return (
    <div className="page page-narrow">
      <header className="screen-head">
        <h1 className="display display-l">New post</h1>
      </header>

      <form onSubmit={(e) => { e.preventDefault(); setError(null); share.mutate(); }} style={{ marginTop: 12 }}>
        <label className="photo-drop">
          {photo ? <img src={photo} alt="Your photo, ready to share" /> : (
            <>
              <span style={{ display: 'grid', placeItems: 'center', gap: 8 }}>
                {Icon.image}
                <span className="strong">{reading ? 'Reading photo…' : 'Add a photo'}</span>
                <span className="small">Optional. JPEG, PNG, WebP or GIF.</span>
              </span>
            </>
          )}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pick(e.target.files?.[0])} aria-label={photo ? 'Change photo' : 'Add a photo'} />
        </label>
        {photo && <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setPhoto('')}>Remove photo</button>}

        <div className="field" style={{ marginTop: 20 }}>
          <label className="label" htmlFor="post-caption">{photo ? 'Caption' : 'What’s happening?'}</label>
          <textarea id="post-caption" className="input" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} />
        </div>

        <fieldset className="field" style={{ border: 0, padding: 0, margin: '20px 0 0' }}>
          <legend className="label" style={{ marginBottom: 8 }}>Share to</legend>
          <div className="chips" role="radiogroup">
            <button type="button" role="radio" className="chip" aria-checked={!where} onClick={() => setWhere('')} style={{ paddingLeft: 6 }}>
              <Avatar src={me?.photoUrl} name={me?.name} size={26} />Your profile
            </button>
            {active.map(({ club }) => (
              <button key={club.id} type="button" role="radio" className="chip" aria-checked={where === club.id} onClick={() => setWhere(club.id)} style={{ paddingLeft: 6 }}>
                <Seal color={club.colors[0]} monogram={club.monogram} size={26} />{club.name}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 8 }}>{where ? 'Only club members see posts on a club’s page.' : 'Anyone can see posts on your profile.'}</p>
        </fieldset>

        {canNotice && (
          <label className="check" style={{ marginTop: 16 }}>
            <input type="checkbox" checked={notice} onChange={(e) => setNotice(e.target.checked)} />
            <span><span className="strong">Post as a club notice</span><br /><span className="hint">Notices are visible to everyone who opens the club, members or not.</span></span>
          </label>
        )}

        {error && <div className="form-error" role="alert" style={{ marginTop: 16 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 24 }} disabled={share.isPending || reading || (!photo && !body.trim())}>Share</button>
      </form>

      <section className="section" aria-labelledby="more-h">
        <h2 id="more-h" className="display display-s" style={{ marginBottom: 6 }}>Or make something bigger</h2>
        {officerOf.length > 0 && (
          <Link to={`/events/new${where && officerOf.some((m) => m.club.id === where) ? `?club=${where}` : ''}`} className="person-row" style={{ textDecoration: 'none' }}>
            <span className="icon-btn" aria-hidden="true">{Icon.events}</span>
            <span className="who"><span className="name">Host an event</span><br /><span className="meta">Set ticket types, prices and a guest list</span></span>
          </Link>
        )}
        <Link to="/clubs/new" className="person-row" style={{ textDecoration: 'none' }}>
          <span className="icon-btn" aria-hidden="true">{Icon.plus}</span>
          <span className="who"><span className="name">Start a club</span><br /><span className="meta">Choose its seal, colors and membership tiers</span></span>
        </Link>
      </section>
    </div>
  );
}
