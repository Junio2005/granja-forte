/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          900: 'rgb(var(--color-primary-strong) / <alpha-value>)',
          800: 'rgb(var(--color-primary-hover) / <alpha-value>)',
          600: 'rgb(var(--color-primary) / <alpha-value>)',
          100: 'rgb(var(--color-primary-soft) / <alpha-value>)',
          50: 'rgb(var(--color-primary-faint) / <alpha-value>)',
        },
        gold: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          600: 'rgb(var(--color-accent-hover) / <alpha-value>)',
          700: 'rgb(var(--color-accent-text) / <alpha-value>)',
          100: 'rgb(var(--color-accent-soft) / <alpha-value>)',
        },
        fundo: 'rgb(var(--color-bg) / <alpha-value>)',
        ink: 'rgb(var(--color-text) / <alpha-value>)',
        muted: 'rgb(var(--color-text-muted) / <alpha-value>)',
        hairline: 'rgb(var(--color-border) / <alpha-value>)',
      },
      fontFamily: { sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Inter Variable"', 'system-ui', 'sans-serif'] },
      borderColor: { DEFAULT: 'rgb(var(--color-border) / <alpha-value>)' },
    },
  },
  plugins: [],
}
