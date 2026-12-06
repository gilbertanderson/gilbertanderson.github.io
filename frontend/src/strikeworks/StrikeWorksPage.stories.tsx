import type { Meta, StoryObj } from '@storybook/react-vite';
import StrikeWorksPage from './StrikeWorksPage';

/** The whole StrikeWorks Studio page, so Playwright checks it in light and dark like every other story. */
const meta: Meta<typeof StrikeWorksPage> = { title: 'Pages/StrikeWorks Studio', component: StrikeWorksPage, parameters: { layout: 'fullscreen' } };
export default meta;
export const Page: StoryObj<typeof StrikeWorksPage> = {};
