/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./app/**/*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                brand: {
                    50: '#f0eeff',
                    100: '#e3deff',
                    200: '#c9bcff',
                    300: '#a98fff',
                    400: '#8b5cf6',
                    500: '#6c3cef',
                    600: '#5a28dd',
                    700: '#4a1ebc',
                    800: '#3a1899',
                    900: '#2a1278',
                },
                dark: {
                    900: '#0d0d1a',
                    800: '#13132a',
                    700: '#1a1a3a',
                    600: '#242448',
                    500: '#2e2e5e',
                },
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
            },
            backgroundImage: {
                'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
                'gradient-brand': 'linear-gradient(135deg, #6c3cef 0%, #a855f7 100%)',
            },
            boxShadow: {
                'glow': '0 0 20px rgba(108, 60, 239, 0.3)',
                'glow-sm': '0 0 10px rgba(108, 60, 239, 0.2)',
                'card': '0 4px 24px rgba(0, 0, 0, 0.3)',
            },
            animation: {
                'slide-up': 'slideUp 0.3s ease-out',
                'fade-in': 'fadeIn 0.2s ease-out',
                'pulse-glow': 'pulseGlow 2s infinite',
            },
            keyframes: {
                slideUp: { '0%': { opacity: '0', transform: 'translateY(16px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
                fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
                pulseGlow: { '0%,100%': { boxShadow: '0 0 10px rgba(108,60,239,0.2)' }, '50%': { boxShadow: '0 0 25px rgba(108,60,239,0.5)' } },
            },
        },
    },
    plugins: [],
};
