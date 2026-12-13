import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { HowBuilt as HowBuiltData } from '../client/siteApi';
import Section from './Section';
import TextLink from './TextLink';
import { shape } from '../theme';

/**
 * A short silent tour of the site. It never autoplays and only loads when someone presses play,
 * so the 5 MB file costs nothing for visitors who scroll past it.
 */
function Tour({ src, poster, caption }: { src: string; poster?: string | null; caption: string }) {
  return (
    <Box component="figure" sx={{ m: 0 }}>
      <Box
        component="video"
        src={src}
        poster={poster ?? undefined}
        controls
        muted
        playsInline
        preload="none"
        aria-label={caption || 'Tour of this site'}
        width={1920}
        height={1080}
        sx={{ display: 'block', width: 1, height: 'auto', aspectRatio: '16 / 9', borderRadius: shape.lg, border: 1, borderColor: 'divider', bgcolor: 'common.black' }}
      />
      {caption ? (
        <Typography component="figcaption" sx={{ mt: 1.25, fontSize: 14, color: 'text.secondary', textWrap: 'pretty' }}>
          {caption}
        </Typography>
      ) : null}
    </Box>
  );
}

export default function HowBuilt({ data, repo }: { data: HowBuiltData; repo?: string }) {
  return (
    <Section id="built" title={data.heading} n="Behind the scenes">
      <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
        {data.blurb ? <Typography sx={{ fontSize: 20, textWrap: 'pretty' }}>{data.blurb}</Typography> : null}
        {data.video ? <Tour src={data.video} poster={data.video_poster} caption={data.video_caption ?? ''} /> : null}
        <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {data.points.map((p) => <li key={p}>{p}</li>)}
        </Box>
        {repo ? <TextLink href={repo} external sx={{ alignSelf: 'flex-start' }}>View the source</TextLink> : null}
      </Stack>
    </Section>
  );
}
