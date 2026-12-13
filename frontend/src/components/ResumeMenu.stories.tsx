import type { Meta, StoryObj } from '@storybook/react-vite';
import ResumeMenu from './ResumeMenu';

/** Resume download control. Sticky nav uses solid/nav; the Profile hero uses the demoted link look. */
const meta: Meta<typeof ResumeMenu> = {
  title: 'Components/ResumeMenu',
  component: ResumeMenu,
  args: { pdf: '/Gilbert_Anderson_Resume.pdf', docx: '/Gilbert_Anderson_Resume.docx', label: 'Resume' },
};
export default meta;
type Story = StoryObj<typeof ResumeMenu>;

/** Solid ink at rest; turns accent blue on hover (Experience / legacy solid CTA surfaces). */
export const Button: Story = { args: { look: 'button' } };
export const Nav: Story = {
  name: 'Nav (circular icon on phones)',
  args: { look: 'nav', ariaLabel: 'Download resume' },
};
/** Profile hero: link-style among the outbound links; sticky nav owns the primary download. */
export const Link: Story = { args: { look: 'link' } };
export const SingleFile: Story = { name: 'Single file (no menu)', args: { look: 'button', docx: null } };
