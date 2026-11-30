import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API, type ClubInput } from '@/lib/api';
import { CATEGORIES, type Tier } from '@/types';
import { useTheme } from '@/theme/ThemeContext';
import { useToast } from '@/components/atoms/Toast';
import { Seal } from '@/components/atoms/Seal';
import { Icon } from '@/components/atoms/Icon';
import { Loading, TopBar } from '@/components/ui';
import { MemberCard } from '@/components/club';

// Wax and ribbon colors that look like club colors: deep, saturated, a few metallics.
const WAX = ['#8C1D25', '#B3262F', '#7A1F4E', '#4B2A6B', '#2D4E9B', '#0E6B82', '#1F6B4F', '#2F5D50', '#8A5A1E', '#2A2420', '#C9A45C', '#E3C99A', '#F2EADB', '#F28C28', '#E4694E', '#4FB6A8'];

const blankTier = (): Tier => ({ id: '', name: '', price: 0, guestPasses: 0, perks: [] });

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '18px 0 0' }}>
      <legend className="label" style={{ marginBottom: 8 }}>{label}</legend>
      <div className="swatches" role="radiogroup" aria-label={label}>
        {WAX.map((c) => (
          <label key={c} className="swatch" style={{ background: c, width: 34, height: 34 }}>
            <input type="radio" name={label} checked={value.toUpperCase() === c} onChange={() => onChange(c)} aria-label={c} />
          </label>
        ))}
        <label className="swatch-custom">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label}, custom`} />
        </label>
      </div>
    </fieldset>
  );
}

export default function ClubEditor() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { clubStyle } = useTheme();
  const existing = useQuery({ queryKey: ['club', id], queryFn: () => API.getClub(id!), enabled: editing });
  const [form, setForm] = useState<ClubInput>({
    name: '', tagline: '', description: '', category: 'Social', city: 'Austin, TX', access: 'open', joinQuestion: '',
    colors: ['#8C1D25', '#C9A45C', '#2A2420'], monogram: '',
    tiers: [{ ...blankTier(), name: 'Member' }],
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = existing.data?.club;
    if (c) setForm({ name: c.name, tagline: c.tagline, description: c.description, category: c.category, city: c.city, access: c.access, joinQuestion: c.joinQuestion ?? '', colors: [...c.colors], monogram: c.monogram, tiers: c.tiers });
  }, [existing.data]);

  // Suggest a monogram from the name until one is typed.
  const [monoTouched, setMonoTouched] = useState(false);
  useEffect(() => {
    if (editing || monoTouched) return;
    const words = form.name.replace(/^the\s+/i, '').split(/\s+/).filter(Boolean);
    setForm((f) => ({ ...f, monogram: words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() }));
  }, [form.name, editing, monoTouched]);

  const save = useMutation({
    mutationFn: () => (editing
      ? API.updateClub(id!, { tagline: form.tagline, description: form.description, colors: form.colors, monogram: form.monogram, access: form.access, joinQuestion: form.joinQuestion })
      : API.createClub(form)),
    onSuccess: (r) => {
      void qc.invalidateQueries();
      showToast(editing ? 'Club saved' : `${r.club.name} is open`);
      navigate(`/clubs/${r.club.id}`, { replace: true });
    },
    onError: (e: Error) => setError(e.message),
  });

  if (editing && existing.isLoading) return <Loading />;
  if (editing && existing.data && !existing.data.canManage) return <div className="page"><TopBar back /><p className="muted">Only the founder and officers can edit this club.</p></div>;

  const set = (k: keyof ClubInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const setColor = (i: number) => (c: string) => setForm({ ...form, colors: form.colors.map((x, j) => (j === i ? c : x)) });
  const setTier = (i: number, patch: Partial<Tier>) => setForm({ ...form, tiers: form.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const monogram = form.monogram || '?';

  return (
    <div>
      <TopBar back title={editing ? 'Edit club' : 'Start a club'} />
      <form className="page page-narrow" style={{ paddingTop: 20 }} onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}>
        <section className="preview-panel" style={{ ...clubStyle(form.colors), display: 'grid', gap: 18 }} aria-label="Preview">
          <div className="row" style={{ gap: 16 }}>
            <Seal color={form.colors[0]} monogram={monogram} size={84} />
            <div style={{ minWidth: 0 }}>
              <p className="display display-m">{form.name || 'Your club'}</p>
              <p className="small muted">{form.tagline || 'A line about what you do together'}</p>
            </div>
          </div>
          <div className="ribbon" />
          <div style={{ maxWidth: 340 }}>
            <MemberCard club={{ name: form.name || 'Your club', colors: form.colors as [string, string, string], monogram, tiers: form.tiers.map((t, i) => ({ ...t, id: t.id || `p${i}` })) }} membership={{ id: 'p', userId: 'p', clubId: 'p', tierId: form.tiers[0]?.id || 'p0', role: 'founder', status: 'active', number: 1, joinedAt: new Date().toISOString() }} user={{ name: 'You' }} />
          </div>
        </section>

        <h2 className="display display-s" style={{ marginTop: 28 }}>The seal</h2>
        <div className="field" style={{ marginTop: 12 }}>
          <label className="label" htmlFor="ce-mono">Monogram</label>
          <input id="ce-mono" className="input" style={{ maxWidth: 120 }} value={form.monogram} maxLength={2} onChange={(e) => { setMonoTouched(true); setForm({ ...form, monogram: e.target.value.toUpperCase() }); }} aria-describedby="ce-mono-hint" />
          <p id="ce-mono-hint" className="hint">One or two letters, pressed into the wax.</p>
        </div>
        <ColorRow label="Wax color" value={form.colors[0]} onChange={setColor(0)} />
        <ColorRow label="Ribbon color" value={form.colors[1]} onChange={setColor(1)} />
        <ColorRow label="Edge color" value={form.colors[2]} onChange={setColor(2)} />

        <h2 className="display display-s" style={{ marginTop: 32 }}>About</h2>
        {!editing && (
          <>
            <div className="field" style={{ marginTop: 12 }}><label className="label" htmlFor="ce-name">Club name</label><input id="ce-name" className="input" value={form.name} onChange={set('name')} /></div>
            <div className="field-row">
              <div className="field">
                <label className="label" htmlFor="ce-cat">Category</label>
                <select id="ce-cat" className="input" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              </div>
              <div className="field"><label className="label" htmlFor="ce-city">City</label><input id="ce-city" className="input" value={form.city} onChange={set('city')} /></div>
            </div>
          </>
        )}
        <div className="field" style={{ marginTop: editing ? 12 : undefined }}><label className="label" htmlFor="ce-tag">Tagline</label><input id="ce-tag" className="input" value={form.tagline} onChange={set('tagline')} maxLength={80} /></div>
        <div className="field"><label className="label" htmlFor="ce-desc">Description</label><textarea id="ce-desc" className="input" value={form.description} onChange={set('description')} maxLength={1000} /></div>

        <h2 className="display display-s" style={{ marginTop: 32 }}>Who can join</h2>
        <div className="segmented" role="radiogroup" aria-label="Who can join" style={{ marginTop: 12 }}>
          <button type="button" role="radio" aria-checked={form.access === 'open'} onClick={() => setForm({ ...form, access: 'open' })}>Anyone</button>
          <button type="button" role="radio" aria-checked={form.access === 'application'} onClick={() => setForm({ ...form, access: 'application' })}>By application</button>
        </div>
        {form.access === 'application' && (
          <div className="field" style={{ marginTop: 14 }}><label className="label" htmlFor="ce-q">Question applicants answer</label><input id="ce-q" className="input" value={form.joinQuestion} onChange={set('joinQuestion')} maxLength={140} /></div>
        )}

        {!editing && (
          <>
            <h2 className="display display-s" style={{ marginTop: 32 }}>Memberships</h2>
            <p className="hint" style={{ marginTop: 4 }}>Tiers set dues, perks and how many guests a member can bring to events. As founder you start on the top tier.</p>
            {form.tiers.map((t, i) => (
              <div key={i} className="tier-option" style={{ marginTop: 12, cursor: 'default' }}>
                <div className="field-row">
                  <div className="field"><label className="label" htmlFor={`t-name-${i}`}>Tier name</label><input id={`t-name-${i}`} className="input" value={t.name} onChange={(e) => setTier(i, { name: e.target.value })} /></div>
                  <div className="field">
                    <label className="label" htmlFor={`t-price-${i}`}>Monthly dues</label>
                    <div className="input-prefix"><span aria-hidden="true">$</span><input id={`t-price-${i}`} className="input" type="number" min={0} max={1000} inputMode="numeric" value={t.price} onChange={(e) => setTier(i, { price: Number(e.target.value) })} /></div>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field"><label className="label" htmlFor={`t-guests-${i}`}>Guests per event</label><input id={`t-guests-${i}`} className="input" type="number" min={0} max={5} inputMode="numeric" value={t.guestPasses} onChange={(e) => setTier(i, { guestPasses: Number(e.target.value) })} /></div>
                  <div className="field"><label className="label" htmlFor={`t-perks-${i}`}>Perks, comma separated</label><input id={`t-perks-${i}`} className="input" value={t.perks.join(', ')} onChange={(e) => setTier(i, { perks: e.target.value.split(',').map((p) => p.trimStart()) })} /></div>
                </div>
                {form.tiers.length > 1 && <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setForm({ ...form, tiers: form.tiers.filter((_, j) => j !== i) })}>Remove tier</button>}
              </div>
            ))}
            {form.tiers.length < 4 && <button type="button" className="btn btn-quiet btn-sm" style={{ marginTop: 12 }} onClick={() => setForm({ ...form, tiers: [...form.tiers, blankTier()] })}>{Icon.plus}Add a tier</button>}
          </>
        )}

        {error && <div className="form-error" role="alert" style={{ marginTop: 20 }}>{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={save.isPending} style={{ marginTop: 28 }}>{editing ? 'Save club' : 'Open the club'}</button>
      </form>
    </div>
  );
}
