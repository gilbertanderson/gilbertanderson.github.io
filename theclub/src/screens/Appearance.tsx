import React from 'react';
import { useTheme } from '@/theme/ThemeContext';
import { ACCENT_SWATCHES, PRESETS, presetById, themeVars, type Corners, type DisplayFont, type TextSize } from '@/theme/themes';
import { contrast, ensureContrast } from '@/theme/color';
import { Seal } from '@/components/atoms/Seal';
import { Switch, TopBar } from '@/components/ui';

const FONT_LABELS: Record<DisplayFont, string> = { didone: 'Didone', condensed: 'Condensed', sans: 'Plain' };
const CORNER_LABELS: Record<Corners, string> = { square: 'Square', soft: 'Soft', round: 'Round' };
const SIZE_LABELS: Record<TextSize, string> = { default: 'Default', large: 'Large', larger: 'Larger' };

function Segment<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '22px 0 0' }}>
      <legend className="label" style={{ marginBottom: 8 }}>{label}</legend>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Appearance() {
  const { prefs, update, reset } = useTheme();
  const theme = presetById(prefs.themeId);
  const display = prefs.display === 'theme' ? theme.display : prefs.display;
  const corners = prefs.corners === 'theme' ? theme.corners : prefs.corners;
  const accent = prefs.accent ?? theme.primary;
  const shown = ensureContrast(accent, [theme.ground, theme.surface, theme.surface2], 4.5);
  const adjusted = shown.toUpperCase() !== accent.toUpperCase();

  return (
    <div>
      <TopBar back="/profile" title="Appearance" actions={<button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Reset</button>} />
      <div className="page page-narrow" style={{ paddingTop: 20 }}>
        <section className="preview-panel" aria-label="Preview">
          <div className="row" style={{ gap: 14 }}>
            <Seal color="#8C1D25" monogram="GL" size={52} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="script" style={{ fontSize: '1.6rem', color: 'var(--primary)' }}>The Gilded Lift</p>
              <p className="display display-s">The Winter Gala</p>
            </div>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>Black tie at The Driskill, eight o’clock in the evening.</p>
          <div className="btn-row" style={{ marginTop: 14 }}>
            <span className="btn btn-primary btn-sm" aria-hidden="true">Get tickets</span>
            <span className="btn btn-quiet btn-sm" aria-hidden="true">Save for later</span>
            <span className="pill pill-primary">Member</span>
          </div>
        </section>

        <fieldset style={{ border: 0, padding: 0, margin: '28px 0 0' }}>
          <legend className="display display-s" style={{ marginBottom: 12 }}>Theme</legend>
          <div className="theme-grid">
            {PRESETS.map((t) => {
              const v = themeVars({ ...prefs, themeId: t.id, accent: null, display: 'theme', corners: 'theme' });
              return (
                <label key={t.id} className="theme-option">
                  <input type="radio" name="theme" checked={prefs.themeId === t.id} onChange={() => update({ themeId: t.id })} />
                  <span className="theme-swatch" style={{ background: t.ground, color: t.ink }} aria-hidden="true">
                    <span className="sample" style={{ fontFamily: v['--font-display'], fontWeight: Number(v['--display-weight']) }}>Aa</span>
                    <span className="bar">
                      <span className="btn-sample" style={{ background: v['--primary-fill'] }} />
                      <span className="line-sample" style={{ background: t.ink }} />
                    </span>
                  </span>
                  <span className="theme-label">
                    <span className="name" style={{ display: 'block' }}>{t.name}</span>
                    <span className="blurb" style={{ display: 'block' }}>{t.blurb}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: '28px 0 0' }}>
          <legend className="display display-s" style={{ marginBottom: 12 }}>Accent color</legend>
          <div className="swatches" role="radiogroup" aria-label="Accent color">
            <label className="swatch swatch-theme" title={`${theme.name} default`}>
              <input type="radio" name="accent" checked={prefs.accent === null} onChange={() => update({ accent: null })} aria-label={`${theme.name} default`} />
              <span aria-hidden="true">Auto</span>
            </label>
            {ACCENT_SWATCHES.map((c) => (
              <label key={c} className="swatch" style={{ background: c }}>
                <input type="radio" name="accent" checked={prefs.accent?.toUpperCase() === c} onChange={() => update({ accent: c })} aria-label={`Accent ${c}`} />
              </label>
            ))}
            <label className="swatch-custom">
              <input type="color" value={accent} onChange={(e) => update({ accent: e.target.value.toUpperCase() })} aria-label="Custom accent color" />
              Custom
            </label>
          </div>
          <p className="hint" style={{ marginTop: 10 }} aria-live="polite">
            {adjusted
              ? `Shown as ${shown} so text stays readable on this theme (${contrast(shown, theme.ground).toFixed(1)}:1).`
              : `Reads at ${contrast(shown, theme.ground).toFixed(1)}:1 on this theme.`}
          </p>
        </fieldset>

        <Segment<DisplayFont> label="Headline type" value={display} options={(Object.keys(FONT_LABELS) as DisplayFont[]).map((k) => [k, FONT_LABELS[k]])} onChange={(v) => update({ display: v })} />
        <Segment<Corners> label="Corners" value={corners} options={(Object.keys(CORNER_LABELS) as Corners[]).map((k) => [k, CORNER_LABELS[k]])} onChange={(v) => update({ corners: v })} />
        <Segment<TextSize> label="Text size" value={prefs.textSize} options={(Object.keys(SIZE_LABELS) as TextSize[]).map((k) => [k, SIZE_LABELS[k]])} onChange={(v) => update({ textSize: v })} />

        <div style={{ marginTop: 24 }}>
          <Switch id="club-colors" label="Show clubs in their own colors" hint="Club pages, tickets and buttons take on each club’s seal color." checked={prefs.clubColors} onChange={(v) => update({ clubColors: v })} />
          <Switch id="reduce-motion" label="Reduce motion" hint="Turns off the seal press and other animation." checked={prefs.reduceMotion} onChange={(v) => update({ reduceMotion: v })} />
        </div>
        <p className="hint" style={{ marginTop: 16 }}>Saved in this browser. Every combination is checked to keep text at WCAG AA contrast.</p>
      </div>
    </div>
  );
}
