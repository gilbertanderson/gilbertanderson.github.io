import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Headline } from '../components/Profile';
import TextLink from '../components/TextLink';
import ThemeToggle from '../components/ThemeToggle';
import { buttonLook } from '../components/ChoiceMenu';
import { fonts, radius } from '../design/tokens';

const SITE = 'https://gilbertanderson.com';
const CONTACT = `${SITE}/#contact`;

const capabilities = [
  { title: 'Dashboards and data visualization', body: 'React and D3.js dashboards that turn operational data into something people can act on, with reusable chart components and secure CSV and JSON exports that handle 10,000+ rows per request.' },
  { title: 'Mission interfaces', body: 'Interfaces for government and commercial systems in React, Angular, Vue and Next.js, built to Section 508 and WCAG 2.1 AA from the first screen.' },
  { title: 'Prototypes and rapid builds', body: 'A working prototype in weeks, not a slide deck, so a program can see the idea, test it with users and decide what to fund next.' },
  { title: 'Delivery and cloud', body: 'Modular UI architecture and CI/CD pipelines with automated testing and containerized deployments on AWS, GCP and Azure.' },
];

const howWeWork = [
  { title: 'Smaller, focused projects', body: 'We take on the dashboard, interface and prototype work that is too small or too fast for a large prime to staff. Work is scoped as a fixed project or in two-week sprints.' },
  { title: 'You work with the engineer', body: 'The person you talk to is the person who builds it. No account layer, no handoffs between a sales team and a delivery team.' },
  { title: 'We scale with vetted engineers', body: 'When a project needs more hands, we bring on vetted, cleared engineers and designers, and you know who they are before they start.' },
];

const work = [
  { title: 'Embedded engineering for a federal Office of Inspector General', body: 'Deployed and configured an eDiscovery platform for 200+ users, turned investigators’ and auditors’ day-to-day needs into platform changes, and trained 50+ of them on it.' },
  { title: 'Dashboards for federal and commercial programs', body: 'Standardized reusable dashboard components in D3.js, Chart.js and Highcharts across programs, so new views ship faster and look the same.' },
];

const faq = [
  { q: 'How big is StrikeWorks Studio?', a: 'Small on purpose. Gilbert Anderson leads every project and does the engineering, and we bring on vetted engineers and designers when a project needs them. We never present collaborators as staff, and we name them before they start.' },
  { q: 'Do you work with prime contractors?', a: 'Yes. We are set up to support primes and larger consultancies as a focused technical subcontractor on dashboard, interface and prototype work. Ask for our capability statement.' },
  { q: 'Can you support cleared work?', a: 'Our principal is TS/SCI eligible with a CI polygraph. Details are available on request, and anything about a specific program stays in a conversation, not on a website.' },
  { q: 'What does a first project look like?', a: 'Usually a short, fixed-scope piece: one dashboard, one interface rebuild or one prototype. It is the fastest way to see if we work well together.' },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Box component="section" aria-labelledby={`${id}-title`} id={id} sx={{ borderTop: 1, borderColor: 'divider' }}>
      <Box sx={{ maxWidth: 1240, mx: 'auto', px: { xs: 3, sm: 4 }, py: { xs: 5, sm: 7 } }}>
        <Typography id={`${id}-title`} variant="h2" sx={{ mb: 3 }}>{title}</Typography>
        {children}
      </Box>
    </Box>
  );
}

function Cards({ items, min = 260 }: { items: { title: string; body: string }[]; min?: number }) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}>
      {items.map((c) => (
        <Box key={c.title} sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: `${radius.lg}px`, p: 3 }}>
          <Typography variant="h3" component="h3" sx={{ fontSize: 20, mb: 1 }}>{c.title}</Typography>
          <Typography color="text.secondary">{c.body}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/** StrikeWorks Studio, a small cleared technical consultancy. Built from the same tokens and components as the main site. */
export default function StrikeWorksPage() {
  return (
    <Box sx={{ bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh' }}>
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ maxWidth: 1240, mx: 'auto', px: { xs: 3, sm: 4 }, py: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1.5} component="a" href="#top" sx={{ color: 'inherit', textDecoration: 'none', minHeight: 44 }}>
            <Box component="img" src="/strikeworks/logo.jpg" alt="" width={40} height={40} sx={{ borderRadius: `${radius.sm}px`, bgcolor: '#000' }} />
            <Typography component="span" sx={{ fontWeight: 600 }}>StrikeWorks Studio</Typography>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={1}>
            <TextLink href={`${SITE}/`} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>gilbertanderson.com</TextLink>
            <ThemeToggle sx={{ borderColor: 'divider' }} />
          </Stack>
        </Stack>
      </Box>

      <Box component="main" id="top">
        <Box sx={{ maxWidth: 1240, mx: 'auto', px: { xs: 3, sm: 4 }, pt: { xs: 7, sm: 10 }, pb: { xs: 6, sm: 8 } }}>
          <Typography sx={{ fontFamily: fonts.mono, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary', mb: 2 }}>
            A small, cleared technical consultancy
          </Typography>
          <Typography variant="h1" sx={{ fontSize: { xs: 44, sm: 64 }, maxWidth: 900, mb: 3 }}>
            <Headline text="We design and build the dashboards and interfaces missions run on." highlights={['design', 'build']} />
          </Typography>
          <Typography sx={{ fontSize: { xs: 18, sm: 20 }, color: 'text.secondary', maxWidth: 680, mb: 4 }}>
            StrikeWorks Studio takes on the focused dashboard, interface and prototype projects the big primes are too big to move fast on, and we bring on vetted engineers as the work needs them.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
            <Button variant="contained" href={CONTACT} sx={buttonLook}>Start a project</Button>
            <TextLink href="#contracting">For prime contractors</TextLink>
          </Stack>
        </Box>

        <Section id="capabilities" title="What we take on">
          <Cards items={capabilities} />
        </Section>

        <Section id="how" title="How we work">
          <Cards items={howWeWork} />
        </Section>

        <Section id="work" title="Selected work">
          <Cards items={work} min={320} />
          <Typography sx={{ mt: 3 }}>
            Live demos of our recent builds are on <TextLink href={`${SITE}/#work`}>gilbertanderson.com</TextLink>.
          </Typography>
        </Section>

        <Section id="contracting" title="For prime contractors and agencies">
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))' }}>
            {[
              ['NAICS', '541511 Custom Computer Programming Services (primary), 541512 Computer Systems Design Services'],
              ['Principal', 'TS/SCI eligible with CI polygraph, details on request. U.S. Air Force veteran.'],
              ['Standards', 'Section 508 and WCAG 2.1 AA, tested on every build'],
              ['Capability statement', 'Available on request, along with registration details'],
            ].map(([k, v]) => (
              <Box key={k} component="dl" sx={{ m: 0, p: 3, border: 1, borderColor: 'divider', borderRadius: `${radius.lg}px` }}>
                <Typography component="dt" sx={{ fontWeight: 600, mb: 0.5 }}>{k}</Typography>
                <Typography component="dd" color="text.secondary" sx={{ m: 0 }}>{v}</Typography>
              </Box>
            ))}
          </Box>
          <Box sx={{ mt: 3 }}>
            <TextLink href={CONTACT}>Ask for the capability statement</TextLink>
          </Box>
        </Section>

        <Section id="join" title="Work with us">
          <Typography sx={{ maxWidth: 720, mb: 2 }}>
            We bring on cleared engineers and designers project by project. If you build careful, accessible interfaces and want to work on focused projects with a small team, get in touch.
          </Typography>
          <TextLink href={CONTACT}>Introduce yourself</TextLink>
        </Section>

        <Section id="faq" title="Questions">
          <Stack spacing={3} sx={{ maxWidth: 820 }}>
            {faq.map((f) => (
              <Box key={f.q}>
                <Typography variant="h3" component="h3" sx={{ fontSize: 20, mb: 1 }}>{f.q}</Typography>
                <Typography color="text.secondary">{f.a}</Typography>
              </Box>
            ))}
          </Stack>
        </Section>

        <Section id="about" title="About">
          <Typography sx={{ maxWidth: 760 }}>
            StrikeWorks started in 2012 as a New Orleans web development and marketing company. Gilbert Anderson relaunched it in 2020 as StrikeWorks Studio, a technical consultancy for government and commercial teams, drawing on years of building software for defense and intelligence programs. Read more about him at <TextLink href={`${SITE}/`}>gilbertanderson.com</TextLink>.
          </Typography>
        </Section>
      </Box>

      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} sx={{ maxWidth: 1240, mx: 'auto', px: { xs: 3, sm: 4 }, py: 4, color: 'text.secondary' }}>
          <Typography variant="body2">© {new Date().getFullYear()} StrikeWorks Studio</Typography>
          <Typography variant="body2"><TextLink href={CONTACT} sx={{ minHeight: 0 }}>Contact</TextLink></Typography>
        </Stack>
      </Box>
    </Box>
  );
}
