export interface HijaiyahLetter {
  id: number;
  letter: string;
  name: string;
  latin: string;
  makhraj: string;
  fathahSound: string;
  kasrahSound: string;
  dhammahSound: string;
}

export const HIJAIYAH_LETTERS: HijaiyahLetter[] = [
  { id: 1, letter: 'ا', name: 'Alif', latin: 'A', makhraj: 'Rongga tenggorokan (Al-Jauf)', fathahSound: 'A', kasrahSound: 'I', dhammahSound: 'U' },
  { id: 2, letter: 'ب', name: 'Ba', latin: 'B', makhraj: 'Kedua bibir dirapatkan (Asy-Syafatain)', fathahSound: 'Ba', kasrahSound: 'Bi', dhammahSound: 'Bu' },
  { id: 3, letter: 'ت', name: 'Ta', latin: 'T', makhraj: 'Ujung lidah menyentuh pangkal gigi seri atas', fathahSound: 'Ta', kasrahSound: 'Ti', dhammahSound: 'Tu' },
  { id: 4, letter: 'ث', name: 'Tsa', latin: 'Ts', makhraj: 'Ujung lidah di antara ujung gigi seri atas', fathahSound: 'Tsa', kasrahSound: 'Tsi', dhammahSound: 'Tsu' },
  { id: 5, letter: 'ج', name: 'Jim', latin: 'J', makhraj: 'Tengah lidah menyentuh langit-langit atas', fathahSound: 'Ja', kasrahSound: 'Ji', dhammahSound: 'Ju' },
  { id: 6, letter: 'ح', name: 'Ha', latin: 'H', makhraj: 'Tengah tenggorokan (bersih tanpa serak)', fathahSound: 'Ha', kasrahSound: 'Hi', dhammahSound: 'Hu' },
  { id: 7, letter: 'خ', name: 'Kha', latin: 'Kh', makhraj: 'Tenggorokan atas (agak berdengkur halus)', fathahSound: 'Kha', kasrahSound: 'Khi', dhammahSound: 'Khu' },
  { id: 8, letter: 'د', name: 'Dal', latin: 'D', makhraj: 'Ujung lidah menyentuh pangkal gigi seri atas', fathahSound: 'Da', kasrahSound: 'Di', dhammahSound: 'Du' },
  { id: 9, letter: 'ذ', name: 'Dzal', latin: 'Dz', makhraj: 'Ujung lidah menempel ujung gigi seri atas', fathahSound: 'Dza', kasrahSound: 'Dzi', dhammahSound: 'Dzu' },
  { id: 10, letter: 'ر', name: 'Ra', latin: 'R', makhraj: 'Punggung ujung lidah menyentuh gusi atas', fathahSound: 'Ra', kasrahSound: 'Ri', dhammahSound: 'Ru' },
  { id: 11, letter: 'ز', name: 'Zai', latin: 'Z', makhraj: 'Ujung lidah dekat gigi seri bawah', fathahSound: 'Za', kasrahSound: 'Zi', dhammahSound: 'Zu' },
  { id: 12, letter: 'س', name: 'Sin', latin: 'S', makhraj: 'Ujung lidah di antara gigi seri atas & bawah', fathahSound: 'Sa', kasrahSound: 'Si', dhammahSound: 'Su' },
  { id: 13, letter: 'ش', name: 'Syin', latin: 'Sy', makhraj: 'Tengah lidah ke langit-langit atas menyebar', fathahSound: 'Sya', kasrahSound: 'Syi', dhammahSound: 'Syu' },
  { id: 14, letter: 'ص', name: 'Shad', latin: 'Sh', makhraj: 'Ujung lidah di gigi bawah dengan suara tebal', fathahSound: 'Sha', kasrahSound: 'Shi', dhammahSound: 'Shu' },
  { id: 15, letter: 'ض', name: 'Dhad', latin: 'Dh', makhraj: 'Sisi lidah menempel gigi geraham atas', fathahSound: 'Dha', kasrahSound: 'Dhi', dhammahSound: 'Dhu' },
  { id: 16, letter: 'ط', name: 'Tha', latin: 'Th', makhraj: 'Ujung lidah di pangkal gigi seri atas (tebal)', fathahSound: 'Tha', kasrahSound: 'Thi', dhammahSound: 'Thu' },
  { id: 17, letter: 'ظ', name: 'Zha', latin: 'Zh', makhraj: 'Ujung lidah di ujung gigi atas (tebal)', fathahSound: 'Zha', kasrahSound: 'Zhi', dhammahSound: 'Zhu' },
  { id: 18, letter: 'ع', name: 'Ain', latin: "'A", makhraj: 'Tengah tenggorokan ditekan lembut', fathahSound: "'A", kasrahSound: "'I", dhammahSound: "'U" },
  { id: 19, letter: 'غ', name: 'Ghain', latin: 'Gh', makhraj: 'Tenggorokan atas bagian luar', fathahSound: 'Gha', kasrahSound: 'Ghi', dhammahSound: 'Ghu' },
  { id: 20, letter: 'ف', name: 'Fa', latin: 'F', makhraj: 'Bibir bawah bagian dalam bertemu gigi seri atas', fathahSound: 'Fa', kasrahSound: 'Fi', dhammahSound: 'Fu' },
  { id: 21, letter: 'ق', name: 'Qaf', latin: 'Q', makhraj: 'Pangkal lidah menempel langit-langit lunak', fathahSound: 'Qa', kasrahSound: 'Qi', dhammahSound: 'Qu' },
  { id: 22, letter: 'ك', name: 'Kaf', latin: 'K', makhraj: 'Pangkal lidah sedikit lebih depan dari Qaf', fathahSound: 'Ka', kasrahSound: 'Ki', dhammahSound: 'Ku' },
  { id: 23, letter: 'ل', name: 'Lam', latin: 'L', makhraj: 'Ujung tepi lidah menyentuh gusi atas', fathahSound: 'La', kasrahSound: 'Li', dhammahSound: 'Lu' },
  { id: 24, letter: 'م', name: 'Mim', latin: 'M', makhraj: 'Kedua bibir dirapatkan disertai dengung ringan', fathahSound: 'Ma', kasrahSound: 'Mi', dhammahSound: 'Mu' },
  { id: 25, letter: 'ن', name: 'Nun', latin: 'N', makhraj: 'Ujung lidah menyentuh gusi gigi seri atas', fathahSound: 'Na', kasrahSound: 'Ni', dhammahSound: 'Nu' },
  { id: 26, letter: 'و', name: 'Wau', latin: 'W', makhraj: 'Kedua bibir dimonyongkan membentuk lingkaran', fathahSound: 'Wa', kasrahSound: 'Wi', dhammahSound: 'Wu' },
  { id: 27, letter: 'ه', name: 'Ha Besar', latin: 'H', makhraj: 'Pangkal tenggorokan (dada)', fathahSound: 'Ha', kasrahSound: 'Hi', dhammahSound: 'Hu' },
  { id: 28, letter: 'ء', name: 'Hamzah', latin: "'A", makhraj: 'Pangkal tenggorokan tegas', fathahSound: 'A', kasrahSound: 'I', dhammahSound: 'U' },
  { id: 29, letter: 'ي', name: 'Ya', latin: 'Y', makhraj: 'Tengah lidah ke arah langit-langit atas', fathahSound: 'Ya', kasrahSound: 'Yi', dhammahSound: 'Yu' },
];

export interface IqraDrillItem {
  arabic: string;
  latin: string;
  note: string;
}

export interface IqraChapter {
  id: string;
  title: string;
  targetSkill: string;
  items: IqraDrillItem[];
}

export interface IqraLesson {
  jilid: number;
  title: string;
  subtitle: string;
  chapters: IqraChapter[];
}

export const IQRA_LESSONS: IqraLesson[] = [
  {
    jilid: 1,
    title: 'Iqra Jilid 1 — Pengenalan Huruf Tunggal & Fathah',
    subtitle: 'Menguasai seluruh 29 huruf hijaiyah berharakat Fathah dengan bacaan pendek, cepat, dan tegas.',
    chapters: [
      {
        id: 'j1-b1',
        title: 'Bab 1: Alif hingga Kha (ا – خ)',
        targetSkill: 'Membaca huruf awal dengan ketukan pendek tanpa diseret.',
        items: [
          { arabic: 'أَ بَ تَ ثَ', latin: 'A - Ba - Ta - Tsa', note: 'Baca putus-putus, pendek, jangan dipanjangkan' },
          { arabic: 'بَ تَ بَ تَ', latin: 'Ba - Ta - Ba - Ta', note: 'Bedakan titik di bawah (Ba) dan dua titik di atas (Ta)' },
          { arabic: 'جَ حَ خَ', latin: 'Ja - Ha - Kha', note: 'Ha bersih dari tengah tenggorokan; Kha agak serak lembut' },
          { arabic: 'أَ خَ جَ حَ', latin: 'A - Kha - Ja - Ha', note: 'Latihan kelancaran kombinasi acak' },
        ],
      },
      {
        id: 'j1-b2',
        title: 'Bab 2: Dal hingga Dhad (د – ض)',
        targetSkill: 'Membedakan huruf berdesis dan huruf tebal.',
        items: [
          { arabic: 'دَ ذَ رَ زَ', latin: 'Da - Dza - Ra - Za', note: 'Dzal ujung lidah menempel gigi; Zai berdesis' },
          { arabic: 'سَ شَ صَ ضَ', latin: 'Sa - Sya - Sha - Dha', note: 'Shad dan Dhad dibaca tebal penuh (mulut berisi)' },
          { arabic: 'ثَ سَ شَ صَ', latin: 'Tsa - Sa - Sya - Sha', note: 'Uji ketepatan makhraj huruf mirip bunyi S' },
          { arabic: 'ذَ زَ ضَ دَ', latin: 'Dza - Za - Dha - Da', note: 'Jaga tempo pendek 1 ketukan setiap huruf' },
        ],
      },
      {
        id: 'j1-b3',
        title: 'Bab 3: Tha hingga Ya (ط – ي)',
        targetSkill: 'Menuntaskan seluruh huruf hingga Ya.',
        items: [
          { arabic: 'طَ ظَ عَ غَ', latin: "Tha - Zha - 'A - Gha", note: "Ain ditekan di tengah tenggorokan; Ghain di tenggorokan atas" },
          { arabic: 'فَ قَ كَ لَ', latin: 'Fa - Qa - Ka - La', note: 'Qaf dari pangkal lidah tebal; Kaf lebih ringan' },
          { arabic: 'مَ نَ وَ هَ', latin: 'Ma - Na - Wa - Ha', note: 'Ha besar keluar dari dada (pangkal tenggorokan)' },
          { arabic: 'ءَ يَ هَ عَ', latin: "A - Ya - Ha - 'A", note: 'Latihan evaluasi seluruh huruf tunggal' },
        ],
      },
      {
        id: 'j1-b4',
        title: 'Bab 4: Rangkaian 3 Huruf Terpisah',
        targetSkill: 'Evaluasi kelancaran Jilid 1 sebelum naik ke Jilid 2.',
        items: [
          { arabic: 'دَ رَ سَ', latin: 'Da - Ra - Sa', note: 'Baca langsung tiga huruf tanpa mengeja' },
          { arabic: 'ذَ هَ بَ', latin: 'Dza - Ha - Ba', note: 'Ha dari dada keluar lembut' },
          { arabic: 'قَ رَ أَ', latin: 'Qa - Ra - A', note: 'Qaf tebal, Hamzah pendek tegas' },
          { arabic: 'شَ كَ رَ', latin: 'Sya - Ka - Ra', note: 'Siap lanjut ke huruf sambung di Jilid 2' },
        ],
      },
    ],
  },
  {
    jilid: 2,
    title: 'Iqra Jilid 2 — Huruf Bersambung & Mad Asli Alif',
    subtitle: 'Mengenal perubahan bentuk huruf di awal, tengah, akhir serta bacaan panjang 2 harakat (Fathah + Alif).',
    chapters: [
      {
        id: 'j2-b1',
        title: 'Bab 1: Bentuk Sambung Awal-Tengah-Akhir',
        targetSkill: 'Mengenali titik dan kepala huruf saat dirangkai.',
        items: [
          { arabic: 'بَتَثَ · جَحَخَ', latin: 'Ba-Ta-Tsa · Ja-Ha-Kha', note: 'Lihat posisi titik saat huruf disambung' },
          { arabic: 'كَتَبَ · نَصَرَ', latin: 'Ka-ta-ba · Na-sha-ra', note: 'Semua huruf tetap dibaca pendek 1 ketukan' },
          { arabic: 'سَجَدَ · حَمِدَ', latin: 'Sa-ja-da · Ha-mi-da', note: 'Fokus pada perubahan Kaf, Jim, dan Ha' },
          { arabic: 'عَلِمَ · غَفَرَ', latin: "'A-li-ma · Gha-fa-ra", note: 'Ain dan Ghain di awal berKepala bulat' },
        ],
      },
      {
        id: 'j2-b2',
        title: 'Bab 2: Huruf yang Tidak Bisa Disambung ke Kiri',
        targetSkill: 'Mengenali 6 huruf (ا د ذ ر ز و) yang terputus sesudahnya.',
        items: [
          { arabic: 'أَخَذَ · أَمَرَ', latin: 'A-kha-dza · A-ma-ra', note: 'Alif dan Dzal tidak bersambung ke huruf kiri' },
          { arabic: 'وَلَدَ · وَعَدَ', latin: 'Wa-la-da · Wa-‘a-da', note: 'Wau dan Dal berdiri terpisah di kiri' },
          { arabic: 'رَزَقَ · زَرَعَ', latin: 'Ra-za-qa · Za-ra-‘a', note: 'Ra dan Zai hanya bisa disambung dari kanan' },
          { arabic: 'ذَكَرَ · عَبَدَ', latin: 'Dza-ka-ra · ‘A-ba-da', note: 'Latihan membaca kata dengan huruf putus' },
        ],
      },
      {
        id: 'j2-b3',
        title: 'Bab 3: Bacaan Panjang Alif (Mad Thabi’i 2 Harakat)',
        targetSkill: 'Membedakan huruf pendek (1 ketukan) dan panjang Alif (2 ketukan).',
        items: [
          { arabic: 'قَالَ · تَابَ', latin: 'Qaa-la · Taa-ba', note: 'Qaa dan Taa dipanjangkan tepat 2 ketukan' },
          { arabic: 'جَاهَدَ · صَابَرَ', latin: 'Jaa-ha-da · Shaa-ba-ra', note: 'Huruf pertama panjang, sisanya tetap pendek' },
          { arabic: 'كَاتَبَ · خَالِدَ', latin: 'Kaa-ta-ba · Khaa-li-da', note: 'Jangan memanjangkan huruf yang tidak beralif' },
          { arabic: 'سَمَاوَاتِ · كِتَابَ', latin: 'Sa-maa-waa-ti · Ki-taa-ba', note: 'Fathah tegak juga dibaca panjang 2 harakat' },
        ],
      },
      {
        id: 'j2-b4',
        title: 'Bab 4: Evaluasi Jilid 2',
        targetSkill: 'Memastikan panjang-pendek kalimat sambung tepat.',
        items: [
          { arabic: 'مَالِكِ يَوْمِ', latin: 'Maa-li-ki yau-mi', note: 'Maa panjang 2 harakat, liki pendek' },
          { arabic: 'صِرَاطَ الَّذِينَ', latin: 'Shi-raa-thal-la-dzii-na', note: 'Raa panjang 2 ketukan' },
          { arabic: 'خَلَقَ الْإِنْسَانَ', latin: 'Kha-la-qal-in-saa-na', note: 'Suku kata Saa dibaca panjang 2 ketukan' },
          { arabic: 'تَبَارَكَ اسْمُ', latin: 'Ta-baa-ra-kas-mu', note: 'Ta pendek, baa panjang 2 harakat' },
        ],
      },
    ],
  },
  {
    jilid: 3,
    title: 'Iqra Jilid 3 — Kasrah, Dhammah & Mad Ya / Wau',
    subtitle: 'Memadukan vokal a-i-u dengan fasih serta bacaan panjang 2 harakat untuk Kasrah + Ya dan Dhammah + Wau.',
    chapters: [
      {
        id: 'j3-b1',
        title: 'Bab 1: Mengenal Harakat Kasrah (i)',
        targetSkill: 'Mengucapkan vokal "i" bersih tanpa condong ke huruf "e".',
        items: [
          { arabic: 'بِ تِ ثِ جِ', latin: 'Bi - Ti - Tsi - Ji', note: 'Rahang diturunkan ringan untuk bunyi i bersih' },
          { arabic: 'بِسْمِ · رَبِّ', latin: 'Bis-mi · Rab-bi', note: 'Kasrah di akhir kata tetap jelas i' },
          { arabic: 'عَلِمَ · سَمِعَ', latin: '‘A-li-ma · Sa-mi-‘a', note: 'Kombinasi Fathah dan Kasrah pendek' },
          { arabic: 'شَهِدَ · حَفِظَ', latin: 'Sya-hi-da · Ha-fi-zha', note: 'Jaga artikulasi tipis dan tebal huruf' },
        ],
      },
      {
        id: 'j3-b2',
        title: 'Bab 2: Mengenal Harakat Dhammah (u)',
        targetSkill: 'Mengucapkan vokal "u" jelas dengan memonyongkan kedua bibir.',
        items: [
          { arabic: 'بُ تُ ثُ جُ', latin: 'Bu - Tu - Tsu - Ju', note: 'Bibir membulat sempurna untuk vokal u' },
          { arabic: 'كُتِبَ · رُسُلُ', latin: 'Ku-ti-ba · Ru-su-lu', note: 'Perpaduan u, i, a seimbang' },
          { arabic: 'خُلِقَ · يُكْتَبُ', latin: 'Khu-li-qa · Yuk-ta-bu', note: 'Tidak ada huruf yang terpeleset ke o' },
          { arabic: 'نَعْبُدُ · نَسْتَعِينُ', latin: 'Na‘-bu-du · Nas-ta-‘ii-nu', note: 'Latihan kata dalam Al-Fatihah' },
        ],
      },
      {
        id: 'j3-b3',
        title: 'Bab 3: Mad Thabi’i Ya Sukun & Wau Sukun',
        targetSkill: 'Memanjangkan 2 harakat saat Kasrah bertemu يْ atau Dhammah bertemu وْ.',
        items: [
          { arabic: 'فِي · قِيلَ', latin: 'Fii · Qii-la', note: 'Kasrah diikuti Ya sukun dibaca panjang 2 harakat' },
          { arabic: 'قُولُوا · نُورُ', latin: 'Quu-luu · Nuu-ru', note: 'Dhammah diikuti Wau sukun panjang 2 harakat' },
          { arabic: 'عَلِيمٌ · حَكِيمٌ', latin: '‘A-lii-mun · Ha-kii-mun', note: 'Lii dan Kii dibaca tepat 2 ketukan' },
          { arabic: 'غَفُورٌ · رَحِيمٌ', latin: 'Gha-fuu-run · Ra-hii-mun', note: 'Panjang seimbang 2 harakat pada Mad Wau & Ya' },
        ],
      },
      {
        id: 'j3-b4',
        title: 'Bab 4: Evaluasi Vokal a-i-u & Mad',
        targetSkill: 'Kelancaran kombinasi semua harakat dasar.',
        items: [
          { arabic: 'يُؤْمِنُونَ', latin: 'Yu’-mi-nuu-na', note: 'Nu dipanjangkan 2 harakat' },
          { arabic: 'مُسْلِمِينَ', latin: 'Mus-li-mii-na', note: 'Mii dipanjangkan 2 harakat' },
          { arabic: 'وَهَدَيْنَاهُ', latin: 'Wa-ha-dai-naa-hu', note: 'Perhatikan Ha pendek di akhir' },
          { arabic: 'أُوذِينَا', latin: 'Uu-dzii-naa', note: 'Tiga mad berurutan masing-masing 2 harakat' },
        ],
      },
    ],
  },
  {
    jilid: 4,
    title: 'Iqra Jilid 4 — Tanwin, Sukun & Qalqalah Dasar',
    subtitle: 'Mengenal bunyi an-in-un, huruf mati (sukun), mad layyin, serta pantulan suara Qalqalah.',
    chapters: [
      {
        id: 'j4-b1',
        title: 'Bab 1: Harakat Tanwin (ـً ـٍ ـٌ)',
        targetSkill: 'Membedakan bunyi -an (Fathatain), -in (Kasratain), dan -un (Dhammatain).',
        items: [
          { arabic: 'بًا بٍِ بٌ · حَسَنًا', latin: 'Ban Bin Bun · Ha-sa-nan', note: 'Fathatain umumnya diikuti Alif pembantu' },
          { arabic: 'أَحَدٌ · صَمَدٌ', latin: 'A-ha-dun · Sha-ma-dun', note: 'Dhammatain dibaca -un jelas saat washal' },
          { arabic: 'مُبِينٍ · كَرِيمٍ', latin: 'Mu-bii-nin · Ka-rii-min', note: 'Kasratain dibaca -in di huruf akhir' },
          { arabic: 'عَلِيمًا حَكِيمًا', latin: '‘A-lii-man Ha-kii-maa', note: 'Pertemuan Tanwin dengan Ha berbunyi jelas' },
        ],
      },
      {
        id: 'j4-b2',
        title: 'Bab 2: Huruf Bersukun (ـْ) & Layyin',
        targetSkill: 'Membaca huruf mati dengan mantap tanpa memantul jika bukan Qalqalah.',
        items: [
          { arabic: 'الْحَمْدُ · أَنْعَمْتَ', latin: 'Al-ham-du · An-‘am-ta', note: 'Mim dan Nun sukun ditahan mantap tanpa pantulan' },
          { arabic: 'بَيْتٍ · خَوْفٍ', latin: 'Bai-tin · Khau-fin', note: 'Huruf Layyin: Fathah bertemu Ya/Wau sukun' },
          { arabic: 'يَأْكُلُ · مُؤْمِنٌ', latin: 'Ya’-ku-lu · Mu’-mi-nun', note: 'Hamzah sukun diputus tegas di pangkal tenggorokan' },
          { arabic: 'يَعْمَلُ · نَعْبُدُ', latin: 'Ya‘-ma-lu · Na‘-bu-du', note: 'Ain sukun dialirkan lembut (tawassuth)' },
        ],
      },
      {
        id: 'j4-b3',
        title: 'Bab 3: Qalqalah Sughra (ق ط ب ج د Sukun)',
        targetSkill: 'Memantulkan 5 huruf Qalqalah saat berharakat sukun di tengah kata.',
        items: [
          { arabic: 'أَبْتَرُ · يَقْتُلُ', latin: 'Ab-ta-ru · Yaq-tu-lu', note: 'Ba dan Qaf sukun dipantulkan ringan' },
          { arabic: 'يَدْخُلُ · أَجْرًا', latin: 'Yad-khu-lu · Aj-ran', note: 'Dal dan Jim sukun memantul mantap' },
          { arabic: 'أَطْعَمَهُمْ · يَبْطِشُ', latin: 'Ath-‘a-ma-hum · Yab-thi-syu', note: 'Tha sukun dipantulkan tebal' },
          { arabic: 'سُبْحَانَ رَبِّي', latin: 'Sub-haa-na rab-bii', note: 'Pantulan Ba sukun tidak boleh berbunyi seperti a/e berlebihan' },
        ],
      },
      {
        id: 'j4-b4',
        title: 'Bab 4: Izhar Halqi Dasar',
        targetSkill: 'Membaca Nun sukun/Tanwin dengan terang saat bertemu huruf tenggorokan.',
        items: [
          { arabic: 'مِنْ خَوْفٍ', latin: 'Min khau-fin', note: 'Nun mati bertemu Kha dibaca jelas tanpa dengung' },
          { arabic: 'مَنْ آمَنَ', latin: 'Man aa-ma-na', note: 'Nun sukun bertemu Alif dibaca terang' },
          { arabic: 'عَلِيمٌ حَكِيمٌ', latin: '‘A-lii-mun ha-kii-mun', note: 'Dhammatain bertemu Ha dibaca terang' },
          { arabic: 'أَنْعَمْتَ عَلَيْهِمْ', latin: 'An-‘am-ta ‘a-lai-him', note: 'Nun mati bertemu Ain tetap tegas jelas' },
        ],
      },
    ],
  },
  {
    jilid: 5,
    title: 'Iqra Jilid 5 — Tasydid, Alif Lam, Ghunnah & Waqaf',
    subtitle: 'Menekan huruf bertasydid, membedakan Alif Lam Qamariyah vs Syamsiyah, serta cara berhenti pada akhir ayat.',
    chapters: [
      {
        id: 'j5-b1',
        title: 'Bab 1: Huruf Bertasydid (ـّ) & Ghunnah',
        targetSkill: 'Menekan ganda huruf bertasydid; menahan dengung 2 harakat khusus نّ dan مّ.',
        items: [
          { arabic: 'إِيَّاكَ · رَبِّ', latin: 'Iy-yaa-ka · Rab-bi', note: 'Huruf bertasydid dibaca seolah huruf rangkap dua' },
          { arabic: 'إِنَّ · ثُمَّ', latin: 'In-na · Tsum-ma', note: 'Ghunnah: Nun & Mim tasydid didengungkan 2 harakat' },
          { arabic: 'تَبَّتْ · وَتَبَّ', latin: 'Tab-bat · Wa-tab-b', note: 'Tekan dulu lalu hentikan atau pantulkan pada waqaf' },
          { arabic: 'عَمَّ يَتَسَاءَلُونَ', latin: '‘Am-ma ya-ta-saa-a-luun', note: 'Tahan dengung Mim tasydid sebelum lanjut' },
        ],
      },
      {
        id: 'j5-b2',
        title: 'Bab 2: Alif Lam Qamariyah & Syamsiyah',
        targetSkill: 'Mengetahui kapan Lam dibaca jelas dan kapan melebur ke huruf tasydid.',
        items: [
          { arabic: 'الْقَمَرُ · الْحَمْدُ', latin: 'Al-qa-ma-ru · Al-ham-du', note: 'Alif Lam Qamariyah: Lam sukun dibaca jelas "Al"' },
          { arabic: 'الشَّمْسُ · النَّاسُ', latin: 'Asy-syam-su · An-naa-su', note: 'Alif Lam Syamsiyah: Lam dilebur masuk ke huruf bertasydid' },
          { arabic: 'الرَّحْمَنِ الرَّحِيمِ', latin: 'Ar-rah-maa-nir-ra-hiim', note: 'Alif Lam melebur ke huruf Ra bertasydid' },
          { arabic: 'الْكِتَابُ الْمُبِينُ', latin: 'Al-ki-taa-bul-mu-biin', note: 'Gabungan dua Alif Lam Qamariyah' },
        ],
      },
      {
        id: 'j5-b3',
        title: 'Bab 3: Cara Berhenti (Waqaf) & Mad Iwadh',
        targetSkill: 'Menghentikan bacaan akhir kalimat dengan kaidah waqaf yang benar.',
        items: [
          { arabic: 'رَحْمَةً ← رَحْمَهْ', latin: 'Rah-ma-tan → Rah-mah', note: 'Ta Marbutah (ة) ketika waqaf dibaca seperti Ha sukun' },
          { arabic: 'حَكِيمًا ← حَكِيمَا', latin: 'Ha-kii-man → Ha-kii-maa', note: 'Mad Iwadh: Fathatain saat berhenti dibaca panjang 2 harakat' },
          { arabic: 'يَعْلَمُونَ ← يَعْلَمُونْ', latin: 'Ya‘-la-muun', note: 'Mad Aridh Lissukun dipanjangkan 2, 4, atau 6 harakat' },
          { arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', latin: 'Qul hu-wal-laa-hu a-had', note: 'Waqaf pada Dal berharakat memunculkan Qalqalah Kubra' },
        ],
      },
      {
        id: 'j5-b4',
        title: 'Bab 4: Mad Wajib, Mad Jaiz & Mad Lazim',
        targetSkill: 'Mengenal tanda panjang bendera (~) sepanjang 4–6 harakat.',
        items: [
          { arabic: 'جَاءَ · السَّمَاءُ', latin: 'Jaaaa-a · As-sa-maaaa-u', note: 'Mad Wajib Muttashil: panjang 4–5 harakat' },
          { arabic: 'إِنَّا أَعْطَيْنَاكَ', latin: 'In-naaa a‘-thai-naa-ka', note: 'Mad Jaiz Munfashil: panjang 4–5 harakat' },
          { arabic: 'وَلَا الضَّالِّينَ', latin: 'Wa-ladh-dhaaaal-liin', note: 'Mad Lazim Mutsaqqal Kilmi: panjang penuh 6 harakat' },
          { arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', latin: 'Sub-haa-nal-laa-hi wa bi-ham-dih', note: 'Lafzhul Jalalah tebal setelah fathah/dhammah, tipis setelah kasrah' },
        ],
      },
    ],
  },
  {
    jilid: 6,
    title: 'Iqra Jilid 6 — Tajwid Lengkap, Muqaththa’ah & Ayat Al-Qur’an',
    subtitle: 'Pemantapan Idgham, Iqlab, Ikhfa, Mim Sukun, huruf pembuka surah, dan latihan langsung ayat Al-Qur’an.',
    chapters: [
      {
        id: 'j6-b1',
        title: 'Bab 1: Idgham, Iqlab & Ikhfa Haqiqi',
        targetSkill: 'Menguasai seluruh hukum Nun Sukun dan Tanwin.',
        items: [
          { arabic: 'مَنْ يَقُولُ · خَيْرًا يَرَهُ', latin: 'May-ya-quu-lu · Khai-ray-ya-rah', note: 'Idgham Bighunnah: lebur masuk dengan dengung 2 harakat' },
          { arabic: 'مِنْ رَبِّهِمْ · هُدًى لِلْمُتَّقِينَ', latin: 'Mir-rab-bi-him · Hu-dal-lil-mut-ta-qiin', note: 'Idgham Bilaghunnah: lebur ke Lam/Ra tanpa dengung' },
          { arabic: 'مِنْ بَعْدِ · سَمِيعٌ بَصِيرٌ', latin: 'Mim-ba‘-di · Sa-mii-‘um-ba-shiir', note: 'Iqlab: bunyi Nun/Tanwin berubah menjadi Mim samar berdengung' },
          { arabic: 'أَنْفُسَهُمْ · مِنْ شَرِّ مَا خَلَقَ', latin: 'An-fu-sa-hum · Min syar-ri maa kha-laq', note: 'Ikhfa Haqiqi: samarkan suara Nun dengan dengung 2 harakat' },
        ],
      },
      {
        id: 'j6-b2',
        title: 'Bab 2: Hukum Mim Sukun (م) & Idgham Lain',
        targetSkill: 'Membedakan Ikhfa Syafawi, Idgham Mimi, dan Izhar Syafawi.',
        items: [
          { arabic: 'تَرْمِيهِمْ بِحِجَارَةٍ', latin: 'Tar-mii-him bi-hi-jaa-rah', note: 'Ikhfa Syafawi: Mim mati bertemu Ba disamarkan berdengung' },
          { arabic: 'لَهُمْ مَغْفِرَةٌ', latin: 'La-hum-magh-fi-rah', note: 'Idgham Mimi: Mim sukun bertemu Mim melebur berdengung' },
          { arabic: 'أَنْتُمْ فِيهَا خَالِدُونَ', latin: 'An-tum fii-haa khaa-li-duun', note: 'Izhar Syafawi: Mim mati bertemu Fa dibaca jelas (bibir rapat)' },
          { arabic: 'عَلَيْهِمْ وَلَا الضَّالِّينَ', latin: '‘A-lai-him wa-ladh-dhaaaal-liin', note: 'Hati-hati jangan mendengungkan Mim sukun saat bertemu Wau/Fa' },
        ],
      },
      {
        id: 'j6-b3',
        title: 'Bab 3: Fawatihus Suwar (Huruf Pembuka Surah)',
        targetSkill: 'Membaca huruf-huruf Muqaththa’ah sesuai nama aslinya 2–6 harakat.',
        items: [
          { arabic: 'الم', latin: 'Alif - Laaaam - Miiiim', note: 'Alif (1 hrkt), Lam (6 hrkt diidghamkan ke Mim), Mim (6 hrkt)' },
          { arabic: 'يس · طه', latin: 'Yaa-Siiiin · Thaa-Haa', note: 'Ya/Tha/Ha 2 harakat; Sin dibaca 6 harakat' },
          { arabic: 'حم · ق · ن', latin: 'Haa-Miiiim · Qaaaf · Nuuun', note: 'Mim, Qaf, Nun dipanjangkan penuh 6 harakat' },
          { arabic: 'كهيعص', latin: 'Kaaaf - Haa - Yaa - ‘Aiiin - Shaaad', note: 'Kaf/Ain/Shad 6 harakat, Ha & Ya 2 harakat' },
        ],
      },
      {
        id: 'j6-b4',
        title: 'Bab 4: Latihan Ayat Lengkap (Persiapan Al-Qur’an)',
        targetSkill: 'Menerapkan semua ilmu Iqro pada bacaan ayat utuh dengan tartil.',
        items: [
          { arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ', latin: 'Qul a-‘uu-dzu bi-rab-bin-naas', note: 'Alif Lam Syamsiyah + Ghunnah Nun Tasydid + Mad Aridh' },
          { arabic: 'إِنَّا أَنْزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ', latin: 'In-naaa an-zal-naa-hu fii lai-la-til-qadr', note: 'Ghunnah, Mad Jaiz, Ikhfa, Mad Thabi’i, dan Qalqalah Dal' },
          { arabic: 'فَمَنْ يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ', latin: 'Fa-may-ya‘-mal mits-qaa-la dzar-ra-tin khai-ray-ya-rah', note: 'Latihan Idgham Bighunnah dan Izhar Halqi' },
          { arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', latin: 'Al-laa-hu laaa i-laa-ha il-laa hu-wal-hay-yul-qay-yuum', note: 'Selamat! Anda siap membaca Mushaf Al-Qur’an 30 Juz' },
        ],
      },
    ],
  },
];

export interface TajwidRule {
  id: string;
  category: 'Nun Sukun & Tanwin' | 'Mim Sukun' | 'Hukum Mad' | 'Qalqalah & Alif Lam';
  name: string;
  arabicTitle: string;
  letters: string;
  explanation: string;
  exampleArabic: string;
  exampleLatin: string;
}

export const TAJWID_RULES: TajwidRule[] = [
  {
    id: 'izhar-halqi',
    category: 'Nun Sukun & Tanwin',
    name: 'Izhar Halqi',
    arabicTitle: 'إظهار حلقي',
    letters: 'ء هـ ع ح غ خ',
    explanation: 'Nun sukun atau tanwin dibaca jelas dan terang tanpa dengung apabila bertemu salah satu dari 6 huruf tenggorokan.',
    exampleArabic: 'مَنْ خَافَ',
    exampleLatin: 'Man khaafa',
  },
  {
    id: 'idgham-bighunnah',
    category: 'Nun Sukun & Tanwin',
    name: 'Idgham Bighunnah',
    arabicTitle: 'إدغام بغنة',
    letters: 'ي ن م و',
    explanation: 'Nun sukun atau tanwin dileburkan ke huruf berikutnya disertai dengung (ghunnah) selama 2 harakat.',
    exampleArabic: 'مَنْ يَعْمَلْ',
    exampleLatin: 'May ya’mal',
  },
  {
    id: 'idgham-bilaghunnah',
    category: 'Nun Sukun & Tanwin',
    name: 'Idgham Bilaghunnah',
    arabicTitle: 'إدغام بلا غنة',
    letters: 'ل ر',
    explanation: 'Nun sukun atau tanwin dileburkan sempurna ke huruf Lam atau Ra tanpa dengung.',
    exampleArabic: 'مِنْ رَبِّكُمْ',
    exampleLatin: 'Mir rabbikum',
  },
  {
    id: 'iqlab',
    category: 'Nun Sukun & Tanwin',
    name: 'Iqlab',
    arabicTitle: 'إقلاب',
    letters: 'ب',
    explanation: 'Nun sukun atau tanwin bertukar menjadi bunyi huruf Mim ringan disertai dengung 2 harakat ketika bertemu Ba.',
    exampleArabic: 'مِنْ بَعْدِ',
    exampleLatin: 'Mim ba’di',
  },
  {
    id: 'ikhfa-haqiqi',
    category: 'Nun Sukun & Tanwin',
    name: 'Ikhfa Haqiqi',
    arabicTitle: 'إخفاء حقيقي',
    letters: 'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
    explanation: 'Nun sukun atau tanwin dibaca samar-samar antara Izhar dan Idgham disertai dengung 2 harakat.',
    exampleArabic: 'مِنْ شَرِّ',
    exampleLatin: 'Min syarri',
  },
  {
    id: 'ikhfa-syafawi',
    category: 'Mim Sukun',
    name: 'Ikhfa Syafawi',
    arabicTitle: 'إخفاء شفوي',
    letters: 'ب',
    explanation: 'Mim sukun dibaca samar di bibir disertai dengung 2 harakat saat bertemu huruf Ba.',
    exampleArabic: 'تَرْمِيهِمْ بِحِجَارَةٍ',
    exampleLatin: 'Tarmiihim bihijaarah',
  },
  {
    id: 'idgham-mimi',
    category: 'Mim Sukun',
    name: 'Idgham Mimi (Mutamatsilain)',
    arabicTitle: 'إدغام ميمي',
    letters: 'م',
    explanation: 'Mim sukun bertemu huruf Mim berharakat dilebur menjadi satu Mim bertasydid dengan dengung 2 harakat.',
    exampleArabic: 'لَهُمْ مَا يَشَاءُونَ',
    exampleLatin: 'Lahum maa yasyaa-uun',
  },
  {
    id: 'izhar-syafawi',
    category: 'Mim Sukun',
    name: 'Izhar Syafawi',
    arabicTitle: 'إظهار شفوي',
    letters: 'Semua huruf selain م dan ب',
    explanation: 'Mim sukun dibaca jelas dengan bibir terkatup rapat tanpa dengung panjang.',
    exampleArabic: 'أَنْعَمْتَ عَلَيْهِمْ',
    exampleLatin: 'An’amta ‘alaihim',
  },
  {
    id: 'mad-thabii',
    category: 'Hukum Mad',
    name: 'Mad Thabi’i (Mad Asli)',
    arabicTitle: 'مد طبيعي',
    letters: 'ا و ي',
    explanation: 'Bacaan panjang tepat 2 harakat (1 alif): Fathah diikuti Alif, Kasrah diikuti Ya sukun, Dhammah diikuti Wau sukun.',
    exampleArabic: 'نُوحِيهَا',
    exampleLatin: 'Nuu-hii-haa',
  },
  {
    id: 'mad-wajib',
    category: 'Hukum Mad',
    name: 'Mad Wajib Muttashil',
    arabicTitle: 'مد واجب متصل',
    letters: 'Mad + ء dalam satu kata',
    explanation: 'Mad Thabi’i bertemu Hamzah dalam satu kata yang sama, wajib dipanjangkan 4 hingga 5 harakat.',
    exampleArabic: 'إِذَا جَاءَ',
    exampleLatin: 'Idzaa jaaaa-a',
  },
  {
    id: 'mad-jaiz',
    category: 'Hukum Mad',
    name: 'Mad Jaiz Munfashil',
    arabicTitle: 'مد جائز منفصل',
    letters: 'Mad + ء di kata berikutnya',
    explanation: 'Mad Thabi’i bertemu Hamzah pada awal kata berikutnya, dibaca panjang 2, 4, atau 5 harakat.',
    exampleArabic: 'إِنَّا أَعْطَيْنَاكَ',
    exampleLatin: 'Innaaa a’thainaaka',
  },
  {
    id: 'qalqalah',
    category: 'Qalqalah & Alif Lam',
    name: 'Qalqalah (Sughra & Kubra)',
    arabicTitle: 'قلقلة',
    letters: 'ق ط ب ج د',
    explanation: 'Bunyi pantulan saat huruf Qalqalah berharakat sukun. Sughra di tengah kata (pantulan ringan), Kubra di akhir kalimat/waqaf (pantulan kuat).',
    exampleArabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    exampleLatin: 'Qul huwallahu ahad(e)',
  },
  {
    id: 'alif-lam',
    category: 'Qalqalah & Alif Lam',
    name: 'Alif Lam Qamariyah & Syamsiyah',
    arabicTitle: 'ال القمرية والشمسية',
    letters: '14 huruf Qamariyah / 14 Syamsiyah',
    explanation: 'Qamariyah: Lam dibaca jelas (الْحَمْدُ). Syamsiyah: Lam lebur ke huruf bertasydid berikutnya (الرَّحْمَنِ).',
    exampleArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    exampleLatin: 'Al-hamdu lillaahi rabbil ‘aalamiin',
  },
];
