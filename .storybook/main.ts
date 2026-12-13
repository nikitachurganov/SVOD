import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';
import { collectComponents } from '../scripts/storybook-inventory.mjs';
import { collectStories, componentStoryFiles } from '../scripts/storybook-stories.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const figmaTokens = readFileSync(new URL('../src/figma-color-tokens.css', import.meta.url), 'utf8');
const brandTokens = readFileSync(new URL('../src/brand-tokens.css', import.meta.url), 'utf8');
const interfaceStyles = readFileSync(new URL('./interface.css', import.meta.url), 'utf8');
const legacyStories = readFileSync(new URL('./legacy-stories.json', import.meta.url), 'utf8');
const redirectLegacyStory = `<script>
  const storyUrl = new URL(location.href);
  const [, view, oldStory] = (storyUrl.searchParams.get('path') || '').split('/');
  const newStory = ${legacyStories}[oldStory];
  if ((view === 'story' || view === 'docs') && typeof newStory === 'string') {
    storyUrl.searchParams.set('path', '/' + view + '/' + newStory);
    history.replaceState(null, '', storyUrl);
  }
</script>`;
const brandHead = `
  <style>${figmaTokens}\n${brandTokens}</style>
`;

const config: StorybookConfig = {
  framework: {
    name: '@storybook/react-vite',
    options: { builder: { viteConfigPath: fileURLToPath(new URL('../vite.config.ts', import.meta.url)) } },
  },
  stories: componentStoryFiles(root).map((file) => '../storybook/' + file),
  addons: ['@storybook/addon-docs', '@storybook/addon-designs'],
  staticDirs: ['../public'],
  managerHead: (head) => `${head}${redirectLegacyStory}${brandHead}
    <link rel="icon" type="image/svg+xml" href="./brand/logo-icon.svg" />
    <style>${interfaceStyles}</style>
  `,
  previewHead: (head) => `${head}${brandHead}`,
  async viteFinal(config) {
    const stories = collectStories(root);
    return {
      ...config,
      envDir: false,
      plugins: config.plugins?.filter((plugin) => !plugin || !('name' in plugin) || plugin.name !== 'svod-local-backend'),
      define: {
        ...config.define,
        'import.meta.env.VITE_API_URL': JSON.stringify('https://api.storybook.invalid'),
        __SVOD_COMPONENTS__: JSON.stringify(collectComponents(root, stories)),
        __SVOD_STORIES__: JSON.stringify(stories),
      },
    };
  },
};

export default config;
