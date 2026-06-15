/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      screens: {
        xs: '480px',
      },
      colors: {
        brand: {
          50:  '#E1F5EE',
          100: '#C3EBD8',
          200: '#9FE1CB',
          300: '#5DCAA5',
          400: '#2DB88A',
          500: '#1D9E75',
          600: '#0F6E56',   // primary
          700: '#0a4f3e',
          800: '#0a2a1a',   // sidebar dark
          900: '#051510',
        },
        neutral: {
          50:  '#FAFAF8',
          100: '#F7F6F1',
          200: '#F1EFE8',
          300: '#E8E8E4',
          400: '#B4B2A9',
          500: '#888780',
          600: '#5F5E5A',
          700: '#444440',
          800: '#2C2C2A',
          900: '#1a1a18',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl:  '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        'card-hover': '0 8px 24px rgba(0,0,0,0.10)',
        modal: '0 24px 48px rgba(0,0,0,0.18)',
      },
    },
  },
  plugins: [],
};
