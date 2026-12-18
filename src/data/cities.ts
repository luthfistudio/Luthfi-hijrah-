export interface CityOption {
  id: string;
  name: string;
  province: string;
  lat: number;
  lng: number;
  timeZone: string;
}

export interface AdzanTrack {
  id: string;
  name: string;
  muezzin: string;
  origin: string;
  durationHint: string;
  url: string;
}

export const ADZAN_TRACKS: AdzanTrack[] = [
  {
    id: 'makkah-1',
    name: 'Adzan Makkah Al-Mukarramah',
    muezzin: 'Masjidil Haram',
    origin: 'Makkah, Arab Saudi',
    durationHint: '03:22',
    url: '/assets/aistudio/mecca_56_22_43ade766.mp3',
  },
  {
    id: 'makkah-2',
    name: 'Adzan Masjidil Haram II',
    muezzin: 'Muadzin Haramain',
    origin: 'Makkah, Arab Saudi',
    durationHint: '03:09',
    url: '/assets/aistudio/Mecca-Adzan-2_25a42967.mp3',
  },
  {
    id: 'alaqsa',
    name: 'Adzan Masjid Al-Aqsa',
    muezzin: 'Muadzin Al-Quds',
    origin: 'Yerusalem, Palestina',
    durationHint: '03:45',
    url: '/assets/aistudio/alaqsa1_64_22_6bc2c26e.mp3',
  },
  {
    id: 'fajr-haram',
    name: 'Adzan Subuh (Fajr)',
    muezzin: 'Nada Ash-Shubuh',
    origin: 'Madinah Al-Munawwarah',
    durationHint: '03:05',
    url: '/assets/aistudio/fajr_128_44_106a7b2c.mp3',
  },
  {
    id: 'abu-hazim',
    name: 'Adzan Shubuh Abu Hazim',
    muezzin: 'Syaikh Abu Hazim',
    origin: 'Klasik Syam',
    durationHint: '02:22',
    url: '/assets/aistudio/Adzan-Shubuh-Abu-Hazim_b620c7c5.mp3',
  },
  {
    id: 'egypt',
    name: 'Adzan Mesir (Kairo)',
    muezzin: 'Qari Al-Azhar',
    origin: 'Kairo, Mesir',
    durationHint: '03:42',
    url: '/assets/aistudio/athan_egypt_52135a06.mp3',
  },
];

export const CITIES: CityOption[] = [
  { id: 'jakarta', name: 'Jakarta', province: 'DKI Jakarta', lat: -6.2088, lng: 106.8456, timeZone: 'Asia/Jakarta' },
  { id: 'bandung', name: 'Bandung', province: 'Jawa Barat', lat: -6.9175, lng: 107.6191, timeZone: 'Asia/Jakarta' },
  { id: 'surabaya', name: 'Surabaya', province: 'Jawa Timur', lat: -7.2575, lng: 112.7521, timeZone: 'Asia/Jakarta' },
  { id: 'yogyakarta', name: 'Yogyakarta', province: 'DI Yogyakarta', lat: -7.7956, lng: 110.3695, timeZone: 'Asia/Jakarta' },
  { id: 'semarang', name: 'Semarang', province: 'Jawa Tengah', lat: -6.9667, lng: 110.4167, timeZone: 'Asia/Jakarta' },
  { id: 'medan', name: 'Medan', province: 'Sumatera Utara', lat: 3.5952, lng: 98.6722, timeZone: 'Asia/Jakarta' },
  { id: 'makassar', name: 'Makassar', province: 'Sulawesi Selatan', lat: -5.1477, lng: 119.4327, timeZone: 'Asia/Makassar' },
  { id: 'palembang', name: 'Palembang', province: 'Sumatera Selatan', lat: -2.9761, lng: 104.7754, timeZone: 'Asia/Jakarta' },
  { id: 'bogor', name: 'Bogor', province: 'Jawa Barat', lat: -6.5971, lng: 106.806, timeZone: 'Asia/Jakarta' },
  { id: 'depok', name: 'Depok', province: 'Jawa Barat', lat: -6.4025, lng: 106.7942, timeZone: 'Asia/Jakarta' },
  { id: 'tangerang', name: 'Tangerang', province: 'Banten', lat: -6.1783, lng: 106.6319, timeZone: 'Asia/Jakarta' },
  { id: 'bekasi', name: 'Bekasi', province: 'Jawa Barat', lat: -6.2383, lng: 106.9756, timeZone: 'Asia/Jakarta' },
  { id: 'malang', name: 'Malang', province: 'Jawa Timur', lat: -7.9666, lng: 112.6326, timeZone: 'Asia/Jakarta' },
  { id: 'solo', name: 'Surakarta (Solo)', province: 'Jawa Tengah', lat: -7.5755, lng: 110.8243, timeZone: 'Asia/Jakarta' },
  { id: 'padang', name: 'Padang', province: 'Sumatera Barat', lat: -0.9471, lng: 100.4172, timeZone: 'Asia/Jakarta' },
  { id: 'pekanbaru', name: 'Pekanbaru', province: 'Riau', lat: 0.5071, lng: 101.4478, timeZone: 'Asia/Jakarta' },
  { id: 'banjarmasin', name: 'Banjarmasin', province: 'Kalimantan Selatan', lat: -3.3194, lng: 114.5908, timeZone: 'Asia/Makassar' },
  { id: 'pontianak', name: 'Pontianak', province: 'Kalimantan Barat', lat: -0.0263, lng: 109.3425, timeZone: 'Asia/Jakarta' },
  { id: 'balikpapan', name: 'Balikpapan', province: 'Kalimantan Timur', lat: -1.2379, lng: 116.8529, timeZone: 'Asia/Makassar' },
  { id: 'samarinda', name: 'Samarinda', province: 'Kalimantan Timur', lat: -0.5022, lng: 117.1536, timeZone: 'Asia/Makassar' },
  { id: 'denpasar', name: 'Denpasar', province: 'Bali', lat: -8.6705, lng: 115.2126, timeZone: 'Asia/Makassar' },
  { id: 'mataram', name: 'Mataram', province: 'Nusa Tenggara Barat', lat: -8.5833, lng: 116.1167, timeZone: 'Asia/Makassar' },
  { id: 'banda-aceh', name: 'Banda Aceh', province: 'Aceh', lat: 5.5483, lng: 95.3238, timeZone: 'Asia/Jakarta' },
  { id: 'lampung', name: 'Bandar Lampung', province: 'Lampung', lat: -5.3971, lng: 105.2668, timeZone: 'Asia/Jakarta' },
  { id: 'manado', name: 'Manado', province: 'Sulawesi Utara', lat: 1.4748, lng: 124.8421, timeZone: 'Asia/Makassar' },
  { id: 'jambi', name: 'Jambi', province: 'Jambi', lat: -1.6101, lng: 103.6131, timeZone: 'Asia/Jakarta' },
  { id: 'cirebon', name: 'Cirebon', province: 'Jawa Barat', lat: -6.732, lng: 108.5523, timeZone: 'Asia/Jakarta' },
  { id: 'tasikmalaya', name: 'Tasikmalaya', province: 'Jawa Barat', lat: -7.3274, lng: 108.2207, timeZone: 'Asia/Jakarta' },
  { id: 'batam', name: 'Batam', province: 'Kepulauan Riau', lat: 1.0456, lng: 104.0305, timeZone: 'Asia/Jakarta' },
  { id: 'palu', name: 'Palu', province: 'Sulawesi Tengah', lat: -0.8917, lng: 119.8707, timeZone: 'Asia/Makassar' },
  { id: 'ambon', name: 'Ambon', province: 'Maluku', lat: -3.6954, lng: 128.1814, timeZone: 'Asia/Jayapura' },
  { id: 'jayapura', name: 'Jayapura', province: 'Papua', lat: -2.5916, lng: 140.669, timeZone: 'Asia/Jayapura' },
  { id: 'makkah', name: 'Makkah Al-Mukarramah', province: 'Arab Saudi', lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh' },
  { id: 'madinah', name: 'Madinah Al-Munawwarah', province: 'Arab Saudi', lat: 24.4672, lng: 39.6111, timeZone: 'Asia/Riyadh' },
];
