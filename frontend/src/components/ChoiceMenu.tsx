import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import Box from '@mui/material/Box';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import { ArrowDown, Download, FileDown } from './Icons';
import { size } from '../design/tokens';
import { shape } from '../theme';

export type Choice = { label: string; href: string; hint?: string; download?: boolean; external?: boolean };

type Props = {
  label: string;
  choices: Choice[];
  fontSize?: number;
  /** A longer accessible name that begins with the visible label, for pages that repeat the same label. */
  ariaLabel?: string;
  /**
   * 'button' — solid CTA with a download icon (hero).
   * 'nav' — sticky-header control: circular icon-only on phones (matches ThemeToggle), label + document-download icon from md up.
   * 'link' — underlined text control.
   */
  look?: 'link' | 'button' | 'nav';
};

const linkLook = (fontSize?: number) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.75,
  minHeight: size.touch,
  fontFamily: 'inherit',
  fontWeight: 600,
  fontSize: fontSize ?? 'inherit',
  lineHeight: 'inherit',
  textDecorationColor: 'var(--mui-palette-divider)',
  '&:hover': { textDecorationColor: 'currentColor' },
});

const choiceLinkProps = (c: Choice) => ({
  href: c.href,
  ...(c.download ? { download: true } : {}),
  ...(c.external ? { target: '_blank', rel: 'noreferrer' } : {}),
});

/** The menu itself, so something other than the text control (a project's picture, say) can open the same choices. */
export function ChoicePopup({ id, anchor, onClose, choices }: { id: string; anchor: HTMLElement | null; onClose: () => void; choices: Choice[] }) {
  return (
    <Menu id={`${id}-menu`} anchorEl={anchor} open={Boolean(anchor)} onClose={onClose} slotProps={{ list: { 'aria-labelledby': `${id}-button` } }}>
      {choices.map((c) => (
        <MenuItem key={c.href} component="a" {...choiceLinkProps(c)} onClick={onClose} sx={{ minHeight: size.touch, gap: 1.5 }}>
          <span style={{ fontWeight: 600 }}>{c.label}</span>
          {c.hint ? <span style={{ opacity: 0.7, fontSize: 13 }}>{c.hint}</span> : null}
        </MenuItem>
      ))}
    </Menu>
  );
}

/**
 * An underlined text control that opens a small menu of choices, styled like the other
 * text links. With a single choice there is nothing to pick, so it renders a plain link.
 */
export default function ChoiceMenu({ label, choices, fontSize, ariaLabel, look = 'link' }: Props) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  // While the menu is open, MUI lays an invisible backdrop over the page, so the button under the
  // pointer no longer matches :hover. Follow the pointer instead and mark the button while it is over it,
  // so the hover color lasts exactly as long as the pointer is on the button, menu open or not.
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [pointerOver, setPointerOver] = useState(false);
  useEffect(() => {
    if (!open) { setPointerOver(false); return; }
    const over = (x: number, y: number) => {
      const r = buttonRef.current?.getBoundingClientRect();
      return Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
    };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'touch') setPointerOver(over(e.clientX, e.clientY)); };
    window.addEventListener('pointermove', move, true);
    return () => window.removeEventListener('pointermove', move, true);
  }, [open]);
  if (!choices.length) return null;

  const linkProps = choiceLinkProps;

  const menu = <ChoicePopup id={id} anchor={anchor} onClose={() => setAnchor(null)} choices={choices} />;
  const single = choices.length === 1;
  const name = ariaLabel ?? label;
  const triggerProps = single
    ? { component: 'a' as const, ...linkProps(choices[0]), 'aria-label': name }
    : {
        id: `${id}-button`,
        'aria-label': name,
        'aria-haspopup': 'menu' as const,
        'aria-controls': open ? `${id}-menu` : undefined,
        'aria-expanded': open ? ('true' as const) : undefined,
        onClick: (e: MouseEvent<HTMLElement>) => {
          // The click that opens the menu comes from a pointer that is on the button (a keyboard click has no coordinates).
          setPointerOver(e.detail > 0);
          setAnchor(e.currentTarget);
        },
      };

  if (look === 'button') {
    return (
      <>
        <Button
          variant="contained"
          ref={buttonRef}
          data-pointer-over={open && pointerOver ? 'true' : undefined}
          {...triggerProps}
          endIcon={<Download width={18} height={18} />}
          size="large"
        >
          {label}
        </Button>
        {single ? null : menu}
      </>
    );
  }

  if (look === 'nav') {
    return (
      <>
        <Button
          variant="contained"
          ref={buttonRef}
          data-pointer-over={open && pointerOver ? 'true' : undefined}
          {...triggerProps}
          startIcon={<FileDown width={18} height={18} />}
          sx={{
            flex: '0 0 auto',
            minWidth: size.touch,
            width: { xs: size.touch, md: 'auto' },
            height: size.touch,
            px: { xs: 0, md: 2 },
            // Phones: same circular hit area as ThemeToggle / chapter-menu IconButtons. md+: labeled contained button.
            borderRadius: { xs: shape.round, md: shape.sm },
            // Icon-only on phones: drop the start-icon side margins so the glyph centers in the 44px hit target.
            '& .MuiButton-startIcon': { margin: { xs: 0, md: undefined } },
          }}
        >
          <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
            {label}
          </Box>
        </Button>
        {single ? null : menu}
      </>
    );
  }

  if (choices.length === 1) {
    return (
      <MuiLink {...linkProps(choices[0])} aria-label={ariaLabel} underline="always" color="inherit" sx={linkLook(fontSize)}>
        {label}
      </MuiLink>
    );
  }

  return (
    <>
      <MuiLink
        component="button"
        type="button"
        id={`${id}-button`}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-controls={open ? `${id}-menu` : undefined}
        aria-expanded={open ? 'true' : undefined}
        onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)}
        underline="always"
        color="inherit"
        sx={{ ...linkLook(fontSize), cursor: 'pointer' }}
      >
        {label}
        <ArrowDown width={14} height={14} />
      </MuiLink>
      {menu}
    </>
  );
}
