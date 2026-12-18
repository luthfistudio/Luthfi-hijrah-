export interface TasbihDzikir {
  id: string;
  title: string;
  arabic: string;
  latin: string;
  meaning: string;
  defaultTarget: number;
  category: string;
  virtue: string;
}

export const TASBIH_DZIKIR_LIST: TasbihDzikir[] = [
  {
    id: 'subhanallah',
    title: 'Tasbih (Subhanallah)',
    arabic: 'سُبْحَانَ اللَّهِ',
    latin: 'Subḥānallāh',
    meaning: 'Mahasuci Allah dari segala sifat kekurangan.',
    defaultTarget: 33,
    category: "Dzikir Ba'da Sholat",
    virtue: "Dibaca 33 kali setiap selesai sholat fardhu (HR. Muslim no. 597).",
  },
  {
    id: 'alhamdulillah',
    title: 'Tahmid (Alhamdulillah)',
    arabic: 'الْحَمْدُ لِلَّهِ',
    latin: 'Alḥamdulillāh',
    meaning: 'Segala puji hanya bagi Allah atas segala nikmat-Nya.',
    defaultTarget: 33,
    category: "Dzikir Ba'da Sholat",
    virtue: 'Memenuhi timbangan amal kebaikan seorang hamba (HR. Muslim no. 223).',
  },
  {
    id: 'allahuakbar',
    title: 'Takbir (Allahu Akbar)',
    arabic: 'اللَّهُ أَكْبَرُ',
    latin: 'Allāhu Akbar',
    meaning: 'Allah Mahabesar di atas segala sesuatu.',
    defaultTarget: 33,
    category: "Dzikir Ba'da Sholat",
    virtue: 'Penutup rangkaian tasbih 33x, tahmid 33x, dan takbir 33x.',
  },
  {
    id: 'tahlil-penutup',
    title: 'Tahlil Penggenap 100',
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    latin:
      'Lā ilāha illallāhu waḥdahu lā syarīka lah, lahul-mulku wa lahul-ḥamdu wa huwa ‘alā kulli syai’in qadīr',
    meaning:
      'Tiada sesembahan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya. Milik-Nya segala kerajaan dan pujian, dan Dia Mahakuasa atas segala sesuatu.',
    defaultTarget: 10,
    category: 'Tauhid & Penutup',
    virtue:
      'Diampuni dosa-dosanya meski sebanyak buih di lautan bila dibaca penggenap ke-100 setelah 33x tasbih, tahmid, dan takbir (HR. Muslim no. 597).',
  },
  {
    id: 'subhanallah-wabihamdih',
    title: 'Tasbih Ringan & Berat di Timbangan',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    latin: 'Subḥānallāhi wa biḥamdih, subḥānallāhil-‘aẓīm',
    meaning: 'Mahasuci Allah dan segala puji bagi-Nya, Mahasuci Allah Yang Maha Agung.',
    defaultTarget: 100,
    category: 'Dzikir Harian',
    virtue:
      'Dua kalimat yang ringan di lisan, berat di timbangan amal, dan dicintai Allah Yang Maha Pengasih (HR. Bukhari no. 6406 & Muslim no. 2694).',
  },
  {
    id: 'istighfar',
    title: 'Istighfar Agung',
    arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',
    latin: 'Astaghfirullāhal-‘aẓīm',
    meaning: 'Aku memohon ampun kepada Allah Yang Maha Agung.',
    defaultTarget: 33,
    category: 'Taubat & Pengampunan',
    virtue:
      'Rasulullah SAW beristighfar dan bertaubat kepada Allah lebih dari 70 hingga 100 kali setiap hari (HR. Bukhari no. 6307).',
  },
  {
    id: 'shalawat',
    title: 'Shalawat Nabi SAW',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ',
    latin: 'Allāhumma ṣalli ‘alā Muḥammadin wa ‘alā āli Muḥammad',
    meaning:
      'Ya Allah, limpahkanlah rahmat kepada Nabi Muhammad dan kepada keluarga Nabi Muhammad.',
    defaultTarget: 100,
    category: 'Shalawat',
    virtue:
      'Siapa yang bershalawat kepadaku satu kali, Allah akan bershalawat kepadanya sepuluh kali (HR. Muslim no. 408).',
  },
  {
    id: 'hauqalah',
    title: 'Kalimat Hauqalah',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    latin: 'Lā ḥaula wa lā quwwata illā billāh',
    meaning: 'Tiada daya dan tiada kekuatan melainkan dengan pertolongan Allah.',
    defaultTarget: 33,
    category: 'Perlindungan & Kekuatan',
    virtue: 'Salah satu perbendaharaan dari perbendaharaan surga (HR. Bukhari no. 4205).',
  },
];
