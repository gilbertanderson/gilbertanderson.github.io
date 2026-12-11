import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import { descriptions, fonts, radius, size, colors, motion } from '../design/tokens';

/** Everything on these pages is read from src/design/tokens.json, never typed in by hand. */
const meta: Meta = { title: 'Foundations/Tokens', parameters: { layout: 'padded' } };
export default meta;
type Story = StoryObj;

function useScheme() {
  const { mode, systemMode } = useColorScheme();
  return (mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light';
}

export const Colors: Story = {
  render: function Render() {
    const scheme = useScheme();
    const tokens = descriptions[scheme];
    return (
      <Box component="section" aria-label={`Color tokens, ${scheme}`} sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {Object.entries(tokens).map(([name, t]) => (
          <Box key={name} component="figure" data-token={name} sx={{ m: 0, border: '1px solid', borderColor: 'divider', borderRadius: `${radius.lg}px`, overflow: 'hidden' }}>
            <Box data-swatch style={{ background: t.$value }} sx={{ height: 72 }} />
            <Box component="figcaption" sx={{ p: 1.5 }}>
              <Typography sx={{ fontWeight: 600 }}>{name}</Typography>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: 13 }}>{t.$value}</Typography>
              <Typography variant="body2" color="text.secondary">{t.$description}</Typography>
            </Box>
          </Box>
        ))}
        <Box component="figure" data-token="chapter-contact" sx={{ m: 0, border: '1px solid', borderColor: 'divider', borderRadius: `${radius.lg}px`, overflow: 'hidden' }}>
          <Box data-swatch style={{ background: colors.chapterContact }} sx={{ height: 72 }} />
          <Box component="figcaption" sx={{ p: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>chapter.contact</Typography>
            <Typography sx={{ fontFamily: fonts.mono, fontSize: 13 }}>{colors.chapterContact}</Typography>
            <Typography variant="body2" color="text.secondary">Decorative only, never text.</Typography>
          </Box>
        </Box>
      </Box>
    );
  },
};

export const Type: Story = {
  render: () => (
    <Box component="section" aria-label="Type scale" sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h1" sx={{ fontSize: 64 }}>Display h1</Typography>
      <Typography variant="h2">Section heading h2</Typography>
      <Typography variant="h3">Card heading h3</Typography>
      <Typography variant="body1">Body text in Inter, the size every paragraph on the site uses.</Typography>
      <Typography variant="body2" color="text.secondary">Secondary text, for captions and hints.</Typography>
      <Typography sx={{ fontFamily: fonts.mono, fontSize: 13 }}>MONO LABEL 0123456789</Typography>
    </Box>
  ),
};

export const ShapeAndSize: Story = {
  name: 'Shape and size',
  render: () => (
    <Box component="section" aria-label="Shape and size" sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      <Box data-token="radius-sm" sx={{ width: 96, height: 96, bgcolor: 'text.primary', borderRadius: `${radius.sm}px` }} />
      <Box data-token="radius-lg" sx={{ width: 96, height: 96, bgcolor: 'text.primary', borderRadius: `${radius.lg}px` }} />
      <Box data-token="size-touch" sx={{ width: size.touch, height: size.touch, border: '2px dashed', borderColor: 'primary.main' }} />
      <Box data-token="size-cta" sx={{ width: 160, height: size.cta, border: '2px dashed', borderColor: 'primary.main' }} />
    </Box>
  ),
};

/** A grid of swatches for a fixed group (the dark band, the chapter hues): the same in light and dark. */
function Swatches({ label, group, prefix }: { label: string; group: Record<string, { $value: string; $description?: string }>; prefix: string }) {
  return (
    <Box component="section" aria-label={label} sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
      {Object.entries(group).map(([name, t]) => (
        <Box key={name} component="figure" data-token={`${prefix}${name}`} sx={{ m: 0, border: '1px solid', borderColor: 'divider', borderRadius: `${radius.lg}px`, overflow: 'hidden' }}>
          <Box data-swatch style={{ background: t.$value }} sx={{ height: 72 }} />
          <Box component="figcaption" sx={{ p: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>{prefix}{name}</Typography>
            <Typography sx={{ fontFamily: fonts.mono, fontSize: 13 }}>{t.$value}</Typography>
            <Typography variant="body2" color="text.secondary">{t.$description}</Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The dark band used for contact sections and footers on every site. It is dark in both schemes. */
export const Inverse: Story = {
  name: 'Inverse band',
  render: () => (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box data-band sx={{ bgcolor: descriptions.inverse.bg.$value, color: descriptions.inverse.ink.$value, p: 4, borderRadius: `${radius.lg}px` }}>
        <Typography sx={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: descriptions.inverse.accent.$value }}>Kicker on the band</Typography>
        <Typography variant="h2" sx={{ mt: 1 }}>
          Looking for a home? <Box component="a" href="#" sx={{ color: descriptions.inverse.warm.$value, textDecoration: 'underline', textUnderlineOffset: '4px' }}>Start here</Box>
        </Typography>
        <Typography sx={{ mt: 1, color: descriptions.inverse.muted.$value }}>Muted text on the band. Links in running text stay underlined, so they never rely on color alone (WCAG 1.4.1).</Typography>
      </Box>
      <Swatches label="Inverse band tokens" group={descriptions.inverse} prefix="inverse." />
    </Box>
  ),
};

/** Chapter and chart hues. Decorative only: never use them for text. */
export const Hues: Story = { render: () => <Swatches label="Hue tokens" group={descriptions.hue} prefix="hue." /> };

/** One easing and a few durations. Everything that moves stops under prefers-reduced-motion. */
export const Motion: Story = {
  render: () => (
    <Box component="section" aria-label="Motion tokens" sx={{ display: 'grid', gap: 1 }}>
      {[['ease', motion.ease], ['fast', `${motion.fast}ms`], ['base', `${motion.base}ms`], ['slow', `${motion.slow}ms`], ['fade', `${motion.fade}ms`], ['rise', `${motion.rise}ms`], ['ambient', `${motion.ambient}ms`], ['stagger', `${motion.stagger}ms`]].map(([k, v]) => (
        <Typography key={k} data-token={`motion-${k}`} sx={{ fontFamily: fonts.mono, fontSize: 14 }}>
          motion.{k}: {v}
        </Typography>
      ))}
    </Box>
  ),
};
