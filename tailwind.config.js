/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: { short: { raw: '(max-height: 900px)' } },
      fontFamily: {
        display: ['Unbounded', 'system-ui', 'sans-serif'],
        body: ['Sora', 'system-ui', 'sans-serif'],
        serif: ['Fraunces', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        abyss: { 950: '#03060d', 900: '#060b18', 800: '#0b1426', 700: '#12203a' },
        lume: { DEFAULT: '#5cffc8', soft: '#a6ffe3', deep: '#13b88a' },
        plasm: { DEFAULT: '#b77bff', soft: '#d8b8ff' },
        ember: { DEFAULT: '#ff5c7a', soft: '#ff9aae' },
        pollen: { DEFAULT: '#ffd65c' },
        bone: { DEFAULT: '#e6e4ff', dim: '#9a94c4' },
        tide: { DEFAULT: '#0a0618', deep: '#04020b' },
        coral: { DEFAULT: '#3ef0ff', deep: '#14b8d4' },
      },
      keyframes: {
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        pulseGlow: { '0%,100%': { opacity: '0.55' }, '50%': { opacity: '1' } },
        rise: { from: { opacity: '0', transform: 'translateY(14px) scale(.98)' }, to: { opacity: '1', transform: 'none' } },
        pop: { '0%': { transform: 'scale(.6)', opacity: '0' }, '60%': { transform: 'scale(1.08)', opacity: '1' }, '100%': { transform: 'scale(1)' } },
        shimmer: { from: { backgroundPosition: '-200% 0' }, to: { backgroundPosition: '200% 0' } },
        spinSlow: { to: { transform: 'rotate(360deg)' } },
      },
      animation: {
        floaty: 'floaty 4s ease-in-out infinite',
        pulseGlow: 'pulseGlow 2.4s ease-in-out infinite',
        rise: 'rise .45s cubic-bezier(.2,.8,.2,1) both',
        pop: 'pop .5s cubic-bezier(.2,.8,.2,1) both',
        shimmer: 'shimmer 3s linear infinite',
        spinSlow: 'spinSlow 30s linear infinite',
      },
    },
  },
  plugins: [],
};
