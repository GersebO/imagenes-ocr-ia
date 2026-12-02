import type { Preview } from '@storybook/nextjs-vite'
import '../src/app/globals.css'
import { DocsPage } from './docs-page'

const preview: Preview = {
  // Una entrada por componente que abre su Docs; las pages usan ['dev', '!autodocs'].
  tags: ['autodocs', '!dev'],
  parameters: {
    nextjs: { appDirectory: true },
    layout: 'centered',
    docs: { page: DocsPage, source: { type: 'dynamic' } },
    jsx: { filterProps: (value: unknown) => typeof value !== 'function' },
    a11y: { test: 'todo' },
    options: {
      storySort: { order: ['Fundamentos', 'Atoms', 'Molecules', 'Organisms', 'Templates', 'Pages'] },
    },
  },
}

export default preview
