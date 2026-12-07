import type { Meta, StoryObj } from '@storybook/react-vite';
import Typography from '@mui/material/Typography';
import { Headline } from './Profile';

/** The hero headline. Highlighted words take the accent color, warm words take the light yellow-orange, the rest stays ink. */
const meta: Meta<typeof Headline> = {
  title: 'Components/Headline',
  component: Headline,
  args: { text: 'I design interfaces and build the software behind them.', highlights: ['design', 'build'], warm: ['interfaces', 'software'] },
  render: (args) => (
    <Typography variant="h1" sx={{ fontSize: { xs: 44, sm: 64 } }}>
      <Headline {...args} />
    </Typography>
  ),
};
export default meta;
type Story = StoryObj<typeof Headline>;

export const Site: Story = {};
export const StrikeWorks: Story = { args: { text: 'We design and build websites and software.', warm: [] } };
