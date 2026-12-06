import type { Meta, StoryObj } from '@storybook/react-vite';
import TextLink from './TextLink';

/** The underlined text link that replaces outlined buttons across the site. */
const meta: Meta<typeof TextLink> = {
  title: 'Components/TextLink',
  component: TextLink,
  args: { href: '#', children: 'Read more' },
};
export default meta;
type Story = StoryObj<typeof TextLink>;

export const Internal: Story = {};
export const External: Story = { args: { href: 'https://github.com/gilbertanderson', external: true, children: 'GitHub' } };
