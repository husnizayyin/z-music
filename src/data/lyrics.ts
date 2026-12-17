import type { WeatherScene } from '../components/HeroAtmosphere';

export interface LyricLine {
  id: string;
  time: number; // start time in seconds
  endTime: number; // end time in seconds
  text: string;
  section: 'Intro' | 'Verse 1' | 'Pre-Chorus' | 'Chorus' | 'Interlude' | 'Bridge' | 'Chorus II' | 'Outro';
  mood: WeatherScene;
  isInstrumental?: boolean;
  highlight?: boolean;
}

export interface CuratedSnippet {
  id: string;
  label: string;
  section: string;
  timestamp: number;
  lines: string[];
  mood: WeatherScene;
}

export const SONG_META = {
  title: 'Dunia Yang Nanti',
  artist: 'Raim Laode',
  duration: 201,
  youtubeId: 'awWKxGftWh4',
  youtubeUrl: 'https://www.youtube.com/watch?v=awWKxGftWh4',
  closingQuote: 'Maka kudoakan kisah kita satu, di dunia yang nanti.',
};

export const LYRICS_TIMELINE: LyricLine[] = [
  {
    id: 'intro',
    time: 0,
    endTime: 12.6,
    text: 'Dunia Yang Nanti — Raim Laode',
    section: 'Intro',
    mood: 'aurora',
    isInstrumental: true,
  },
  {
    id: 'v1-1',
    time: 12.6,
    endTime: 16.5,
    text: 'Waktu bawa kita',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-2',
    time: 16.5,
    endTime: 20.8,
    text: 'Ke tempat tak terduga',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-3',
    time: 20.8,
    endTime: 24.5,
    text: 'Kau hadir kembali',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-4',
    time: 24.5,
    endTime: 28.7,
    text: 'Menyapa hidupku',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-5',
    time: 28.7,
    endTime: 32.8,
    text: 'Kau ada yang miliki',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-6',
    time: 32.8,
    endTime: 36.8,
    text: 'Ku ada yang punyai',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-7',
    time: 36.8,
    endTime: 39.8,
    text: 'Juga ada rasa yang',
    section: 'Verse 1',
    mood: 'aurora',
  },
  {
    id: 'v1-8',
    time: 39.8,
    endTime: 46.2,
    text: 'Belum sempat terucap',
    section: 'Verse 1',
    mood: 'aurora',
    highlight: true,
  },
  {
    id: 'pc-1',
    time: 46.2,
    endTime: 50.3,
    text: 'Tak banyak inginku',
    section: 'Pre-Chorus',
    mood: 'rain',
  },
  {
    id: 'pc-2',
    time: 50.3,
    endTime: 52.4,
    text: 'Tak banyak inginmu',
    section: 'Pre-Chorus',
    mood: 'rain',
  },
  {
    id: 'pc-3',
    time: 52.4,
    endTime: 57.1,
    text: 'Kita dua hati yang bodoh',
    section: 'Pre-Chorus',
    mood: 'rain',
    highlight: true,
  },
  {
    id: 'pc-4',
    time: 57.1,
    endTime: 64.5,
    text: 'Berjalan pada waktu',
    section: 'Pre-Chorus',
    mood: 'rain',
  },
  {
    id: 'c1-1',
    time: 64.5,
    endTime: 69.1,
    text: 'Itulah kenapa jatuh cinta',
    section: 'Chorus',
    mood: 'rain',
    highlight: true,
  },
  {
    id: 'c1-2',
    time: 69.1,
    endTime: 72.6,
    text: 'Dikatakan jatuh',
    section: 'Chorus',
    mood: 'rain',
  },
  {
    id: 'c1-3',
    time: 72.6,
    endTime: 76.8,
    text: 'Karena sebagaimana kita jatuh',
    section: 'Chorus',
    mood: 'rain',
  },
  {
    id: 'c1-4',
    time: 76.8,
    endTime: 80.8,
    text: 'Kita tidak punya kuasa',
    section: 'Chorus',
    mood: 'rain',
    highlight: true,
  },
  {
    id: 'c1-5',
    time: 80.8,
    endTime: 83.4,
    text: 'Pilih jatuh',
    section: 'Chorus',
    mood: 'rain',
  },
  {
    id: 'c1-6',
    time: 83.4,
    endTime: 89.7,
    text: 'Pada hati yang mana',
    section: 'Chorus',
    mood: 'rain',
    highlight: true,
  },
  {
    id: 'interlude',
    time: 89.7,
    endTime: 103.1,
    text: '— Instrumental Interlude —',
    section: 'Interlude',
    mood: 'snow',
    isInstrumental: true,
  },
  {
    id: 'br-1',
    time: 103.1,
    endTime: 107.2,
    text: 'Mengerti',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'br-2',
    time: 107.2,
    endTime: 111.3,
    text: 'Mengertilah',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'br-3',
    time: 111.3,
    endTime: 115.4,
    text: 'Banyak hal',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'br-4',
    time: 115.4,
    endTime: 119.5,
    text: 'Yang tak kupahami',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'br-5',
    time: 119.5,
    endTime: 125.5,
    text: 'Kendati kau kusuka',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'br-6',
    time: 125.5,
    endTime: 130.4,
    text: 'Kita dua hati yang salah',
    section: 'Bridge',
    mood: 'snow',
    highlight: true,
  },
  {
    id: 'br-7',
    time: 130.4,
    endTime: 137.5,
    text: 'Bodoh pada waktu',
    section: 'Bridge',
    mood: 'snow',
  },
  {
    id: 'c2-1',
    time: 137.5,
    endTime: 142.3,
    text: 'Itulah kenapa jatuh cinta',
    section: 'Chorus II',
    mood: 'rain',
    highlight: true,
  },
  {
    id: 'c2-2',
    time: 142.3,
    endTime: 145.9,
    text: 'Dikatakan jatuh',
    section: 'Chorus II',
    mood: 'rain',
  },
  {
    id: 'c2-3',
    time: 145.9,
    endTime: 149.8,
    text: 'Karena sebagaimana kita jatuh',
    section: 'Chorus II',
    mood: 'rain',
  },
  {
    id: 'c2-4',
    time: 149.8,
    endTime: 154.1,
    text: 'Kita tidak punya kuasa',
    section: 'Chorus II',
    mood: 'rain',
  },
  {
    id: 'c2-5',
    time: 154.1,
    endTime: 156.7,
    text: 'Pilih jatuh',
    section: 'Chorus II',
    mood: 'rain',
  },
  {
    id: 'c2-6',
    time: 156.7,
    endTime: 159.2,
    text: 'Pada hati yang mana',
    section: 'Chorus II',
    mood: 'rain',
  },
  {
    id: 'out-1',
    time: 159.2,
    endTime: 162.8,
    text: 'Mana bisa kutahan',
    section: 'Outro',
    mood: 'godrays',
  },
  {
    id: 'out-2',
    time: 162.8,
    endTime: 166.3,
    text: 'Senyum sederhanamu',
    section: 'Outro',
    mood: 'godrays',
  },
  {
    id: 'out-3',
    time: 166.3,
    endTime: 170.3,
    text: 'Karena tidak bisa kupunyai',
    section: 'Outro',
    mood: 'godrays',
  },
  {
    id: 'out-4',
    time: 170.3,
    endTime: 174.4,
    text: 'Maka kudoakan kisah',
    section: 'Outro',
    mood: 'godrays',
    highlight: true,
  },
  {
    id: 'out-5',
    time: 174.4,
    endTime: 176.9,
    text: 'Kita satu',
    section: 'Outro',
    mood: 'godrays',
    highlight: true,
  },
  {
    id: 'out-6',
    time: 176.9,
    endTime: 184.5,
    text: 'Di dunia yang nanti',
    section: 'Outro',
    mood: 'godrays',
    highlight: true,
  },
  {
    id: 'outro-end',
    time: 184.5,
    endTime: 201,
    text: 'Di dunia yang nanti…',
    section: 'Outro',
    mood: 'godrays',
    isInstrumental: true,
  },
];

export const CURATED_SNIPPETS: CuratedSnippet[] = [
  {
    id: 'snip-1',
    label: '01 · Pertemuan Tak Terduga',
    section: 'Verse 1',
    timestamp: 12.6,
    mood: 'aurora',
    lines: [
      'Waktu bawa kita ke tempat tak terduga',
      'Kau hadir kembali menyapa hidupku',
      'Juga ada rasa yang belum sempat terucap',
    ],
  },
  {
    id: 'snip-2',
    label: '02 · Dua Hati & Waktu',
    section: 'Pre-Chorus',
    timestamp: 46.2,
    mood: 'rain',
    lines: [
      'Tak banyak inginku, tak banyak inginmu',
      'Kita dua hati yang bodoh',
      'Berjalan pada waktu',
    ],
  },
  {
    id: 'snip-3',
    label: '03 · Kenapa Jatuh Cinta',
    section: 'Chorus',
    timestamp: 64.5,
    mood: 'rain',
    lines: [
      'Itulah kenapa jatuh cinta dikatakan jatuh',
      'Kita tidak punya kuasa',
      'Pilih jatuh pada hati yang mana',
    ],
  },
  {
    id: 'snip-4',
    label: '04 · Doa di Dunia Yang Nanti',
    section: 'Outro',
    timestamp: 159.2,
    mood: 'godrays',
    lines: [
      'Mana bisa kutahan senyum sederhanamu',
      'Karena tidak bisa kupunyai',
      'Maka kudoakan kisah kita satu, di dunia yang nanti',
    ],
  },
];

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
