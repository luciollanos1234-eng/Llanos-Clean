import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0e2a2b',
        brand: {
          DEFAULT: '#0f766e',
          dark: '#0b5c56',
          deeper: '#063b37',
          soft: '#e3f2ef',
        },
        surface: '#f4f8f7',
        line: '#d9e6e3',
        muted: '#44615f',
        strong: '#2f4d4b',
        field: '#9bb7b3',
        danger: '#8a2c1f',
        offer: '#b45309',
        wa: { DEFAULT: '#0a7a3f', off: '#4f6361' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
