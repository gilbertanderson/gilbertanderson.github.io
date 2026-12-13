import 'virtual:nutritionscanner-app.css';
import '../../../frontend/public/nutritionscanner/design/theme.css';
import './design-system.css';

/** Light and dark come from the toolbar; both the app and the shared tokens read data-theme. */
const preview = {
  globalTypes: {
    theme: { description: 'Color scheme', toolbar: { title: 'Theme', items: ['light', 'dark'], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, ctx) => {
      document.documentElement.setAttribute('data-theme', ctx.globals.theme ?? 'light');
      return Story();
    },
  ],
};
export default preview;
