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
        sans:  ['"DM Sans"', 'var(--font-dm-sans)', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        brand: {
          DEFAULT: '#C5A059',
          dark:    '#9E7B36',
          light:   '#DFBF7A',
        },
        resort: {
          bg:           '#FAF8F5',
          surface:      '#FFFFFF',
          dark:         '#0E0F12',
          darker:       '#08090B',
          card:         '#FFFFFF',
          border:       '#E6E1D8',
          'border-dark': '#23252B',
          text:         '#181716',
          muted:        '#726D64',
          accent:       '#8A1F2D',
          'accent-dark': '#6B1420',
          gold:         '#C5A059',
          'gold-light': '#DDC285',
        },
        krazynepal: {
          dark: '#0E0F12',
          bg:   '#FAF8F5',
        },
        taraharautsav: {
          dark: '#0E0F12',
          bg:   '#FAF8F5',
        },
      },
      borderRadius: {
        'xs': '2px',
        'sm': '4px',
        'md': '6px',
        'lg': '8px',
      },
      letterSpacing: {
        'widest-luxury': '0.22em',
        'tracked': '0.15em',
      },
      boxShadow: {
        'editorial': '0 20px 40px -15px rgba(0,0,0,0.07)',
        'editorial-hover': '0 25px 50px -12px rgba(0,0,0,0.12)',
        'modal': '0 30px 60px -12px rgba(0,0,0,0.25)',
      },
    },
  },
  plugins: [],
};
