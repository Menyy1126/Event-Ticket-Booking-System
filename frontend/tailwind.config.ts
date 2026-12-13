/**
 * Tailwind CSS configuration.
 *
 * Maps the design tokens from DESIGN.md §3 to Tailwind's extend section.
 * Components must use these utility classes — never hardcode hex values.
 * (AGENTS.md §5.2; DESIGN.md §3)
 */

import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // ── Color tokens (DESIGN.md §3.1) ─────────────────────────────────────
      colors: {
        // Brand and foundation
        ink: {
          950: '#111827',
          700: '#334155',
          500: '#64748B',
          300: '#E5E7EB',
          100: '#F1F5F9',
        },
        canvas: '#F8F9FC',
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F2F4F7',
        },
        primary: {
          700: '#6C3DF4',
          600: '#5926DD',
          100: '#F0EBFF',
        },
        accent: {
          700: '#F43F75',
          100: '#FFF0F4',
        },
        // Semantic states
        success: {
          700: '#15803D',
          100: '#F0FDF4',
        },
        warning: {
          700: '#D97706',
          100: '#FFFBEB',
        },
        error: {
          700: '#DC2626',
          100: '#FEF2F2',
        },
        info: {
          700: '#175CD3',
          100: '#EFF8FF',
        },
      },

      // ── Typography (DESIGN.md §3.2) ────────────────────────────────────────
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      fontSize: {
        display: ['40px', { lineHeight: '48px', fontWeight: '700' }],
        'heading-xl': ['32px', { lineHeight: '40px', fontWeight: '700' }],
        'heading-lg': ['24px', { lineHeight: '32px', fontWeight: '700' }],
        'heading-md': ['20px', { lineHeight: '28px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
        body: ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        label: ['14px', { lineHeight: '20px', fontWeight: '600' }],
        caption: ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },

      // ── Spacing — 4px base unit (DESIGN.md §3.3) ──────────────────────────
      spacing: {
        1: '4px',
        2: '8px',
        3: '12px',
        4: '16px',
        5: '20px',
        6: '24px',
        8: '32px',
        10: '40px',
        12: '48px',
        16: '64px',
      },

      // ── Border radius (DESIGN.md §3.4) ────────────────────────────────────
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '16px',
        full: '9999px',
      },

      // ── Box shadows (DESIGN.md §3.4) ──────────────────────────────────────
      boxShadow: {
        sm: '0 1px 2px rgba(16,24,40,.05)',
        md: '0 8px 24px rgba(16,24,40,.10)',
      },

      // ── Layout (DESIGN.md §4.1) ────────────────────────────────────────────
      maxWidth: {
        content: '1200px',
      },
    },

    // ── Responsive breakpoints (DESIGN.md §4.3) ───────────────────────────
    screens: {
      mobile: { max: '639px' },
      tablet: { min: '640px', max: '1023px' },
      desktop: '1024px',
      wide: '1280px',
    },
  },
  plugins: [],
};

export default config;
