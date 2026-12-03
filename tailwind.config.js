/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#101C2C', 950: '#0A121D', 900: '#101C2C', 800: '#172739', 700: '#1F344C', 600: '#2B4663' },
        pcb: { DEFAULT: '#20C997', 50: '#E8FAF4', 100: '#C7F2E3', 400: '#3DD6A8', 500: '#20C997', 600: '#16A57B', 700: '#0F8060', 900: '#0B3D30' },
        ebl: { DEFAULT: '#2684B2', 50: '#E9F4FA', 100: '#CBE5F2', 500: '#2684B2', 600: '#1F6E95', 700: '#195877' },
        volt: { DEFAULT: '#D9E021', 50: '#FAFBE3', 100: '#F3F5B5', 500: '#D9E021', 600: '#B4BA12', 800: '#6A6E0A' },
        fail: { DEFAULT: '#E5484D', 50: '#FDECEC', 500: '#E5484D', 600: '#C93A3F', 700: '#9F2D31' },
        paper: '#F5F7FA',
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        display: ['"Chakra Petch"', 'Archivo', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(16,28,44,0.04), 0 1px 3px rgba(16,28,44,0.06)',
        lift: '0 8px 24px -8px rgba(16,28,44,0.25)',
      },
      keyframes: {
        flash: { '0%,100%': { backgroundColor: 'transparent' }, '30%': { backgroundColor: 'rgba(217,224,33,0.35)' } },
        'slide-in': { from: { transform: 'translateY(8px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        trace: { from: { strokeDashoffset: 200 }, to: { strokeDashoffset: 0 } },
      },
      animation: {
        flash: 'flash 1.6s ease-in-out 1',
        'slide-in': 'slide-in 160ms ease-out',
      },
    },
  },
  plugins: [],
};
