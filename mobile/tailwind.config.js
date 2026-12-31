/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        emerald: {
          DEFAULT: '#10B981',
          dark: '#059669',
          soft: '#D1FAE5',
        },
        gold: '#F59E0B',
        surface: '#F8FAFC',
      },
    },
  },
  plugins: [],
};
