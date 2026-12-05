import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// Phones crop maskable and Apple icons into their own shapes, so fill the
// padding with the logo's dark color instead of the default white.
const dark = { background: '#14181f' }

export default defineConfig({
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: { ...preset.maskable.resizeOptions, ...dark } },
    apple: { ...preset.apple, resizeOptions: { ...preset.apple.resizeOptions, ...dark } },
  },
  images: ['public/logo.svg'],
})
