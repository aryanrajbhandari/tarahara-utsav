/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans:  ['var(--font-dm-sans)', 'DM Sans', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        brand: {
          DEFAULT: '#C9A96E',
          dark:    '#A07840',
          light:   '#D4B07A',
        },
        taraharautsav: {
          dark: '#0D0F14',
          bg:   '#F7F5F0',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        'card':  '0 4px 20px rgba(0,0,0,0.06)',
        'card-hover': '0 20px 40px rgba(0,0,0,0.12)',
        'gold':  '0 0 0 3px rgba(201,169,110,0.2)',
      },
    },
  },
  plugins: [],
};
