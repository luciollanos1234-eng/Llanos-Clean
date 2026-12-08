import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--color-brand) / <alpha-value>)',
          dark: 'rgb(var(--color-brand-dark) / <alpha-value>)',
          deeper: 'rgb(var(--color-brand-deeper) / <alpha-value>)',
          soft: 'rgb(var(--color-brand-soft) / <alpha-value>)',
        },
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        strong: 'rgb(var(--color-strong) / <alpha-value>)',
        field: 'rgb(var(--color-field) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        offer: 'rgb(var(--color-offer) / <alpha-value>)',
        wa: {
          DEFAULT: 'rgb(var(--color-wa) / <alpha-value>)',
          off: 'rgb(var(--color-wa-off) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
