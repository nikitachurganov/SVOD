import type { Preview } from '@storybook/react-vite';
import '../src/shared/config/design';
import '../src/shared/config/keyboardFocus';
import '@fontsource-variable/inter';
import '../src/figma-color-tokens.css';
import '../src/brand-tokens.css';
import '../src/index.css';
import '../src/shadcn.css';
import '../src/components/ui/tooltip.css';
import '../src/scrollbars.css';
import '../src/brand-tokens.classic.css';
import '../src/index.classic.css';
import './interface.css';
import { StoryEnvironment } from '../storybook/environment';
import { svodTheme } from './theme';
import { ComponentDocs } from '../storybook/ComponentDocs';

const preview: Preview = {
  globalTypes: {
    docsSample: { name: 'Docs sample' },
    theme: {
      name: 'Theme',
      toolbar: { icon: 'paintbrush', items: [{ value: 'light', title: 'Light' }, { value: 'dark', title: 'Dark' }] },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    controls: { expanded: true },
    docs: { theme: svodTheme, page: ComponentDocs },
    options: { storySort: { order: ['Docs', 'Actions', 'Form', 'Iconography', 'Images', 'Information', 'Layout', 'Navigation', 'Overlays'] } },
  },
  decorators: [
    (Story, { id, globals }) => (
      <StoryEnvironment
        key={id}
        theme={globals.theme === 'dark' ? 'dark' : 'light'}
      >
        {globals.docsSample === 'on' ? <div className="component-docs__frame-preview"><Story /></div> : <Story />}
      </StoryEnvironment>
    ),
  ],
};

export default preview;
