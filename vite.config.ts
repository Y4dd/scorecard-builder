import { defineConfig } from 'vite'
import { pageCopy } from './src/copy/app.ts'

// The data rule (docs/architecture.md): the page may use its own files and send nothing anywhere.
// It is a meta tag because we found no way to set headers on GitHub Pages. Everything not named falls
// back to 'none', except form-action and base-uri, which have no fallback.
const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ')

export default defineConfig({
  // The path of the project's GitHub Pages address.
  base: '/scorecard-builder/',
  // A missing file is a 404 in `vite preview`, as on Pages, instead of the home page.
  appType: 'mpa',
  // Small files would be inlined as data: addresses, which the policy blocks.
  build: { assetsInlineLimit: 0 },
  plugins: [
    {
      name: 'page-copy',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { name: 'description', content: pageCopy.description },
          injectTo: 'head',
        },
        {
          tag: 'noscript',
          children: [{ tag: 'main', children: pageCopy.noScript }],
          injectTo: 'body-prepend',
        },
      ],
    },
    {
      name: 'data-rule',
      // Not in development, where live reload needs a connection.
      apply: 'build',
      transformIndexHtml: () => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ],
    },
  ],
})
