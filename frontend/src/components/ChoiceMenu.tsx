import { useId, useState, type MouseEvent } from 'react';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import { ArrowDown, Download } from './Icons';

export type Choice = { label: string; href: string; hint?: string; download?: boolean; external?: boolean };

type Props = {
  label: string;
  choices: Choice[];
  fontSize?: number;
  /** 'button' renders a solid button with a download icon on the right, for the main call to action. */
  look?: 'link' | 'button';
};

/** The hero's main call to action: a solid, high-contrast button with a download icon. */
export const buttonLook = {
  minHeight: 52,
  px: 3.25,
  fontWeight: 600,
  bgcolor: 'text.primary',
  color: 'background.default',
  // Accent blue on hover only — click/focus/open menu keep the ink fill so it returns to white when the pointer leaves.
  '&:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', opacity: 1 },
  '&:focus, &:active, &[aria-expanded="true"]': { bgcolor: 'text.primary', color: 'background.default', opacity: 1 },
  '&:focus:hover, &:active:hover, &[aria-expanded="true"]:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', opacity: 1 },
  '&.Mui-focusVisible': { outlineColor: 'text.primary' },
} as const;

const linkLook = (fontSize?: number) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.75,
  minHeight: 44,
  fontFamily: 'inherit',
  fontWeight: 600,
  fontSize: fontSize ?? 'inherit',
  lineHeight: 'inherit',
  textDecorationColor: 'var(--mui-palette-divider)',
  textUnderlineOffset: '5px',
  textDecorationThickness: '1.5px',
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
        <MenuItem key={c.href} component="a" {...choiceLinkProps(c)} onClick={onClose} sx={{ minHeight: 44, gap: 1.5 }}>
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
export default function ChoiceMenu({ label, choices, fontSize, look = 'link' }: Props) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  if (!choices.length) return null;

  const linkProps = choiceLinkProps;

  const menu = <ChoicePopup id={id} anchor={anchor} onClose={() => setAnchor(null)} choices={choices} />;

  if (look === 'button') {
    const single = choices.length === 1;
    return (
      <>
        <Button
          variant="contained"
          {...(single
            ? { component: 'a', ...linkProps(choices[0]) }
            : {
                id: `${id}-button`,
                'aria-haspopup': 'menu' as const,
                'aria-controls': open ? `${id}-menu` : undefined,
                'aria-expanded': open ? ('true' as const) : undefined,
                onClick: (e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget),
              })}
          endIcon={<Download width={18} height={18} />}
          sx={buttonLook}
        >
          {label}
        </Button>
        {single ? null : menu}
      </>
    );
  }

  if (choices.length === 1) {
    return (
      <MuiLink {...linkProps(choices[0])} underline="always" color="inherit" sx={linkLook(fontSize)}>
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
