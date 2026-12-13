import type { StoryObj } from '@storybook/react-vite';
import type { ReactElement } from 'react';
import { figmaDesignsFor } from './figma';

type Options = {
  route?: string;
  routePattern?: string;
  routeState?: object;
  guest?: boolean;
  layout?: 'padded' | 'centered' | 'fullscreen';
  figma?: string;
  classic?: boolean;
  accountState?: 'unverified' | 'onboarding' | 'tour';
};

/** Source paths are relative to src, so they also work as catalogue lookup keys. */
export function example(sources: string | string[], render: () => ReactElement, options: Options = {}): StoryObj {
  const { figma, ...parameters } = options;
  const design = figma ? figmaDesignsFor(figma) : [];
  return {
    render,
    parameters: {
      ...parameters,
      sourceFiles: (typeof sources === 'string' ? [sources] : sources).map((source) => 'src/' + source + '.tsx'),
      ...(design.length && { design }),
    },
  };
}
