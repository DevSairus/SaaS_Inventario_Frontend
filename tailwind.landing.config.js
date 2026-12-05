import base from './tailwind.config.js';

/** Tailwind del landing: mismo theme que la app, pero solo escanea lo que el landing usa. */
export default {
  ...base,
  content: [
    './src/landing/**/*.{js,jsx}',
    './src/pages/LandingPage.jsx',
    './src/pages/landing/**/*.{js,jsx}',
    './src/components/common/NexaIcon.jsx',
  ],
};
