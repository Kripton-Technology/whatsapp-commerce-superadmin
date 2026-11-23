/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'tea-green': '#059669',
        'dusty-olive': '#475569',
        'black': '#0f172a',
        'carbon-black': '#ffffff',
        'charcoal-brown': '#e2e8f0',
        'dusty-olive-2': '#64748b',
        'muted-teal': '#64748b',
        'celadon': '#10b981',
        'celadon-2': '#34d399',
        'tea-green-2': '#d1fae5',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'xs': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
      },
    },
  },
  plugins: [],
};
