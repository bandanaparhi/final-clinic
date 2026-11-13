/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: '420px',
      },
      colors: {
        brand: {
          teal: '#087E80',
          'teal-hover': '#06696B',
          'teal-light': '#E8F5F5',
          'teal-border': '#B8E2E3',
        },
        sidebar: {
          bg: '#FFFFFF',
          text: '#475569',
          active: '#087E80',
          activeBg: '#EAF5F5',
        },
        surface: {
          bg: '#F1F5F9',
          card: '#FFFFFF',
          border: '#E2E8F0',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.03)',
      }
    },
  },
  plugins: [],
};
