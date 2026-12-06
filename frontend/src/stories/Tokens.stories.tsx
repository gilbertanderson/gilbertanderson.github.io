import type { Meta, StoryObj } from '@storybook/react-vite';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import { descriptions, fonts, radius, size, colors } from '../design/tokens';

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
