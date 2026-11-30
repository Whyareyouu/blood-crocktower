import localFont from 'next/font/local';

export const golos = localFont({
  src: './golos-text.ttf',
  variable: '--font-golos',
  weight: '400 900',
  display: 'swap',
  fallback: ['Segoe UI', 'Arial', 'sans-serif'],
});

export const cormorant = localFont({
  src: './cormorant-garamond.ttf',
  variable: '--font-cormorant',
  weight: '300 700',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});
