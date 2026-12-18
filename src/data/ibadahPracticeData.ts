export interface PracticeStep {
  step: number;
  title: string;
  countHint?: string;
  instruction: string;
  arabic?: string;
  latin?: string;
  meaning?: string;
  note?: string;
}

export interface SholatWajibNiat {
  id: string;
  name: string;
  rakaat: number;
  timeHint: string;
  arabic: string;
  latin: string;
  meaning: string;
}

export interface SholatSunnahItem {
  id: string;
  name: string;
  rakaat: string;
  timeHint: string;
  virtue: string;
  niatArabic: string;
  niatLatin: string;
  niatMeaning: string;
  procedure: string[];
  specialDuaTitle?: string;
  specialDuaArabic?: string;
  specialDuaLatin?: string;
  specialDuaMeaning?: string;
}

export const WUDHU_STEPS: PracticeStep[] = [
  {
    step: 1,
    title: 'Membaca Basmalah & Niat Wudhu',
    countHint: 'Di dalam hati / lisan',
    instruction:
      'Menghadap kiblat bila memungkinkan, lalu membaca Basmalah dan berniat wudhu untuk menghilangkan hadas kecil karena Allah Ta’ala.',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ • نَوَيْتُ الْوُضُوءَ لِرَفْعِ الْحَدَثِ الْأَصْغَرِ فَرْضًا لِلَّهِ تَعَالَى',
    latin:
      'Bismillāhir-raḥmānir-raḥīm. Nawaitul-wuḍū’a liraf‘il-ḥadaṡil-aṣghari farḍan lillāhi ta‘ālā.',
    meaning:
      'Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang. Aku berniat wudhu untuk menghilangkan hadas kecil fardhu karena Allah Ta’ala.',
  },
  {
    step: 2,
    title: 'Mencuci Kedua Telapak Tangan',
    countHint: 'Sunnah 3 kali',
    instruction:
      'Basuh kedua telapak tangan hingga pergelangan tangan sambil menyela-nyela jari agar bersih sebelum mengambil air untuk wajah.',
  },
  {
    step: 3,
    title: 'Berkumur-kumur (Madmadah)',
    countHint: 'Sunnah 3 kali',
    instruction:
      'Ambil air dengan telapak tangan kanan, masukkan ke mulut, berkumur-kumur secara merata lalu keluarkan kembali.',
  },
  {
    step: 4,
    title: 'Menghirup Air ke Hidung & Menghembuskannya (Istinsyaq & Istintsar)',
    countHint: 'Sunnah 3 kali',
    instruction:
      'Hirup air sedikit ke pangkal hidung menggunakan tangan kanan lalu hembuskan keluar dengan bantuan tangan kiri.',
  },
  {
    step: 5,
    title: 'Membasuh Seluruh Wajah (Rukun)',
    countHint: 'Wajib 1x (Sunnah 3 kali)',
    instruction:
      'Basuh wajah secara merata dari batas tumbuhnya rambut di dahi hingga bawah dagu, dan dari telinga kanan ke telinga kiri.',
  },
  {
    step: 6,
    title: 'Membasuh Kedua Tangan Hingga Siku (Rukun)',
    countHint: 'Wajib 1x (Sunnah 3 kali)',
    instruction:
      'Dahulukan tangan kanan kemudian tangan kiri, basuh merata mulai dari ujung jari hingga melewati siku.',
  },
  {
    step: 7,
    title: 'Mengusap Sebagian / Seluruh Kepala (Rukun)',
    countHint: 'Wajib 1x (Sunnah 3 kali)',
    instruction:
      'Basahi kedua telapak tangan dengan air baru, lalu usapkan ke kepala dari bagian depan menuju tengkuk dan kembalikan ke depan.',
  },
  {
    step: 8,
    title: 'Mengusap Kedua Telinga',
    countHint: 'Sunnah 1–3 kali',
    instruction:
      'Usap bagian dalam telinga dengan jari telunjuk dan bagian luar daun telinga dengan ibu jari secara bersamaan.',
  },
  {
    step: 9,
    title: 'Membasuh Kedua Kaki Hingga Mata Kaki (Rukun)',
    countHint: 'Wajib 1x (Sunnah 3 kali)',
    instruction:
      'Basuh kaki kanan terlebih dahulu lalu kaki kiri secara merata mulai dari ujung jari hingga melewati kedua mata kaki sambil menyela jari-jari kaki.',
  },
  {
    step: 10,
    title: 'Tertib & Membaca Doa Setelah Wudhu',
    countHint: 'Penutup Wudhu',
    instruction:
      'Lakukan seluruh rukun secara berurutan (tertib), kemudian menghadap kiblat dan membaca doa setelah wudhu.',
    arabic:
      'أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ. اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ',
    latin:
      'Asyhadu allā ilāha illallāhu waḥdahu lā syarīka lah, wa asyhadu anna Muḥammadan ‘abduhu wa rasūluh. Allāhummaj‘alnī minat-tawwābīna waj‘alnī minal-mutaṭahhirīn.',
    meaning:
      'Aku bersaksi tiada tuhan selain Allah semata tiada sekutu bagi-Nya, dan aku bersaksi Muhammad adalah hamba dan utusan-Nya. Ya Allah, jadikanlah aku termasuk orang-orang yang bertaubat dan bersuci.',
  },
];

export const SHOLAT_WAJIB_NIAT: SholatWajibNiat[] = [
  {
    id: 'subuh',
    name: 'Sholat Subuh',
    rakaat: 2,
    timeHint: 'Terbit fajar shadiq hingga menjelang matahari terbit',
    arabic: 'أُصَلِّي فَرْضَ الصُّبْحِ رَكْعَتَيْنِ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى',
    latin: 'Uṣallī farḍaṣ-ṣubḥi rak‘ataini mustaqbilal-qiblati adā’an lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat fardhu Subuh dua rakaat menghadap kiblat tepat waktu karena Allah Ta’ala.',
  },
  {
    id: 'dzuhur',
    name: 'Sholat Dzuhur',
    rakaat: 4,
    timeHint: 'Matahari tergelincir ke barat hingga bayangan sama panjang',
    arabic: 'أُصَلِّي فَرْضَ الظُّهْرِ أَرْبَعَ رَكَعَاتٍ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى',
    latin: 'Uṣallī farḍaẓ-ẓuhri arba‘a raka‘ātin mustaqbilal-qiblati adā’an lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat fardhu Dzuhur empat rakaat menghadap kiblat tepat waktu karena Allah Ta’ala.',
  },
  {
    id: 'ashar',
    name: 'Sholat Ashar',
    rakaat: 4,
    timeHint: 'Bayangan lebih panjang dari benda hingga matahari terbenam',
    arabic: 'أُصَلِّي فَرْضَ الْعَصْرِ أَرْبَعَ رَكَعَاتٍ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى',
    latin: 'Uṣallī farḍal-‘aṣri arba‘a raka‘ātin mustaqbilal-qiblati adā’an lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat fardhu Ashar empat rakaat menghadap kiblat tepat waktu karena Allah Ta’ala.',
  },
  {
    id: 'maghrib',
    name: 'Sholat Maghrib',
    rakaat: 3,
    timeHint: 'Matahari terbenam hingga hilangnya mega merah di ufuk barat',
    arabic: 'أُصَلِّي فَرْضَ الْمَغْرِبِ ثَلَاثَ رَكَعَاتٍ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى',
    latin: 'Uṣallī farḍal-maghribi ṡalāṡa raka‘ātin mustaqbilal-qiblati adā’an lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat fardhu Maghrib tiga rakaat menghadap kiblat tepat waktu karena Allah Ta’ala.',
  },
  {
    id: 'isya',
    name: 'Sholat Isya',
    rakaat: 4,
    timeHint: 'Hilangnya mega merah hingga terbit fajar shadiq',
    arabic: 'أُصَلِّي فَرْضَ الْعِشَاءِ أَرْبَعَ رَكَعَاتٍ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى',
    latin: 'Uṣallī farḍal-‘isyā’i arba‘a raka‘ātin mustaqbilal-qiblati adā’an lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat fardhu Isya empat rakaat menghadap kiblat tepat waktu karena Allah Ta’ala.',
  },
];

export const SHOLAT_WAJIB_STEPS: PracticeStep[] = [
  {
    step: 1,
    title: 'Berdiri Tegak Menghadap Kiblat & Niat',
    instruction:
      'Berdiri menghadap arah Ka’bah (kiblat) dalam keadaan suci dari hadas dan najis, lalu hadirkan niat sholat di dalam hati.',
  },
  {
    step: 2,
    title: 'Takbiratul Ihram',
    instruction:
      'Mengangkat kedua tangan sejajar bahu atau daun telinga sambil mengucapkan takbir, lalu bersedekap (tangan kanan di atas tangan kiri di dada/di atas pusar).',
    arabic: 'اللَّهُ أَكْبَرُ',
    latin: 'Allāhu Akbar',
    meaning: 'Allah Mahabesar.',
  },
  {
    step: 3,
    title: 'Membaca Doa Iftitah (Rakaat Pertama)',
    instruction: 'Dibaca lirih setelah Takbiratul Ihram pada rakaat pertama sebelum Al-Fatihah.',
    arabic:
      'اللَّهُ أَكْبَرُ كَبِيرًا وَالْحَمْدُ لِلَّهِ كَثِيرًا وَسُبْحَانَ اللَّهِ بُكْرَةً وَأَصِيلًا، إِنِّي وَجَّهْتُ وَجْهِيَ لِلَّذِي فَطَرَ السَّمَاوَاتِ وَالْأَرْضَ حَنِيفًا مُسْلِمًا وَمَا أَنَا مِنَ الْمُشْرِكِينَ',
    latin:
      'Allāhu akbar kabīrā, wal-ḥamdu lillāhi kaṡīrā, wa subḥānallāhi bukrataw-wa aṣīlā. Innī wajjahtu wajhiya lillażī faṭaras-samāwāti wal-arḍa ḥanīfam-muslimaw-wa mā ana minal-musyrikīn.',
    meaning:
      'Allah Mahabesar dengan sebesar-besarnya, segala puji bagi Allah dengan pujian yang banyak, dan Mahasuci Allah pada waktu pagi dan petang. Sesungguhnya aku menghadapkan wajahku kepada Dzat yang menciptakan langit dan bumi dalam keadaan lurus dan berserah diri.',
  },
  {
    step: 4,
    title: 'Membaca Surah Al-Fatihah & Surah Pendek',
    instruction:
      'Wajib membaca Surah Al-Fatihah pada setiap rakaat, diikuti membaca surah atau ayat Al-Qur’an pilihan pada rakaat ke-1 dan ke-2.',
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    latin:
      'Bismillāhir-raḥmānir-raḥīm. Al-ḥamdu lillāhi rabbil-‘ālamīn. Ar-raḥmānir-raḥīm. Māliki yaumid-dīn. Iyyāka na‘budu wa iyyāka nasta‘īn. Ihdinaṣ-ṣirāṭal-mustaqīm. Ṣirāṭallażīna an‘amta ‘alaihim ghairil-maghḍūbi ‘alaihim wa laḍ-ḍāllīn.',
    meaning:
      'Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang. Segala puji bagi Allah Tuhan semesta alam... Tunjukilah kami jalan yang lurus.',
  },
  {
    step: 5,
    title: "Ruku' dengan Tuma'ninah",
    countHint: 'Baca 3 kali',
    instruction:
      'Membungkukkan badan 90 derajat, punggung dan kepala lurus sejajar, kedua telapak tangan memegang lutut sambil tuma’ninah (tenang sejenak).',
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ',
    latin: 'Subḥāna rabbiyal-‘aẓīmi wa biḥamdih',
    meaning: 'Mahasuci Tuhanku Yang Maha Agung dan dengan memuji-Nya.',
  },
  {
    step: 6,
    title: "I'tidal (Bangkit dari Ruku')",
    instruction:
      'Bangkit tegak kembali sambil mengangkat kedua tangan sejajar bahu mengucapkan Sami’allāhu liman ḥamidah, lalu berdiri lurus membaca doa i’tidal.',
    arabic:
      'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ • رَبَّنَا لَكَ الْحَمْدُ مِلْءَ السَّمَاوَاتِ وَمِلْءَ الْأَرْضِ وَمِلْءَ مَا شِئْتَ مِنْ شَيْءٍ بَعْدُ',
    latin:
      'Sami‘allāhu liman ḥamidah. Rabbanā lakal-ḥamdu mil’as-samāwāti wa mil’al-arḍi wa mil’a mā syi’ta min syai’in ba‘du.',
    meaning:
      'Allah mendengar orang yang memuji-Nya. Wahai Tuhan kami, bagi-Mu segala puji sepenuh langit, sepenuh bumi, dan sepenuh apa yang Engkau kehendaki setelahnya.',
  },
  {
    step: 7,
    title: "Sujud Pertama dengan Tuma'ninah",
    countHint: 'Baca 3 kali',
    instruction:
      'Meletakkan tujuh anggota sujud di atas tempat sholat: dahi dan hidung, kedua telapak tangan, kedua lutut, serta ujung jari kedua kaki menghadap kiblat.',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى وَبِحَمْدِهِ',
    latin: 'Subḥāna rabbiyal-a‘lā wa biḥamdih',
    meaning: 'Mahasuci Tuhanku Yang Mahatinggi dan dengan memuji-Nya.',
  },
  {
    step: 8,
    title: 'Duduk di Antara Dua Sujud (Iftirasy)',
    instruction:
      'Bangkit dari sujud lalu duduk tenang (kaki kiri diduduki, telapak kaki kanan ditegakkan) sambil meletakkan kedua tangan di atas paha.',
    arabic:
      'رَبِّ اغْفِرْ لِي وَارْحَمْنِي وَاجْبُرْنِي وَارْفَعْنِي وَارْزُقْنِي وَاهْدِنِي وَعَافِنِي وَاعْفُ عَنِّي',
    latin:
      'Rabbighfir lī warḥamnī wajburnī warfa‘nī warzuqnī wahdinī wa ‘āfinī wa‘fu ‘annī.',
    meaning:
      'Ya Tuhanku, ampunilah aku, rahmatilah aku, cukupkanlah kekuranganku, angkatlah derajatku, berilah aku rezeki, berilah aku petunjuk, sehatkanlah aku, dan maafkanlah aku.',
  },
  {
    step: 9,
    title: 'Sujud Kedua',
    countHint: 'Baca 3 kali',
    instruction:
      'Kembali melakukan sujud sebagaimana sujud pertama dengan tuma’ninah, kemudian bangkit berdiri ke rakaat berikutnya sambil membaca takbir.',
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى وَبِحَمْدِهِ',
    latin: 'Subḥāna rabbiyal-a‘lā wa biḥamdih',
    meaning: 'Mahasuci Tuhanku Yang Mahatinggi dan dengan memuji-Nya.',
  },
  {
    step: 10,
    title: 'Tasyahud Awal (Rakaat ke-2 untuk Sholat 3/4 Rakaat)',
    instruction:
      'Duduk iftirasy setelah sujud kedua pada rakaat ke-2, lalu membaca bacaan tasyahud hingga shalawat kepada Nabi Muhammad SAW.',
    arabic:
      'التَّحِيَّاتُ الْمُبَارَكَاتُ الصَّلَوَاتُ الطَّيِّبَاتُ لِلَّهِ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ، اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
    latin:
      'At-taḥiyyātul-mubārakātuṣ-ṣalawātuṭ-ṭayyibātu lillāh. As-salāmu ‘alaika ayyuhan-nabiyyu wa raḥmatullāhi wa barakātuh. As-salāmu ‘alainā wa ‘alā ‘ibādillāhiṣ-ṣāliḥīn. Asyhadu allā ilāha illallāh wa asyhadu anna Muḥammadar-rasūlullāh. Allāhumma ṣalli ‘alā Muḥammad.',
    meaning:
      'Segala penghormatan yang penuh berkah dan doa yang baik hanya bagi Allah. Semoga keselamatan tercurah kepadamu wahai Nabi... Aku bersaksi tiada tuhan selain Allah dan Nabi Muhammad utusan Allah.',
  },
  {
    step: 11,
    title: 'Tasyahud Akhir & Shalawat Ibrahimiyah (Rakaat Terakhir)',
    instruction:
      'Duduk tawarruk (kaki kiri diselipkan ke bawah kaki kanan, pangkal paha kiri menyentuh lantai), membaca tasyahud dilanjutkan Shalawat Ibrahimiyah dan doa perlindungan.',
    arabic:
      'وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ وَبَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ فِي الْعَالَمِينَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
    latin:
      'Wa ‘alā āli Muḥammad kamā ṣallaita ‘alā Ibrāhīma wa ‘alā āli Ibrāhīm, wa bārik ‘alā Muḥammadin wa ‘alā āli Muḥammad kamā bārakta ‘alā Ibrāhīma wa ‘alā āli Ibrāhīma fil-‘ālamīna innaka ḥamīdum-majīd.',
    meaning:
      'Dan kepada keluarga Nabi Muhammad sebagaimana Engkau memberi rahmat kepada Nabi Ibrahim dan keluarganya, serta berkahilah Nabi Muhammad dan keluarganya... Sesungguhnya Engkau Maha Terpuji lagi Maha Mulia.',
  },
  {
    step: 12,
    title: 'Salam ke Kanan dan ke Kiri',
    instruction:
      'Menolehkan wajah ke kanan terlebih dahulu hingga pipi terlihat dari belakang sambil mengucap salam, kemudian menoleh ke kiri sambil mengucap salam.',
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    latin: 'As-salāmu ‘alaikum wa raḥmatullāh',
    meaning: 'Semoga keselamatan dan rahmat Allah terlimpah kepada kalian.',
  },
];

export const SHOLAT_SUNNAH_LIST: SholatSunnahItem[] = [
  {
    id: 'dhuha',
    name: 'Sholat Sunnah Dhuha',
    rakaat: '2 hingga 12 Rakaat (tiap 2 rakaat salam)',
    timeHint: 'Sekitar 20 menit setelah matahari terbit hingga menjelang Dzuhur',
    virtue:
      'Menjadi sedekah bagi seluruh 360 persendian tubuh setiap hari dan membuka pintu kecukupan rezeki (HR. Muslim no. 720).',
    niatArabic: 'أُصَلِّي سُنَّةَ الضُّحَى رَكْعَتَيْنِ لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnataḍ-ḍuḥā rak‘ataini lillāhi ta‘ālā.',
    niatMeaning: 'Aku berniat sholat sunnah Dhuha dua rakaat karena Allah Ta’ala.',
    procedure: [
      'Niat sholat Dhuha saat takbiratul ihram.',
      'Rakaat 1: Al-Fatihah dianjurkan diikuti Surah Asy-Syams atau surah pendek yang dihafal.',
      'Rakaat 2: Al-Fatihah dianjurkan diikuti Surah Ad-Dhuha atau surah pendek lainnya.',
      'Salam pada setiap dua rakaat, lalu membaca Doa Sholat Dhuha.',
    ],
    specialDuaTitle: 'Doa Setelah Sholat Dhuha',
    specialDuaArabic:
      'اللَّهُمَّ إِنَّ الضُّحَاءَ ضُحَاؤُكَ، وَالْبَهَاءَ بَهَاؤُكَ، وَالْجَمَالَ جَمَالُكَ، وَالْقُوَّةَ قُوَّتُكَ، وَالْقُدْرَةَ قُدْرَتُكَ، وَالْعِصْمَةَ عِصْمَتُكَ. اللَّهُمَّ إِنْ كَانَ رِزْقِي فِي السَّمَاءِ فَأَنْزِلْهُ، وَإِنْ كَانَ فِي الْأَرْضِ فَأَخْرِجْهُ، وَإِنْ كَانَ مُعْسِرًا فَيَسِّرْهُ، وَإِنْ كَانَ حَرَامًا فَطَهِّرْهُ، وَإِنْ كَانَ بَعِيدًا فَقَرِّبْهُ، بِحَقِّ ضُحَائِكَ وَبَهَائِكَ وَجَمَالِكَ وَقُوَّتِكَ وَقُدْرَتِكَ، آتِنِي مَا آتَيْتَ عِبَادَكَ الصَّالِحِينَ',
    specialDuaLatin:
      'Allāhumma innaḍ-ḍuḥā’a ḍuḥā’uk, wal-bahā’a bahā’uk, wal-jamāla jamāluk, wal-quwwata quwwatuk, wal-qudrata qudratuk, wal-‘iṣmata ‘iṣmatuk. Allāhumma in kāna rizqī fis-samā’i fa anzilhu, wa in kāna fil-arḍi fa akhrijhu, wa in kāna mu‘siran fa yassirhu, wa in kāna ḥarāman fa ṭahhirhu, wa in kāna ba‘īdan fa qarribhu, biḥaqqi ḍuḥā’ika wa bahā’ika wa jamālika wa quwwatika wa qudratika ātinī mā ātaita ‘ibādakaṣ-ṣāliḥīn.',
    specialDuaMeaning:
      'Ya Allah, sungguh waktu dhuha adalah waktu dhuha-Mu, keagungan adalah keagungan-Mu... Ya Allah, jika rezekiku berada di langit turunkanlah, jika di bumi keluarkanlah, jika sulit mudahkanlah, jika haram sucikanlah, dan jika jauh dekatkanlah, berikan kepadaku apa yang Engkau berikan kepada hamba-hamba-Mu yang saleh.',
  },
  {
    id: 'tahajud',
    name: 'Sholat Sunnah Tahajud',
    rakaat: 'Minimal 2 Rakaat (tanpa batas, ditutup Witir)',
    timeHint: 'Sepertiga malam terakhir setelah bangun tidur hingga menjelang Subuh',
    virtue:
      'Sholat sunnah yang paling utama setelah sholat fardhu (HR. Muslim no. 1163) dan waktu mustajabnya doa.',
    niatArabic: 'أُصَلِّي سُنَّةَ التَّهَجُّدِ رَكْعَتَيْنِ لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnatat-tahajjudi rak‘ataini lillāhi ta‘ālā.',
    niatMeaning: 'Aku berniat sholat sunnah Tahajud dua rakaat karena Allah Ta’ala.',
    procedure: [
      'Dikerjakan pada malam hari setelah bangun tidur (walaupun tidur sebentar).',
      'Dilaksanakan dua rakaat salam, dua rakaat salam dengan bacaan khusyuk dan tenang.',
      'Dianjurkan menutup rangkaian sholat malam dengan Sholat Witir (1 atau 3 rakaat).',
    ],
    specialDuaTitle: 'Doa Sholat Tahajud (HR. Bukhari & Muslim)',
    specialDuaArabic:
      'اللَّهُمَّ لَكَ الْحَمْدُ أَنْتَ قَيِّمُ السَّمَاوَاتِ وَالْأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الْحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالْأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الْحَمْدُ أَنْتَ الْحَقُّ وَوَعْدُكَ الْحَقُّ وَلِقَاؤُكَ حَقٌّ',
    specialDuaLatin:
      'Allāhumma lakal-ḥamdu anta qayyimus-samāwāti wal-arḍi wa man fīhinn, wa lakal-ḥamdu anta nūrus-samāwāti wal-arḍi wa man fīhinn, wa lakal-ḥamdu antal-ḥaqqu wa wa‘dukal-ḥaqqu wa liqā’uka ḥaqq.',
    specialDuaMeaning:
      'Ya Allah, bagi-Mu segala puji, Engkaulah penegak langit dan bumi beserta seluruh isinya. Bagi-Mu segala puji, Engkaulah cahaya langit dan bumi... Engkau Maha Benar, janji-Mu benar, dan perjumpaan dengan-Mu adalah benar.',
  },
  {
    id: 'witir',
    name: 'Sholat Sunnah Witir',
    rakaat: '1, 3, atau lebih (bilangan ganjil)',
    timeHint: 'Setelah Sholat Isya hingga sebelum terbit fajar Subuh',
    virtue:
      'Rasulullah SAW bersabda: "Jadikanlah akhir sholat kalian di waktu malam dengan sholat witir." (HR. Bukhari & Muslim).',
    niatArabic: 'أُصَلِّي سُنَّةَ الْوِتْرِ رَكْعَةً لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnatal-witri rak‘atan lillāhi ta‘ālā.',
    niatMeaning: 'Aku berniat sholat sunnah Witir satu rakaat karena Allah Ta’ala.',
    procedure: [
      'Jika 3 rakaat, dapat dikerjakan 2 rakaat salam lalu ditambah 1 rakaat salam, atau 3 rakaat sekaligus dengan 1 tasyahud akhir.',
      'Pada rakaat terakhir dianjurkan membaca Surah Al-Ikhlas, Al-Falaq, dan An-Nas.',
      'Setelah salam membaca: Subḥānal-malikil-quddūs sebanyak 3 kali.',
    ],
    specialDuaTitle: 'Dzikir Setelah Sholat Witir',
    specialDuaArabic: 'سُبْحَانَ الْمَلِكِ الْقُدُّوسِ (٣×) • رَبِّ الْمَلَائِكَةِ وَالرُّوحِ',
    specialDuaLatin: 'Subḥānal-malikil-quddūs (3x), Rabbil-malā’ikati war-rūḥ.',
    specialDuaMeaning: 'Mahasuci Raja Yang Mahasuci (3x), Tuhannya para malaikat dan Jibril.',
  },
  {
    id: 'rawatib',
    name: 'Sholat Sunnah Rawatib',
    rakaat: '12 Rakaat Muakkad Sehari Semalam',
    timeHint: '2 sblm Subuh · 4 sblm & 2 ssdh Dzuhur · 2 ssdh Maghrib · 2 ssdh Isya',
    virtue:
      'Barangsiapa menjaga 12 rakaat sunnah rawatib sehari semalam, Allah bangunkan baginya sebuah rumah di surga (HR. Muslim no. 728).',
    niatArabic: 'أُصَلِّي سُنَّةً قَبْلِيَّةً / بَعْدِيَّةً رَكْعَتَيْنِ لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnatan qabliyyatan / ba‘diyyatan rak‘ataini lillāhi ta‘ālā.',
    niatMeaning:
      'Aku berniat sholat sunnah Qabliyah (sebelum) / Ba’diyah (sesudah) dua rakaat karena Allah Ta’ala.',
    procedure: [
      'Qabliyah Subuh: 2 rakaat sebelum Subuh (lebih utama dari dunia dan seisinya).',
      'Qabliyah Dzuhur: 2 atau 4 rakaat sebelum Dzuhur, dan Ba’diyah Dzuhur 2 rakaat setelahnya.',
      'Ba’diyah Maghrib: 2 rakaat setelah sholat Maghrib.',
      'Ba’diyah Isya: 2 rakaat setelah sholat Isya.',
    ],
  },
  {
    id: 'istikharah',
    name: 'Sholat Sunnah Istikharah',
    rakaat: '2 Rakaat',
    timeHint: 'Kapan saja di luar waktu terlarang saat memohon petunjuk pilihan hidup',
    virtue:
      'Memohon dipilihkan keputusan terbaik oleh Allah dalam urusan jodoh, pekerjaan, pendidikan, atau keputusan besar.',
    niatArabic: 'أُصَلِّي سُنَّةَ الْاِسْتِخَارَةِ رَكْعَتَيْنِ لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnatal-istikhārati rak‘ataini lillāhi ta‘ālā.',
    niatMeaning: 'Aku berniat sholat sunnah Istikharah dua rakaat karena Allah Ta’ala.',
    procedure: [
      'Laksanakan 2 rakaat sholat sunnah dengan hati yang ikhlas dan tenang.',
      'Setelah salam, angkat tangan memuji Allah, bershalawat, dan membaca Doa Istikharah sambil menyebut hajat pilihan yang dihadapi.',
    ],
    specialDuaTitle: 'Doa Sholat Istikharah',
    specialDuaArabic:
      'اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ',
    specialDuaLatin:
      'Allāhumma innī astakhīruka bi‘ilmika wa astaqdiruka biqudratika wa as’aluka min faḍlikal-‘aẓīm, fa innaka taqdiru wa lā aqdiru wa ta‘lamu wa lā a‘lamu wa anta ‘allāmul-ghuyūb.',
    specialDuaMeaning:
      'Ya Allah, sesungguhnya aku memohon pilihan yang tepat kepada-Mu dengan ilmu-Mu dan memohon kekuatan dengan kekuasaan-Mu... Karena Engkaulah Yang Mahakuasa sedang aku tidak kuasa, Engkaulah Yang Maha Mengetahui segala yang gaib.',
  },
  {
    id: 'taubat',
    name: 'Sholat Sunnah Taubat',
    rakaat: '2 Rakaat',
    timeHint: 'Segera dilakukan kapan saja saat menyesal dan bertaubat atas dosa',
    virtue:
      'Tidaklah seorang hamba berbuat dosa lalu bersuci dengan baik, berdiri sholat dua rakaat kemudian memohon ampun melainkan Allah mengampuninya (HR. Abu Dawud).',
    niatArabic: 'أُصَلِّي سُنَّةَ التَّوْبَةِ رَكْعَتَيْنِ لِلَّهِ تَعَالَى',
    niatLatin: 'Uṣallī sunnatat-taubati rak‘ataini lillāhi ta‘ālā.',
    niatMeaning: 'Aku berniat sholat sunnah Taubat dua rakaat karena Allah Ta’ala.',
    procedure: [
      'Berwudhu dengan sempurna disertai penyesalan yang tulus.',
      'Sholat 2 rakaat secara khusyuk, memperbanyak doa pengampunan dalam sujud terakhir.',
      'Setelah salam membaca Sayyidul Istighfar dan bertekad tidak mengulangi dosa tersebut.',
    ],
  },
];

export const SHOLAT_MAYIT_GUIDE = {
  overview:
    'Sholat Jenazah (Sholat Mayit) hukumnya fardhu kifayah. Dikerjakan dalam keadaan berdiri dengan 4 kali takbir tanpa ruku’, i’tidal, sujud, maupun duduk tasyahud.',
  positionNote:
    'Posisi Imam / Sholat Sendiri: Jika jenazah laki-laki, imam berdiri sejajar bagian kepala jenazah. Jika jenazah perempuan, imam berdiri sejajar bagian tengah (perut) jenazah.',
  niatLaki: {
    title: 'Niat Sholat Jenazah Laki-Laki',
    arabic:
      'أُصَلِّي عَلَى هَٰذَا الْمَيِّتِ أَرْبَعَ تَكْبِيرَاتٍ فَرْضَ كِفَايَةٍ إِمَامًا / مَأْمُومًا لِلَّهِ تَعَالَى',
    latin:
      'Uṣallī ‘alā hāżal-mayyiti arba‘a takbīrātin farḍa kifāyatin (imāman / ma’mūman) lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat atas jenazah laki-laki ini empat takbir fardhu kifayah karena Allah Ta’ala.',
  },
  niatPerempuan: {
    title: 'Niat Sholat Jenazah Perempuan',
    arabic:
      'أُصَلِّي عَلَى هَٰذِهِ الْمَيِّتَةِ أَرْبَعَ تَكْبِيرَاتٍ فَرْضَ كِفَايَةٍ إِمَامًا / مَأْمُومًا لِلَّهِ تَعَالَى',
    latin:
      'Uṣallī ‘alā hāżihil-mayyitati arba‘a takbīrātin farḍa kifāyatin (imāman / ma’mūman) lillāhi ta‘ālā.',
    meaning:
      'Aku berniat sholat atas jenazah perempuan ini empat takbir fardhu kifayah karena Allah Ta’ala.',
  },
  steps: [
    {
      step: 1,
      title: 'Takbir Pertama: Membaca Surah Al-Fatihah',
      countHint: 'Takbir ke-1 (Berdiri & Bersedekap)',
      instruction:
        'Mengangkat kedua tangan sambil mengucap Allāhu Akbar disertai niat, bersedekap lalu membaca Surah Al-Fatihah secara lirih tanpa doa iftitah dan tanpa ruku’.',
      arabic:
        'اللَّهُ أَكْبَرُ • بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ...',
      latin: 'Allāhu Akbar. Dilanjutkan membaca Surah Al-Fatihah ayat 1–7 hingga Āmīn.',
      meaning: 'Membaca induk Al-Qur’an memohon rahmat dan petunjuk dari Allah.',
    },
    {
      step: 2,
      title: 'Takbir Kedua: Membaca Shalawat Nabi SAW',
      countHint: 'Takbir ke-2',
      instruction:
        'Mengangkat kedua tangan mengucap Allāhu Akbar, lalu membaca shalawat kepada Nabi Muhammad SAW (paling utama Shalawat Ibrahimiyah).',
      arabic:
        'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، وَبَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
      latin:
        'Allāhumma ṣalli ‘alā Muḥammad wa ‘alā āli Muḥammad kamā ṣallaita ‘alā Ibrāhīma wa ‘alā āli Ibrāhīm, wa bārik ‘alā Muḥammad wa ‘alā āli Muḥammad kamā bārakta ‘alā Ibrāhīma wa ‘alā āli Ibrāhīm, innaka ḥamīdum-majīd.',
      meaning:
        'Ya Allah, limpahkanlah rahmat dan keberkahan kepada Nabi Muhammad beserta keluarganya sebagaimana Engkau melimpahkan rahmat dan keberkahan kepada Nabi Ibrahim dan keluarganya.',
    },
    {
      step: 3,
      title: 'Takbir Ketiga: Doa Khusus untuk Jenazah',
      countHint: 'Takbir ke-3',
      instruction:
        'Mengangkat kedua tangan mengucap Allāhu Akbar, lalu mendoakan ampunan dan rahmat bagi jenazah. Untuk jenazah laki-laki gunakan kata ganti "-hu" (هُ), dan untuk perempuan gunakan "-hā" (هَا).',
      arabic:
        'اللَّهُمَّ اغْفِرْ لَهُ (لَهَا) وَارْحَمْهُ (وَارْحَمْهَا) وَعَافِهِ (وَعَافِهَا) وَاعْفُ عَنْهُ (عَنْهَا) وَأَكْرِمْ نُزُلَهُ (نُزُلَهَا) وَوَسِّعْ مَدْخَلَهُ (مَدْخَلَهَا) وَاغْسِلْهُ (وَاغْسِلْهَا) بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ وَنَقِّهِ (وَنَقِّهَا) مِنَ الْخَطَايَا كَمَا يُنَقَّى الثَّوْبُ الْأَبْيَضُ مِنَ الدَّنَسِ',
      latin:
        'Allāhummaghfir lahu (lahā) warḥamhu (warḥamhā) wa ‘āfihi (‘āfihā) wa‘fu ‘anhu (‘anhā), wa akrim nuzulahu (nuzulahā) wa wassi‘ madkhalahu (madkhalahā) waghsilhu (waghsilhā) bil-mā’i waṡ-ṡalji wal-baradi wa naqqihi (wa naqqihā) minal-khaṭāyā kamā yunaqqaṡ-ṡaubul-abyaḍu minad-danas.',
      meaning:
        'Ya Allah, ampunilah dia, rahmatilah dia, sejahterakanlah dia, maafkanlah kesalahannya, muliakanlah tempat kembalinya, lapangkanlah kuburnya, dan bersihkanlah ia dari segala dosa sebagaimana kain putih dibersihkan dari kotoran.',
    },
    {
      step: 4,
      title: 'Takbir Keempat: Doa Penutup & Salam',
      countHint: 'Takbir ke-4 lalu Salam',
      instruction:
        'Mengangkat kedua tangan mengucap Allāhu Akbar, membaca doa penutup sejenak (untuk jenazah laki-laki "-hu", perempuan "-hā"), lalu salam ke kanan dan ke kiri sambil menoleh.',
      arabic:
        'اللَّهُمَّ لَا تَحْرِمْنَا أَجْرَهُ (أَجْرَهَا) وَلَا تَفْتِنَّا بَعْدَهُ (بَعْدَهَا) وَاغْفِرْ لَنَا وَلَهُ (وَلَهَا) • السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
      latin:
        'Allāhumma lā taḥrimnā ajrahu (ajrahā) wa lā taftinnā ba‘dahu (ba‘dahā) waghfir lanā wa lahu (wa lahā). Kemudian salam: As-salāmu ‘alaikum wa raḥmatullāh (kanan & kiri).',
      meaning:
        'Ya Allah, janganlah Engkau halangi kami dari pahalanya dan janganlah Engkau uji kami sepeninggalnya, serta ampunilah kami dan dia. Semoga keselamatan dan rahmat Allah terlimpah kepada kalian.',
    },
  ] satisfies PracticeStep[],
};
