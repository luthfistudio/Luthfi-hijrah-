export type ProphetArtTheme =
  | 'garden'
  | 'scroll'
  | 'ark'
  | 'wind-dunes'
  | 'canyon-camel'
  | 'kaaba'
  | 'dawn-ridge'
  | 'zamzam-oasis'
  | 'olive-valley'
  | 'stars-tent'
  | 'well-moon'
  | 'healing-rain'
  | 'scale-market'
  | 'parted-sea'
  | 'staff-light'
  | 'fortress-dawn'
  | 'armor-hills'
  | 'palace-arch'
  | 'mountain-mist'
  | 'river-reeds'
  | 'ocean-whale'
  | 'mihrab-lamp'
  | 'stream-dawn'
  | 'white-arch'
  | 'madinah-dawn';

export interface ProphetStory {
  number: number;
  id: string;
  name: string;
  arabicName: string;
  title: string;
  era: string;
  location: string;
  quranRefs: string;
  ululAzmi?: boolean;
  readMinutes: number;
  summary: string;
  story: string[];
  miracles: string[];
  lessons: string[];
  imageUrl?: string;
  artTheme: ProphetArtTheme;
}
