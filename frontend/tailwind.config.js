/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0A0A0A',
        surface: '#141414',
        surfaceElevated: '#1D1D1F',
        borderSubtle: '#242426',
        maroon: '#8B001C',
        maroonHover: '#B80025',
        maroonDark: '#4A0012',
        ink: '#FFFFFF',
        inkMuted: '#B3B3B3',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
