import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { Question } from '../client/siteApi';
import { mono } from '../theme';
import Section from './Section';

/** Questions people ask, answered in Gilbert's own words, one per row like the rest of the page. */
export default function Questions({ questions }: { questions: Question[] }) {
  return (
    <Section id="questions" title="In my own words" n="Q&A">
      <Box component="dl" sx={{ m: 0 }}>
        {questions.map((q, i) => (
          <Box
            key={q.question}
            sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 7fr)' }, gap: { xs: 1.5, md: 6 }, py: { xs: 3.5, md: 5 }, borderTop: i ? 1 : 0, borderColor: 'divider' }}
          >
            <Typography component="dt" sx={{ fontFamily: '"Space Grotesk", sans-serif', fontWeight: 600, fontSize: { xs: 22, md: 28 }, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
              <Box component="span" aria-hidden="true" sx={{ display: 'block', mb: 1, fontFamily: mono, fontSize: 12, fontWeight: 500, letterSpacing: '0.06em', color: 'primary.main' }}>
                {String(i + 1).padStart(2, '0')}
              </Box>
              {q.question}
            </Typography>
            <Box component="dd" sx={{ m: 0 }}>
              {q.answer.trim().split(/\n\s*\n/).map((para) => (
                <Typography key={para.slice(0, 32)} sx={{ fontSize: { xs: 16, md: 17 }, lineHeight: 1.7, color: 'text.secondary', '& + &': { mt: 2 } }}>
                  {para.trim()}
                </Typography>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Section>
  );
}
