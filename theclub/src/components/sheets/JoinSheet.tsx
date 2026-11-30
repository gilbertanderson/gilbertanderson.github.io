import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Club } from '@/types';
import { API } from '@/lib/api';
import { Sheet } from '@/components/ui';
import { useToast } from '@/components/atoms/Toast';
import { dues, plural } from '@/lib/format';

export function TierPicker({ club, value, onChange, name }: { club: Club; value: string; onChange: (id: string) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label="Membership tier">
      {club.tiers.map((t) => (
        <label key={t.id} className="tier-option">
          <input type="radio" name={name} value={t.id} checked={value === t.id} onChange={() => onChange(t.id)} />
          <div className="tier-head">
            <span className="tier-name">{t.name}</span>
            <span className="tier-price">{dues(t.price)}</span>
          </div>
          <ul className="perks">
            {t.perks.map((p) => <li key={p}>{p}</li>)}
            <li>{t.guestPasses === 0 ? 'No guests at events' : `Bring ${plural(t.guestPasses, 'guest')} to each event`}</li>
          </ul>
        </label>
      ))}
    </div>
  );
}

export function JoinSheet({ club, onClose, onJoined }: { club: Club; onClose: () => void; onJoined?: () => void }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const apply = club.access === 'application';
  const [tierId, setTierId] = useState(club.tiers[apply ? 0 : club.tiers.length > 1 ? 1 : 0]?.id ?? club.tiers[0].id);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);

  const join = useMutation({
    mutationFn: () => API.joinClub(club.id, tierId, answer),
    onSuccess: () => {
      void qc.invalidateQueries();
      showToast(apply ? 'Application sent' : `Welcome to ${club.name}`);
      onJoined?.();
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <Sheet title={apply ? `Apply to ${club.name}` : `Join ${club.name}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); setError(null); join.mutate(); }} className="stack-16">
        <p className="muted small">
          {apply ? 'The founder reads every application. You’ll hear back in Messages.' : 'Open to everyone. Your member card is ready the moment you join.'}
        </p>
        <TierPicker club={club} value={tierId} onChange={setTierId} name="join-tier" />
        {apply && (
          <div className="field">
            <label className="label" htmlFor="join-answer">{club.joinQuestion}</label>
            <textarea id="join-answer" className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={500} />
          </div>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}
        <p className="hint">Dues are pretend in this demo. Nothing is charged.</p>
        <button className="btn btn-primary btn-block" type="submit" disabled={join.isPending}>
          {join.isPending ? 'One moment…' : apply ? 'Send application' : `Join ${club.name}`}
        </button>
      </form>
    </Sheet>
  );
}
