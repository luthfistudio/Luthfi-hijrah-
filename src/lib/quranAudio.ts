export const QURAN_QARI_OPTIONS = [
  { id: '05', name: 'Misyari Rasyid Al-Afasi', slug: 'Misyari-Rasyid-Al-Afasi' },
  { id: '03', name: 'Abdurrahman As-Sudais', slug: 'Abdurrahman-as-Sudais' },
  { id: '06', name: 'Yasser Al-Dosari', slug: 'Yasser-Al-Dosari' },
  { id: '01', name: 'Abdullah Al-Juhany', slug: 'Abdullah-Al-Juhany' },
  { id: '02', name: 'Abdul Muhsin Al-Qasim', slug: 'Abdul-Muhsin-Al-Qasim' },
  { id: '04', name: 'Ibrahim Al-Dossari', slug: 'Ibrahim-Al-Dossari' },
] as const;

export type QuranQariId = (typeof QURAN_QARI_OPTIONS)[number]['id'];

export function getQuranQariOption(qariId: string) {
  return QURAN_QARI_OPTIONS.find((q) => q.id === qariId) || QURAN_QARI_OPTIONS[0];
}

export function getBasmallahAudioUrl(qariSlug: string): string {
  return `https://cdn.equran.id/audio-partial/${qariSlug}/001001.mp3`;
}

export function getAyahAudioUrl(
  surahNumber: number,
  ayahNumber: number,
  qariSlug: string,
  fallbackUrl?: string,
  qariId?: string,
): string {
  if (qariId === '05' && fallbackUrl) {
    return fallbackUrl;
  }
  const paddedSurah = String(surahNumber).padStart(3, '0');
  const paddedAyah = String(ayahNumber).padStart(3, '0');
  return `https://cdn.equran.id/audio-partial/${qariSlug}/${paddedSurah}${paddedAyah}.mp3`;
}
