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
