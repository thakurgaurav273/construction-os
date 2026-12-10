import { IBM_Plex_Sans, IBM_Plex_Sans_Condensed } from 'next/font/google';

/** Body face: an engineering sans that stays legible in dense tables and long paragraphs. */
export const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--mk-font-sans',
});

/** Headline face: the condensed cut reads like site signage and drawing title blocks. */
export const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ['latin'],
  weight: ['500', '600'],
  display: 'swap',
  variable: '--mk-font-display',
});
