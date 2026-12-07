import type { Meta, StoryObj } from '@storybook/react-vite';
import ResumeMenu from './ResumeMenu';

/** The hero's main call to action. Solid ink at rest and on hover; turns the accent blue when clicked (focused) or while its menu is open. */
const meta: Meta<typeof ResumeMenu> = {
  title: 'Components/ResumeMenu',
  component: ResumeMenu,
  args: { pdf: '/Gilbert_Anderson_Resume.pdf', docx: '/Gilbert_Anderson_Resume.docx', label: 'Resume' },
};
export default meta;
type Story = StoryObj<typeof ResumeMenu>;

export const Button: Story = { args: { look: 'button' } };
export const Link: Story = { args: { look: 'link' } };
export const SingleFile: Story = { name: 'Single file (no menu)', args: { look: 'button', docx: null } };
