import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Icon } from '@/components/atoms/Icon';
import { Seal } from '@/components/atoms/Seal';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <Seal color="#8C1D25" monogram="C" size={56} />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Empty({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <p className="title">{title}</p>
      {desc && <p className="desc">{desc}</p>}
      {action}
    </div>
  );
}

/** Sticky bar with a back button for inner screens. */
export function TopBar({ title, back, actions, overPhoto }: { title?: string; back?: string | true; actions?: React.ReactNode; overPhoto?: boolean }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (typeof back === 'string') navigate(back);
    else if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/home');
  };
  return (
    <div className={`topbar${overPhoto ? ' over-photo' : ''}`}>
      {back && (
        <button type="button" className={`icon-btn${overPhoto ? ' on-photo' : ''}`} onClick={goBack} aria-label="Back">
          {Icon.back}
        </button>
      )}
      <div className="topbar-title">{title}</div>
      {actions}
    </div>
  );
}

/** Bottom sheet on phones, centered dialog on wider screens. Traps focus while open. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `sheet-${title.replace(/\W+/g, '-').toLowerCase()}`;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector<HTMLElement>('input, textarea, select, button:not([data-close])');
    (first ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const [a, z] = [items[0], items[items.length - 1]];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="sheet-head">
          <h2 id={titleId} className="display display-m">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" data-close>{Icon.close}</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Switch({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="switch-row">
      <div>
        <label htmlFor={id} className="strong">{label}</label>
        {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      </div>
      <span className="switch">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={hint ? `${id}-hint` : undefined} />
        <span className="track" aria-hidden="true" />
      </span>
    </div>
  );
}
