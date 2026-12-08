import type { Meta, StoryObj } from '@storybook/react-vite';
import ThemeToggle from './ThemeToggle';

/**
 * The sun and moon switch in the header. It shows the scheme you would switch to, is a 44px
 * square, and its label says what it does ("Switch to dark mode"). Reign's header switch is
 * modelled on this one and should keep the same size, label and focus ring.
 */
const meta: Meta<typeof ThemeToggle> = { title: 'Components/ThemeToggle', component: ThemeToggle };
export default meta;
export const Toggle: StoryObj<typeof ThemeToggle> = {};
