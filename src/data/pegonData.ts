export interface PegonSpecialLetter {
  id: string;
  arabic: string;
  forms: {
    isolated: string;
    initial: string;
    medial: string;
    final: string;
  };
  latin: string;
  name: string;
  baseLetterNote: string;
  exampleArabic: string;
  exampleGundul: string;
  exampleLatin: string;
  exampleMeaning: string;
  tip: string;
}

export interface PegonBaseMapping {
  latin: string;
  arabic: string;
  note: string;
}

export interface PegonVowelRule {
  id: string;
  vowel: string;
  title: string;
  symbol: string;
  rule: string;
  exampleHarakat: string;
  exampleGundul: string;
  exampleLatin: string;
  exampleMeaning: string;
}

export interface PegonReadingItem {
  id: string;
  harakat: string;
  gundul: string;
  latin: string;
  meaning: string;
  note?: string;
}

export interface PegonReadingLevel {
  id: string;
  level: number;
  title: string;
  subtitle: string;
  items: PegonReadingItem[];
}

export const PEGON_SPECIAL_LETTERS: PegonSpecialLetter[] = [
  {
    id: 'ca',
    arabic: 'چ',
    forms: { isolated: 'چ', initial: 'چـ', medial: 'ـچـ', final: 'ـچ' },
    latin: 'c',
    name: 'Ca',
    baseLetterNote: 'Dari huruf Jim (ج) dengan 3 titik di bawah.',
    exampleArabic: 'بَچَا',
    exampleGundul: 'بچا',
    exampleLatin: 'baca',
    exampleMeaning: 'Membaca',
    tip: 'Jangan tertukar dengan Jim (ج) yang hanya memiliki 1 titik di bawah.',
  },
  {
    id: 'nga',
    arabic: 'ڠ',
    forms: { isolated: 'ڠ', initial: 'ڠـ', medial: 'ـڠـ', final: 'ـڠ' },
    latin: 'ng',
    name: 'Nga',
    baseLetterNote: "Dari huruf 'Ain (ع) dengan 3 titik di atas.",
    exampleArabic: 'ڠَاجِي',
    exampleGundul: 'ڠاجي',
    exampleLatin: 'ngaji',
    exampleMeaning: 'Mengaji / belajar agama',
    tip: 'Sering dipakai di awal, tengah, dan akhir kata bahasa Indonesia maupun Jawa (seperti "ing", "orang", "tengah").',
  },
  {
    id: 'ga',
    arabic: 'ڮ',
    forms: { isolated: 'ڮ', initial: 'ڮـ', medial: 'ـڮـ', final: 'ـڮ' },
    latin: 'g',
    name: 'Ga',
    baseLetterNote: 'Dari huruf Kaf (ك) dengan 3 titik di bawah (di sebagian kitab ditulis ݢ dengan 1 titik di atas).',
    exampleArabic: 'ڮُرُو',
    exampleGundul: 'ڮورو',
    exampleLatin: 'guru',
    exampleMeaning: 'Pengajar / guru',
    tip: 'Saat membaca kitab lama, kenali variasi bentuk Kaf bertitik agar langsung terbaca bunyi "G".',
  },
  {
    id: 'nya',
    arabic: 'ڽ',
    forms: { isolated: 'ڽ', initial: 'ڽـ', medial: 'ـڽـ', final: 'ـڽ' },
    latin: 'ny',
    name: 'Nya',
    baseLetterNote: 'Dari huruf Nun (ن) dengan 3 titik di atas.',
    exampleArabic: 'ڽَاتَا',
    exampleGundul: 'ڽاتا',
    exampleLatin: 'nyata',
    exampleMeaning: 'Jelas / terbukti',
    tip: 'Bedakan dengan Tsa (ث) dari posisinya: Nya di akhir/berdiri berbentuk mangkuk Nun bertitik 3.',
  },
  {
    id: 'pa',
    arabic: 'ڤ',
    forms: { isolated: 'ڤ', initial: 'ڤـ', medial: 'ـڤـ', final: 'ـڤ' },
    latin: 'p',
    name: 'Pa',
    baseLetterNote: 'Dari huruf Fa (ف) dengan 3 titik di atas.',
    exampleArabic: 'ڤَاهَم',
    exampleGundul: 'ڤاهم',
    exampleLatin: 'paham',
    exampleMeaning: 'Mengerti',
    tip: 'Huruf Fa (ف) bertitik 1 untuk bunyi "F", sedangkan Pa (ڤ) bertitik 3 untuk bunyi "P".',
  },
];

export const PEGON_BASE_MAPPINGS: PegonBaseMapping[] = [
  { latin: 'B', arabic: 'ب', note: 'Ba' },
  { latin: 'C', arabic: 'چ', note: 'Ca (khusus)' },
  { latin: 'D', arabic: 'د', note: 'Dal' },
  { latin: 'Dh', arabic: 'ض / دّ', note: 'Dha Jawa' },
  { latin: 'F / V', arabic: 'ف', note: 'Fa (serapan)' },
  { latin: 'G', arabic: 'ڮ', note: 'Ga (khusus)' },
  { latin: 'H', arabic: 'ه / ح', note: 'Ha / Ha kecil' },
  { latin: 'J', arabic: 'ج', note: 'Jim' },
  { latin: 'K', arabic: 'ك / ق', note: 'Kaf / Qaf' },
  { latin: 'Kh', arabic: 'خ', note: 'Kha' },
  { latin: 'L', arabic: 'ل', note: 'Lam' },
  { latin: 'M', arabic: 'م', note: 'Mim' },
  { latin: 'N', arabic: 'ن', note: 'Nun' },
  { latin: 'Ng', arabic: 'ڠ', note: 'Nga (khusus)' },
  { latin: 'Ny', arabic: 'ڽ', note: 'Nya (khusus)' },
  { latin: 'P', arabic: 'ڤ', note: 'Pa (khusus)' },
  { latin: 'R', arabic: 'ر', note: 'Ra' },
  { latin: 'S', arabic: 'س / ص', note: 'Sin / Shad' },
  { latin: 'Sy', arabic: 'ش', note: 'Syin' },
  { latin: 'T', arabic: 'ت', note: 'Ta' },
  { latin: 'Th', arabic: 'ط', note: 'Tha Jawa' },
  { latin: 'W', arabic: 'و', note: 'Waw' },
  { latin: 'Y', arabic: 'ي', note: 'Ya' },
  { latin: 'Z', arabic: 'ز', note: 'Zai' },
];

export const PEGON_VOWEL_RULES: PegonVowelRule[] = [
  {
    id: 'v-a',
    vowel: 'A',
    title: 'Vokal A (Saksi Alif)',
    symbol: 'ـَا',
    rule: 'Fathah diikuti Alif (ا) pada suku kata terbuka. Di Pegon gundul, Alif membantu pembaca langsung mengenal bunyi "a".',
    exampleHarakat: 'سَايَا',
    exampleGundul: 'سايا',
    exampleLatin: 'saya',
    exampleMeaning: 'Kata ganti orang pertama',
  },
  {
    id: 'v-i',
    vowel: 'I',
    title: 'Vokal I (Saksi Ya)',
    symbol: 'ـِي',
    rule: 'Kasrah diikuti Ya (ي). Pada awal kata ditulis dengan Alif + Ya (إِيـ / ايـ).',
    exampleHarakat: 'إِيمَان',
    exampleGundul: 'ايمان',
    exampleLatin: 'iman',
    exampleMeaning: 'Keyakinan di dalam hati',
  },
  {
    id: 'v-u',
    vowel: 'U',
    title: 'Vokal U (Saksi Waw)',
    symbol: 'ـُو',
    rule: 'Dhammah diikuti Waw (و). Pada awal kata ditulis Alif + Waw (أُو / او).',
    exampleHarakat: 'بُوكُو',
    exampleGundul: 'بوكو',
    exampleLatin: 'buku',
    exampleMeaning: 'Lembaran bacaan / kitab',
  },
  {
    id: 'v-e-pepet',
    vowel: 'Ê (Pepet)',
    title: 'Vokal Ê Pepet (seperti "kelas")',
    symbol: 'ـٓ',
    rule: 'Di kitab Pegon klasik memakai tanda gelombang (pepet) di atas huruf. Pada Pegon gundul sering dikosongkan dan dibaca sesuai konteks.',
    exampleHarakat: 'بٓنٓر',
    exampleGundul: 'بنر',
    exampleLatin: 'bener',
    exampleMeaning: 'Benar (tidak salah)',
  },
  {
    id: 'v-e-taling',
    vowel: 'É (Taling)',
    title: 'Vokal É Taling (seperti "sate / sore")',
    symbol: 'ـَي / ـْي',
    rule: 'Bunyi "é" terang biasanya memakai saksi Ya (ي) sesudah huruf konsonan agar beda dengan pepet.',
    exampleHarakat: 'سُورِي',
    exampleGundul: 'سوري',
    exampleLatin: 'sore',
    exampleMeaning: 'Waktu menjelang petang',
  },
  {
    id: 'v-o',
    vowel: 'O',
    title: 'Vokal O (Saksi Waw)',
    symbol: 'ـُو / ـَو',
    rule: 'Sama seperti "u", bunyi "o" sering memakai saksi Waw (و). Pembaca membedakan "u" dan "o" dari kosakata sehari-hari.',
    exampleHarakat: 'تُوكُو',
    exampleGundul: 'توكو',
    exampleLatin: 'toko',
    exampleMeaning: 'Tempat berjualan / warung',
  },
  {
    id: 'v-sukun',
    vowel: 'Mati',
    title: 'Huruf Mati (Sukun)',
    symbol: 'ـْ',
    rule: 'Konsonan tanpa vokal diberi sukun (ـْ) di Pegon berharakat, atau dibiarkan tanpa saksi (ا/ي/و) di Pegon gundul.',
    exampleHarakat: 'سَنْتْرِي',
    exampleGundul: 'سنتري',
    exampleLatin: 'santri',
    exampleMeaning: 'Pelajar pesantren / penuntut ilmu',
  },
];

export const PEGON_READING_LEVELS: PegonReadingLevel[] = [
  {
    id: 'lvl-1',
    level: 1,
    title: 'Tingkat 1: Kata Dasar Huruf Khusus',
    subtitle: 'Membiasakan mata mengenali huruf Ca (چ), Nga (ڠ), Ga (ڮ), Nya (ڽ), dan Pa (ڤ).',
    items: [
      {
        id: 'p1-1',
        harakat: 'بَچَا',
        gundul: 'بچا',
        latin: 'baca',
        meaning: 'Membaca tulisan atau kitab',
        note: 'Perhatikan huruf Ca (چ) bertitik tiga di bawah.',
      },
      {
        id: 'p1-2',
        harakat: 'ڠَاجِي',
        gundul: 'ڠاجي',
        latin: 'ngaji',
        meaning: 'Belajar membaca Al-Qur’an dan ilmu agama',
        note: 'Diawali Nga (ڠ) bertitik tiga di atas.',
      },
      {
        id: 'p1-3',
        harakat: 'ڮُرُو',
        gundul: 'ڮورو',
        latin: 'guru',
        meaning: 'Orang yang mengajar kebaikan dan ilmu',
        note: 'Huruf Ga (ڮ) memakai 3 titik di bawah.',
      },
      {
        id: 'p1-4',
        harakat: 'ڽَاتَا',
        gundul: 'ڽاتا',
        latin: 'nyata',
        meaning: 'Terbukti dan benar adanya',
        note: 'Nya (ڽ) berbentuk seperti Nun bertitik tiga.',
      },
      {
        id: 'p1-5',
        harakat: 'ڤَاڮِي',
        gundul: 'ڤاڮي',
        latin: 'pagi',
        meaning: 'Waktu awal hari setelah fajar',
        note: 'Gabungan dua huruf khusus: Pa (ڤ) dan Ga (ڮ).',
      },
      {
        id: 'p1-6',
        harakat: 'بُوڠَا',
        gundul: 'بوڠا',
        latin: 'bunga',
        meaning: 'Tumbuhan indah yang mekar dan harum',
        note: 'Nga (ڠ) berada di tengah kata.',
      },
    ],
  },
  {
    id: 'lvl-2',
    level: 2,
    title: 'Tingkat 2: Kosakata Sehari-hari',
    subtitle: 'Latihan membaca kata benda dan aktivitas harian yang akrab di telinga.',
    items: [
      {
        id: 'p2-1',
        harakat: 'إِبُو',
        gundul: 'ايبو',
        latin: 'ibu',
        meaning: 'Orang tua perempuan',
        note: 'Alif + Ya di awal dibaca "i".',
      },
      {
        id: 'p2-2',
        harakat: 'بَاڤَاك',
        gundul: 'باڤاك',
        latin: 'bapak',
        meaning: 'Orang tua laki-laki',
        note: 'Di akhir kata bunyi "k" ditulis dengan Kaf (ك).',
      },
      {
        id: 'p2-3',
        harakat: 'رُومَه',
        gundul: 'رومه',
        latin: 'rumah',
        meaning: 'Tempat tinggal keluarga',
        note: 'Diakhiri huruf Ha (ه).',
      },
      {
        id: 'p2-4',
        harakat: 'سِكُولَه',
        gundul: 'سكوله',
        latin: 'sekolah',
        meaning: 'Tempat belajar dan menuntut ilmu',
        note: 'Pada Pegon gundul, suku kata "se" tanpa saksi Ya.',
      },
      {
        id: 'p2-5',
        harakat: 'مَاكَان',
        gundul: 'ماكان',
        latin: 'makan',
        meaning: 'Menyantap makanan',
        note: 'Huruf saksi Alif membantu membedakan bunyi "a".',
      },
      {
        id: 'p2-6',
        harakat: 'مِينُوم',
        gundul: 'مينوم',
        latin: 'minum',
        meaning: 'Meneguk air atau minuman',
        note: 'Perpaduan saksi Ya (i) dan Waw (u).',
      },
    ],
  },
  {
    id: 'lvl-3',
    level: 3,
    title: 'Tingkat 3: Istilah Ibadah & Pesantren',
    subtitle: 'Kata-kata islami yang sering ditulis ulang dalam catatan ngaji dan kitab Pegon.',
    items: [
      {
        id: 'p3-1',
        harakat: 'صَلَات',
        gundul: 'صلات',
        latin: 'salat',
        meaning: 'Ibadah wajib lima waktu menghadap Allah',
        note: 'Mempertahankan ejaan serapan Arab (ص).',
      },
      {
        id: 'p3-2',
        harakat: 'ڤُوَاسَا',
        gundul: 'ڤواسا',
        latin: 'puasa',
        meaning: 'Menahan diri dari makan, minum, dan hal membatalkan dari fajar hingga magrib',
        note: 'Menggunakan Pa (ڤ) karena berasal dari pelafalan lokal "puasa".',
      },
      {
        id: 'p3-3',
        harakat: 'صَبَار',
        gundul: 'صبار',
        latin: 'sabar',
        meaning: 'Menahan diri dan tetap tenang dalam menghadapi ujian',
      },
      {
        id: 'p3-4',
        harakat: 'إِخْلَاص',
        gundul: 'اخلاص',
        latin: 'ikhlas',
        meaning: 'Beramal dengan tulus semata-mata karena Allah',
      },
      {
        id: 'p3-5',
        harakat: 'سَنْتْرِي',
        gundul: 'سنتري',
        latin: 'santri',
        meaning: 'Murid yang belajar ilmu agama di pesantren',
        note: 'Tiga huruf konsonan berurutan (نْ تْ رِ) biasa dijumpai di tulisan gundul.',
      },
      {
        id: 'p3-6',
        harakat: 'كِيَايِي',
        gundul: 'كيايي',
        latin: 'kiai',
        meaning: 'Guru besar atau ulama pengasuh pesantren',
      },
    ],
  },
  {
    id: 'lvl-4',
    level: 4,
    title: 'Tingkat 4: Kalimat & Makna Kitab (Utawi–Iku)',
    subtitle: 'Belajar membaca kalimat pendek dan istilah makna gandul khas pesantren Jawa.',
    items: [
      {
        id: 'p4-1',
        harakat: 'أُتَوِي',
        gundul: 'اوتوي',
        latin: 'utawi',
        meaning: 'Bermula / adapun — penanda subjek (mubtada’) dalam makna kitab',
        note: 'Simbol klasik makna gandul pesantren, sering disingkat huruf Mim (م).',
      },
      {
        id: 'p4-2',
        harakat: 'إِكُو',
        gundul: 'ايكو',
        latin: 'iku',
        meaning: 'Itu / ialah — penanda predikat (khabar) dalam makna kitab',
        note: 'Biasanya disingkat huruf Kha (خ) di bawah teks Arab.',
      },
      {
        id: 'p4-3',
        harakat: 'سَڤَا',
        gundul: 'سڤا',
        latin: 'sapa',
        meaning: 'Siapa — penanda pelaku (fa’il) dalam makna kitab',
        note: 'Sering disingkat huruf Fa (ف) di samping kata kerja.',
      },
      {
        id: 'p4-4',
        harakat: 'أُتَوِي إِيمَان إِكُو نُور',
        gundul: 'اوتوي ايمان ايكو نور',
        latin: 'utawi iman iku nur',
        meaning: 'Adapun iman itu adalah cahaya',
        note: 'Contoh pola kalimat makna kitab paling dasar: Utawi + Subjek + Iku + Predikat.',
      },
      {
        id: 'p4-5',
        harakat: 'سَڤَا ڠَاجِي بَاكَال مَڠٓرْتِي',
        gundul: 'سڤا ڠاجي باكال مڠرتي',
        latin: 'sapa ngaji bakal mangerti',
        meaning: 'Siapa yang mau mengaji akan mengerti',
        note: 'Coba matikan harakat untuk menguji kelancaran membaca gundul.',
      },
      {
        id: 'p4-6',
        harakat: 'أَيُو ڠَاجِي سَتِيَاڤ سُورِي',
        gundul: 'ايو ڠاجي ستياڤ سوري',
        latin: 'ayo ngaji setiap sore',
        meaning: 'Ayo belajar mengaji setiap sore',
        note: 'Kalimat bahasa Indonesia sehari-hari dalam tulisan Pegon.',
      },
    ],
  },
];

const DIGRAPH_MAP: Array<[string, string]> = [
  ['ng', 'ڠ'],
  ['ny', 'ڽ'],
  ['sy', 'ش'],
  ['kh', 'خ'],
  ['dh', 'ض'],
  ['th', 'ط'],
  ['sh', 'ص'],
];

const CHAR_MAP: Record<string, string> = {
  a: 'ا',
  b: 'ب',
  c: 'چ',
  d: 'د',
  e: 'ي',
  f: 'ف',
  g: 'ڮ',
  h: 'ه',
  i: 'ي',
  j: 'ج',
  k: 'ك',
  l: 'ل',
  m: 'م',
  n: 'ن',
  o: 'و',
  p: 'ڤ',
  q: 'ق',
  r: 'ر',
  s: 'س',
  t: 'ت',
  u: 'و',
  v: 'ف',
  w: 'و',
  x: 'كس',
  y: 'ي',
  z: 'ز',
};

function convertWordToPegon(word: string, withSaksi: boolean): string {
  const clean = word.toLowerCase();
  if (!clean) return '';

  let result = '';
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];

    // Check initial vowel so it gets Alif carrier
    if (i === 0 && (ch === 'a' || ch === 'i' || ch === 'u' || ch === 'e' || ch === 'o')) {
      if (ch === 'a') result += withSaksi ? 'أَ' : 'ا';
      else if (ch === 'i' || ch === 'e') result += withSaksi ? 'إِي' : 'اي';
      else result += withSaksi ? 'أُو' : 'او';
      i += 1;
      continue;
    }

    // Check 2-letter digraphs first
    const pair = clean.slice(i, i + 2);
    const digraph = DIGRAPH_MAP.find(([lat]) => lat === pair);
    if (digraph) {
      result += digraph[1];
      i += 2;
      continue;
    }

    if (ch === 'ê') {
      result += withSaksi ? 'ٓ' : '';
      i += 1;
      continue;
    }

    // Keep simple vowel saksi inside words
    if (ch === 'a') {
      result += withSaksi ? 'َا' : 'ا';
    } else if (ch === 'i') {
      result += withSaksi ? 'ِي' : 'ي';
    } else if (ch === 'u' || ch === 'o') {
      result += withSaksi ? 'ُو' : 'و';
    } else if (ch === 'e') {
      result += withSaksi ? 'َي' : 'ي';
    } else if (CHAR_MAP[ch]) {
      result += CHAR_MAP[ch];
    } else {
      result += ch;
    }

    i += 1;
  }

  return result;
}

export function transliterateLatinToPegon(input: string, withSaksi = false): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/(\s+)/)
    .map((part) => (/^\s+$/.test(part) ? part : convertWordToPegon(part, withSaksi)))
    .join('');
}

export type PegonConverterMode = 'gundul-murni' | 'gundul' | 'berharakat';

function convertWordToPureGundul(word: string): string {
  const clean = word.toLowerCase();
  if (!clean) return '';

  let result = '';
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];

    // Keep initial Alif carrier for words starting with a vowel
    if (i === 0 && (ch === 'a' || ch === 'i' || ch === 'u' || ch === 'e' || ch === 'o' || ch === 'ê')) {
      result += 'ا';
      i += 1;
      continue;
    }

    // Check 2-letter digraphs first
    const pair = clean.slice(i, i + 2);
    const digraph = DIGRAPH_MAP.find(([lat]) => lat === pair);
    if (digraph) {
      result += digraph[1];
      i += 2;
      continue;
    }

    // Omit internal vowels to display pure bare consonant skeleton (gundul murni)
    if (ch === 'a' || ch === 'i' || ch === 'u' || ch === 'e' || ch === 'o' || ch === 'ê') {
      i += 1;
      continue;
    }

    if (CHAR_MAP[ch]) {
      result += CHAR_MAP[ch];
    } else {
      result += ch;
    }

    i += 1;
  }

  return result;
}

export function transliterateLatinToPegonMode(
  input: string,
  mode: PegonConverterMode,
): string {
  if (mode === 'berharakat') return transliterateLatinToPegon(input, true);
  if (mode === 'gundul') return transliterateLatinToPegon(input, false);

  const trimmed = input.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/(\s+)/)
    .map((part) => (/^\s+$/.test(part) ? part : convertWordToPureGundul(part)))
    .join('');
}

export interface PegonGundulRule {
  id: string;
  number: number;
  title: string;
  summary: string;
  exampleGundul: string;
  exampleHarakat: string;
  exampleLatin: string;
  tip: string;
}

export interface PegonGundulAbbreviation {
  symbol: string;
  pegon: string;
  latin: string;
  meaning: string;
}

export interface PegonGundulTwin {
  id: string;
  gundul: string;
  readingA: { harakat: string; latin: string; meaning: string; contextExample: string };
  readingB: { harakat: string; latin: string; meaning: string; contextExample: string };
}

export interface PegonGundulDrillItem {
  id: string;
  gundul: string;
  harakat: string;
  latin: string;
  meaning: string;
  skeletonHint: string;
  tip: string;
}

export interface PegonGundulDrillGroup {
  id: string;
  title: string;
  subtitle: string;
  items: PegonGundulDrillItem[];
}

export const PEGON_GUNDUL_RULES: PegonGundulRule[] = [
  {
    id: 'gr-1',
    number: 1,
    title: 'Buang Harakat, Baca Rangka Konsonan',
    summary:
      'Huruf gundul tidak memakai fathah, kasrah, dhammah, maupun sukun. Mata dilatih langsung mengenali urutan huruf pokok (konsonan) dari kanan ke kiri.',
    exampleGundul: 'صبر',
    exampleHarakat: 'صَبَرْ',
    exampleLatin: 'sabar',
    tip: 'Eja dulu huruf pokoknya: Shad (ص) – Ba (ب) – Ra (ر), lalu susun menjadi bunyi kata yang akrab.',
  },
  {
    id: 'gr-2',
    number: 2,
    title: 'Vokal Pepet (Ê) Sering Dikosongkan',
    summary:
      'Pada tulisan Pegon gundul maupun kitab klasik, bunyi "ê" pepet (seperti pada kata bener, dalem, dengar) tidak diberi tanda apapun.',
    exampleGundul: 'بنر',
    exampleHarakat: 'بٓنٓرْ',
    exampleLatin: 'bener',
    tip: 'Kalau ada 2–3 konsonan berdempetan tanpa ا/ي/و, coba sisipkan bunyi "ê" atau "a".',
  },
  {
    id: 'gr-3',
    number: 3,
    title: 'Bedakan Huruf Saksi vs Konsonan',
    summary:
      'Huruf Alif (ا), Ya (ي), dan Waw (و) bisa berfungsi sebagai vokal (saksi) atau sebagai huruf konsonan biasa (y / w).',
    exampleGundul: 'سوري',
    exampleHarakat: 'سُورِي',
    exampleLatin: 'sore',
    tip: 'Di antara konsonan, Waw (و) cenderung dibaca "u/o", sedangkan Ya (ي) cenderung dibaca "i/e".',
  },
  {
    id: 'gr-4',
    number: 4,
    title: 'Tebak Bunyi Ganda Lewat Konteks',
    summary:
      'Satu tulisan gundul bisa memiliki dua bacaan berbeda (seperti "u" vs "o" atau "i" vs "e"). Baca kata sebelum dan sesudahnya untuk memastikan maknanya.',
    exampleGundul: 'توكو',
    exampleHarakat: 'تُوكُو',
    exampleLatin: 'toko / tuku',
    tip: 'Misal: "mampir nang توكو" dibaca toko, sedangkan "توكو buku" dibaca tuku (membeli).',
  },
  {
    id: 'gr-5',
    number: 5,
    title: 'Kenali Ejaan Arab Asli di Dalam Kalimat',
    summary:
      'Dalam kitab kuning dan catatan santri, kata serapan Arab seperti ilmu, amal, ikhlas, dan hukum tetap ditulis tanpa saksi vokal ala Pegon.',
    exampleGundul: 'علم',
    exampleHarakat: 'عِلْمٌ',
    exampleLatin: 'ilmu',
    tip: 'Hafalkan bentuk gundul kosakata Arab populer agar membaca kalimat terasa jauh lebih cepat.',
  },
  {
    id: 'gr-6',
    number: 6,
    title: 'Waspadai Titik Huruf Khusus Pegon',
    summary:
      'Walaupun harakat hilang, titik pada huruf khusus tetap ada: Ca (چ), Nga (ڠ), Ga (ڮ), Nya (ڽ), dan Pa (ڤ). Jangan sampai tertukar dengan Jim, Ain, Kaf, Nun, atau Fa.',
    exampleGundul: 'ڠرتي',
    exampleHarakat: 'ڠٓرْتِي',
    exampleLatin: 'ngerti',
    tip: 'Ingat patokan cepat: 3 titik adalah ciri khas utama huruf khusus Pegon.',
  },
];

export const PEGON_GUNDUL_ABBREVIATIONS: PegonGundulAbbreviation[] = [
  { symbol: 'م', pegon: 'اوتوي', latin: 'utawi', meaning: 'Adapun / bermula (subjek / mubtada’)' },
  { symbol: 'خ', pegon: 'ايكو', latin: 'iku', meaning: 'Itu / ialah (predikat / khabar)' },
  { symbol: 'ف', pegon: 'سڤا', latin: 'sapa', meaning: 'Siapa (pelaku / fa’il)' },
  { symbol: 'مف', pegon: 'مف', latin: 'ing', meaning: 'Kepada / terhadap (objek / maf’ul)' },
  { symbol: 'ب', pegon: 'كلوان', latin: 'kelawan', meaning: 'Dengan / menggunakan (hal / jar)' },
  { symbol: 'ل', pegon: 'سوڤايا', latin: 'supaya', meaning: 'Supaya / agar (sebab / tujuan)' },
  { symbol: 'ج', pegon: 'سناجن', latin: 'senajan', meaning: 'Walaupun / meskipun (syarat)' },
  { symbol: 'ص', pegon: 'اورا', latin: 'ora', meaning: 'Tidak / bukan (nafi)' },
];

export const PEGON_GUNDUL_TWINS: PegonGundulTwin[] = [
  {
    id: 'tw-1',
    gundul: 'توكو',
    readingA: {
      harakat: 'تُوكُو (tōkō)',
      latin: 'toko',
      meaning: 'Tempat berjualan / warung',
      contextExample: 'Tuku beras nang toko.',
    },
    readingB: {
      harakat: 'تُوكُو (tuku)',
      latin: 'tuku',
      meaning: 'Membeli (Bahasa Jawa)',
      contextExample: 'Tuku kitab nang pasar.',
    },
  },
  {
    id: 'tw-2',
    gundul: 'بولو',
    readingA: {
      harakat: 'بُولُو (bulu)',
      latin: 'bulu',
      meaning: 'Rambut halus pada tubuh / unggas',
      contextExample: 'Bulu kucing warna putih.',
    },
    readingB: {
      harakat: 'بُولُو (bolo)',
      latin: 'bolo',
      meaning: 'Teman / kawan (Bahasa Jawa)',
      contextExample: 'Ngaji bareng bolo santri.',
    },
  },
  {
    id: 'tw-3',
    gundul: 'سوري',
    readingA: {
      harakat: 'سُورَي (sōré)',
      latin: 'sore',
      meaning: 'Waktu menjelang petang',
      contextExample: 'Ngaji setiap sore.',
    },
    readingB: {
      harakat: 'سُورِي (suri)',
      latin: 'suri',
      meaning: 'Teladan / permaisuri',
      contextExample: 'Suri tauladan yang baik.',
    },
  },
  {
    id: 'tw-4',
    gundul: 'لورو',
    readingA: {
      harakat: 'لُورُو (lōrō)',
      latin: 'loro',
      meaning: 'Dua / sakit (Bahasa Jawa)',
      contextExample: 'Ana loro pilihan becik.',
    },
    readingB: {
      harakat: 'لُورُو (luru)',
      latin: 'luru',
      meaning: 'Mencari (Bahasa Jawa)',
      contextExample: 'Luru ilmu tekan tuwa.',
    },
  },
  {
    id: 'tw-5',
    gundul: 'ڤوتو',
    readingA: {
      harakat: 'ڤُوتُو (putu)',
      latin: 'putu',
      meaning: 'Cucu (Bahasa Jawa) / kue putu',
      contextExample: 'Putu kumpul bareng mbah.',
    },
    readingB: {
      harakat: 'ڤُوتُو (pōtō)',
      latin: 'poto',
      meaning: 'Gambar / foto',
      contextExample: 'Nyimpen poto kenangan.',
    },
  },
  {
    id: 'tw-6',
    gundul: 'كولو',
    readingA: {
      harakat: 'كُولُو (kōlō)',
      latin: 'kolo',
      meaning: 'Waktu / masa / zaman (Jawa)',
      contextExample: 'Kolo semana jaman biyen.',
    },
    readingB: {
      harakat: 'كُولُو (kulu)',
      latin: 'kulu',
      meaning: 'Bisa berarti terbawa / nama daerah',
      contextExample: 'Kulu-kulu manut arus.',
    },
  },
];

export const PEGON_GUNDUL_DRILL_GROUPS: PegonGundulDrillGroup[] = [
  {
    id: 'gd-polos',
    title: 'Tahap 1: Gundul Polos (Tanpa Saksi & Harakat)',
    subtitle: 'Latihan membaca rangka konsonan murni seperti kata-kata dalam kitab gundul.',
    items: [
      {
        id: 'gd1-1',
        gundul: 'بنر',
        harakat: 'بٓنٓرْ',
        latin: 'bener',
        meaning: 'Benar, tepat, tidak salah',
        skeletonHint: 'B – N – R',
        tip: 'Vokal pepet (ê) dikosongkan sepenuhnya di tulisan gundul.',
      },
      {
        id: 'gd1-2',
        gundul: 'دلم',
        harakat: 'دَلٓمْ',
        latin: 'dalem',
        meaning: 'Dalam / rumah / saya (krama Jawa)',
        skeletonHint: 'D – L – M',
        tip: 'Rangka 3 huruf paling sering muncul dalam catatan pesantren.',
      },
      {
        id: 'gd1-3',
        gundul: 'علم',
        harakat: 'عِلْمٌ',
        latin: 'ilmu',
        meaning: 'Pengetahuan yang bermanfaat',
        skeletonHint: '‘A – L – M',
        tip: 'Ejaan Arab asli: tidak memakai Ya di awal atau Waw di akhir.',
      },
      {
        id: 'gd1-4',
        gundul: 'عمل',
        harakat: 'عَمَلٌ',
        latin: 'amal',
        meaning: 'Perbuatan baik / ibadah',
        skeletonHint: '‘A – M – L',
        tip: 'Bedakan urutannya dengan علم (ilmu): di sini Mim sebelum Lam.',
      },
      {
        id: 'gd1-5',
        gundul: 'صبر',
        harakat: 'صَبَرْ',
        latin: 'sabar',
        meaning: 'Tabah, tenang, menahan diri',
        skeletonHint: 'Sh – B – R',
        tip: 'Diawali Shad (ص) khas kata serapan Arab.',
      },
      {
        id: 'gd1-6',
        gundul: 'شكر',
        harakat: 'شُكْرٌ',
        latin: 'syukur',
        meaning: 'Berterima kasih atas nikmat Allah',
        skeletonHint: 'Sy – K – R',
        tip: 'Syin (ش) bertitik 3 di atas langsung dibaca "syu".',
      },
    ],
  },
  {
    id: 'gd-pegon',
    title: 'Tahap 2: Gundul Pegon Pesantren',
    subtitle: 'Gabungan huruf khusus Pegon (چ، ڠ، ڮ، ڽ، ڤ) tanpa harakat.',
    items: [
      {
        id: 'gd2-1',
        gundul: 'ڠرتي',
        harakat: 'ڠٓرْتِي',
        latin: 'ngerti',
        meaning: 'Mengerti / paham',
        skeletonHint: 'Ng – R – T – I',
        tip: 'Huruf Nga (ڠ) langsung bertemu Ra (ر) dengan vokal pepet tersembunyi.',
      },
      {
        id: 'gd2-2',
        gundul: 'دڠر',
        harakat: 'دٓڠٓرْ',
        latin: 'dengar',
        meaning: 'Mendengarkan dengan baik',
        skeletonHint: 'D – Ng – R',
        tip: 'Nga (ڠ) berada di tengah kata tanpa tanda vokal.',
      },
      {
        id: 'gd2-3',
        gundul: 'چريتا',
        harakat: 'چٓرِيتَا',
        latin: 'cerita',
        meaning: 'Kisah atau tuturan bermakna',
        skeletonHint: 'C – R – I – T – A',
        tip: 'Huruf Ca (چ) diikuti Ra langsung dibaca "ce-ri-ta".',
      },
      {
        id: 'gd2-4',
        gundul: 'ڤڠانن',
        harakat: 'ڤَاڠَانَن',
        latin: 'panganan',
        meaning: 'Makanan / jajanan (Bahasa Jawa)',
        skeletonHint: 'P – Ng – A – N – N',
        tip: 'Gabungan Pa (ڤ) dan Nga (ڠ) yang umum di kitab Jawa.',
      },
      {
        id: 'gd2-5',
        gundul: 'سلمت',
        harakat: 'سَلَمٓتْ',
        latin: 'slamet',
        meaning: 'Selamat dan terjaga',
        skeletonHint: 'S – L – M – T',
        tip: 'Ejaan polos tanpa Alif sering muncul pada teks Pegon gundul cepat.',
      },
      {
        id: 'gd2-6',
        gundul: 'جالن',
        harakat: 'جَالَنْ',
        latin: 'jalan',
        meaning: 'Jalan / langkah hidup',
        skeletonHint: 'J – A – L – N',
        tip: 'Suku kata terakhir "-lan" hanya ditulis Lam + Nun (لن).',
      },
    ],
  },
  {
    id: 'gd-kalimat',
    title: 'Tahap 3: Kalimat Gundul & Nasehat Kitab',
    subtitle: 'Uji kelancaran membaca kalimat pendek tanpa harakat seperti di catatan ngaji.',
    items: [
      {
        id: 'gd3-1',
        gundul: 'اوتوي علم ايكو چهايا',
        harakat: 'أُتَوِي عِلْمُ إِكُو چَهَايَا',
        latin: 'utawi ilmu iku cahaya',
        meaning: 'Adapun ilmu itu adalah cahaya',
        skeletonHint: 'utawi · ilmu · iku · cahaya',
        tip: 'Perpaduan istilah makna gandul Jawa + kata Arab gundul + huruf Ca (چ).',
      },
      {
        id: 'gd3-2',
        gundul: 'سڤا صبر بكال سلمت',
        harakat: 'سَڤَا صَبَرْ بَاكَالْ سَلَمٓتْ',
        latin: 'sapa sabar bakal slamet',
        meaning: 'Siapa yang bersabar akan selamat',
        skeletonHint: 'sapa · sabar · bakal · slamet',
        tip: 'Latihan transisi mulus antara kata Pegon dan serapan Arab (صبر).',
      },
      {
        id: 'gd3-3',
        gundul: 'اخلاص كرنا الله',
        harakat: 'إِخْلَاصْ كٓرٓنَا اللّٰهْ',
        latin: 'ikhlas kerena Allah',
        meaning: 'Tulus semata-mata karena Allah',
        skeletonHint: 'ikhlas · kerena · Allah',
        tip: 'Di tulisan santri, "karena" sering ditulis gundul كرنا.',
      },
      {
        id: 'gd3-4',
        gundul: 'عمل صلح بنتو اوريڤ',
        harakat: 'عَمَلْ صَالِحْ بَنْتُو أُورِيڤْ',
        latin: 'amal shalih bantu urip',
        meaning: 'Amal kebaikan menolong kehidupan',
        skeletonHint: 'amal · shalih · bantu · urip',
        tip: 'Perhatikan Pa (ڤ) di akhir kata اوريڤ (urip = hidup).',
      },
      {
        id: 'gd3-5',
        gundul: 'طلب العلم فرض',
        harakat: 'طَلَبُ الْعِلْمِ فَرْضٌ',
        latin: 'thalabul ilmi fardhun',
        meaning: 'Menuntut ilmu adalah kewajiban',
        skeletonHint: 'thalab · al-ilm · fardh',
        tip: 'Kalimat gundul Arab klasik yang sangat akrab di awal bab kitab.',
      },
      {
        id: 'gd3-6',
        gundul: 'ڠاجي ستيڤ هاري',
        harakat: 'ڠَاجِي سٓتِيَاڤْ هَارِي',
        latin: 'ngaji setiap hari',
        meaning: 'Rutin belajar mengaji setiap hari',
        skeletonHint: 'ngaji · setiap · hari',
        tip: 'Biasakan membaca utuh satu frasa tanpa mengeja satu-satu.',
      },
    ],
  },
];

