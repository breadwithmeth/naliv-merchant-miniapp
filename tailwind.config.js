/**
 * Классы ссылаются только на CSS-переменные из src/styles/index.css —
 * тему меняет один файл.
 */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    borderRadius: {
      none: '0',
      sm: 'var(--radius-sm)',
      DEFAULT: 'var(--radius-md)',
      md: 'var(--radius-md)',
      lg: 'var(--radius-lg)',
      full: '9999px',
    },
    extend: {
      colors: {
        bg: token('bg'),
        surface: {
          1: token('surface-1'),
          2: token('surface-2'),
          3: token('surface-3'),
        },
        line: token('line'),
        control: token('control'),
        fg: {
          DEFAULT: token('fg'),
          2: token('fg-2'),
        },
        accent: {
          DEFAULT: token('accent'),
          text: token('accent-text'),
          bg: token('accent-bg'),
        },
        'on-accent': token('on-accent'),
        warn: {
          DEFAULT: token('warn'),
          bg: token('warn-bg'),
        },
        ok: {
          DEFAULT: token('ok'),
          bg: token('ok-bg'),
        },
        bad: {
          DEFAULT: token('bad'),
          bg: token('bad-bg'),
        },
        scrim: token('scrim'),
      },
      fontFamily: {
        sans: ['var(--font-ui)'],
        display: ['var(--font-display)'],
      },
      fontSize: {
        label: ['var(--text-label)', { lineHeight: '1.3', letterSpacing: '0.08em' }],
        small: ['var(--text-small)', { lineHeight: '1.4' }],
        body: ['var(--text-body)', { lineHeight: '1.45' }],
        'body-l': ['var(--text-body-l)', { lineHeight: '1.45' }],
        money: ['var(--text-money)', { lineHeight: '1.05' }],
        kpi: ['var(--text-kpi)', { lineHeight: '1.1' }],
        'kpi-lg': ['var(--text-kpi-lg)', { lineHeight: '1.1' }],
        order: ['var(--text-order)', { lineHeight: '1' }],
        display: ['var(--text-display)', { lineHeight: '1' }],
      },
      spacing: {
        touch: 'var(--touch)',
        field: 'var(--field)',
        action: 'var(--primary-action)',
      },
      minHeight: {
        touch: 'var(--touch)',
        field: 'var(--field)',
        action: 'var(--primary-action)',
      },
      minWidth: {
        touch: 'var(--touch)',
      },
      maxWidth: {
        content: '1280px',
      },
      boxShadow: {
        pop: '0 8px 24px rgb(var(--shadow) / 0.35)',
        none: 'none',
      },
    },
  },
  plugins: [],
};
