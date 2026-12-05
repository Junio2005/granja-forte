/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 900: '#174D32', 800: '#1d6140', 600: '#25834B', 100: '#dff1e6', 50: '#f0f8f3' },
        gold: { DEFAULT: '#E6B83F', 600: '#c99a1f', 700: '#7a5a00', 100: '#fbf1d2' },
        fundo: '#f5f5f7', ink: '#1d1d1f', muted: '#6e6e73', hairline: '#e0e0e0',
      },
      fontFamily: { sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Inter Variable"', 'system-ui', 'sans-serif'] },
      borderColor: { DEFAULT: '#e0e0e0' },
    },
  },
  plugins: [],
}
