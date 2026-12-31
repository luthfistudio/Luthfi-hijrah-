export type ThemePresetId =
  | 'emerald'
  | 'midnight'
  | 'teal-gold'
  | 'royal-blue'
  | 'sand-amber'
  | 'rosewood';

export type FontPresetId = 'jakarta' | 'poppins' | 'nunito' | 'lora' | 'serif';

export type DonationMethod = 'qris' | 'dana';
export type DonationStatus = 'pending' | 'verified' | 'rejected';

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  description: string;
  primary: string;
  primaryHover: string;
  primaryDark: string;
  primaryDeep: string;
  accent: string;
  accentDark: string;
  bg: string;
  surface: string;
  softBg: string;
  text: string;
  mutedText: string;
  border: string;
  swatches: [string, string, string];
}

export interface FontPreset {
  id: FontPresetId;
  name: string;
  description: string;
  sansFamily: string;
  displayFamily: string;
  sampleText: string;
}

export interface AppGlobalConfig {
  appName: string;
  appTagline: string;
  appLogoUrl: string;
  themeId: ThemePresetId;
  fontId: FontPresetId;
  donationEnabled: boolean;
  donationTitle: string;
  donationDescription: string;
  donationMinAmount: number;
  danaNumber: string;
  danaAccountName: string;
  qrisImageUrl: string;
  qrisMerchantName: string;
  runningTextEnabled: boolean;
  runningText: string;
  adzanIntroText: string;
  noticeIntroPrefix: string;
  noticeBrandSuffix: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface DonationRecord {
  id: string;
  uid: string;
  donorName: string;
  amount: number;
  method: DonationMethod;
  message: string;
  proofImageUrl: string;
  status: DonationStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
  source?: 'firestore' | 'server';
}

export interface DonorBoardEntry {
  id: string;
  donorName: string;
  amount: number;
  method: DonationMethod;
  message: string;
  verifiedAt: string;
}

export interface LeaderboardRow {
  rank: number;
  donorName: string;
  totalAmount: number;
  donationCount: number;
  latestMessage: string;
  latestVerifiedAt: string;
}

export interface GlobalChatMessage {
  id: string;
  uid: string;
  authorName: string;
  authorBadge: 'owner' | 'donor' | 'member';
  text: string;
  createdAt: string;
  source?: 'firestore' | 'server';
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'emerald',
    name: 'Zamrud Klasik',
    description: 'Hijau zamrud masjid & emas hangat (Default)',
    primary: '#044E3B',
    primaryHover: '#065F46',
    primaryDark: '#022C22',
    primaryDeep: '#021D15',
    accent: '#D4AF37',
    accentDark: '#92400E',
    bg: '#F4F6F4',
    surface: '#FFFFFF',
    softBg: '#EEF3F0',
    text: '#10211B',
    mutedText: '#355449',
    border: 'rgba(4, 78, 59, 0.14)',
    swatches: ['#044E3B', '#D4AF37', '#F4F6F4'],
  },
  {
    id: 'teal-gold',
    name: 'Toska Madinah',
    description: 'Toska jernih menenangkan dengan sentuhan emas',
    primary: '#0C5257',
    primaryHover: '#106B71',
    primaryDark: '#073236',
    primaryDeep: '#042023',
    accent: '#D9A441',
    accentDark: '#854D0E',
    bg: '#F2F7F7',
    surface: '#FFFFFF',
    softBg: '#E8F2F2',
    text: '#0D2325',
    mutedText: '#2F5558',
    border: 'rgba(12, 82, 87, 0.15)',
    swatches: ['#0C5257', '#D9A441', '#F2F7F7'],
  },
  {
    id: 'royal-blue',
    name: 'Biru Haramain',
    description: 'Biru safir elegan penuh ketenangan malam',
    primary: '#1B365D',
    primaryHover: '#244675',
    primaryDark: '#0F2038',
    primaryDeep: '#091426',
    accent: '#DFB14B',
    accentDark: '#854D0E',
    bg: '#F2F5FA',
    surface: '#FFFFFF',
    softBg: '#E7EEF7',
    text: '#0F1F33',
    mutedText: '#334E6D',
    border: 'rgba(27, 54, 93, 0.15)',
    swatches: ['#1B365D', '#DFB14B', '#F2F5FA'],
  },
  {
    id: 'midnight',
    name: 'Malam Qiyamul',
    description: 'Gelap kehijauan lembut tanpa silau, nyaman di mata',
    primary: '#0E4F42',
    primaryHover: '#146656',
    primaryDark: '#07241E',
    primaryDeep: '#041713',
    accent: '#F0C75E',
    accentDark: '#FCD34D',
    bg: '#0B1613',
    surface: '#12241F',
    softBg: '#19302A',
    text: '#ECFDF5',
    mutedText: '#B7D4CA',
    border: 'rgba(167, 243, 208, 0.18)',
    swatches: ['#0B1613', '#12241F', '#F0C75E'],
  },
  {
    id: 'sand-amber',
    name: 'Pasir Nabawi',
    description: 'Nuansa kayu & pasir hangat khas Timur Tengah',
    primary: '#56341C',
    primaryHover: '#6E4324',
    primaryDark: '#361F10',
    primaryDeep: '#23130A',
    accent: '#D49A3A',
    accentDark: '#7C2D12',
    bg: '#F8F4EE',
    surface: '#FFFFFF',
    softBg: '#EFE7DC',
    text: '#28180E',
    mutedText: '#5D402C',
    border: 'rgba(86, 52, 28, 0.16)',
    swatches: ['#56341C', '#D49A3A', '#F8F4EE'],
  },
  {
    id: 'rosewood',
    name: 'Marun Andalusia',
    description: 'Marun anggun terinspirasi arsitektur Alhambra',
    primary: '#5A1F31',
    primaryHover: '#742940',
    primaryDark: '#38121E',
    primaryDeep: '#240A12',
    accent: '#D9AE57',
    accentDark: '#854D0E',
    bg: '#F9F3F5',
    surface: '#FFFFFF',
    softBg: '#F1E6EA',
    text: '#2A111A',
    mutedText: '#623645',
    border: 'rgba(90, 31, 49, 0.16)',
    swatches: ['#5A1F31', '#D9AE57', '#F9F3F5'],
  },
];

export const FONT_PRESETS: FontPreset[] = [
  {
    id: 'jakarta',
    name: 'Jakarta Modern',
    description: 'Bersih, rapi, dan nyaman dibaca di HP (Default)',
    sansFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    displayFamily: '"Cormorant Garamond", Georgia, serif',
    sampleText: 'Bismillahirrahmanirrahim · Sahabat Ibadah',
  },
  {
    id: 'poppins',
    name: 'Poppins Bulat',
    description: 'Tegas, modern, dan ramah di layar kecil',
    sansFamily: '"Poppins", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    displayFamily: '"Poppins", "Plus Jakarta Sans", ui-sans-serif, sans-serif',
    sampleText: 'Bismillahirrahmanirrahim · Sahabat Ibadah',
  },
  {
    id: 'nunito',
    name: 'Nunito Lembut',
    description: 'Ringan, santai, cocok untuk membaca cerita nabi',
    sansFamily: '"Nunito", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    displayFamily: '"Lora", Georgia, serif',
    sampleText: 'Bismillahirrahmanirrahim · Sahabat Ibadah',
  },
  {
    id: 'lora',
    name: 'Lora Editorial',
    description: 'Elegan seperti mushaf cetak dan buku klasik',
    sansFamily: '"Lora", Georgia, serif',
    displayFamily: '"Cormorant Garamond", "Lora", Georgia, serif',
    sampleText: 'Bismillahirrahmanirrahim · Sahabat Ibadah',
  },
  {
    id: 'serif',
    name: 'Merriweather Klasik',
    description: 'Huruf serif tebal berwibawa dan sangat jelas',
    sansFamily: '"Merriweather", Georgia, serif',
    displayFamily: '"Cormorant Garamond", "Merriweather", Georgia, serif',
    sampleText: 'Bismillahirrahmanirrahim · Sahabat Ibadah',
  },
];

export const MIN_DONATION_AMOUNT = 10000;
export const DONATION_PRESET_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000];
export const MAX_LOGO_IMAGE_CHARS = 120000;
export const MAX_QRIS_IMAGE_CHARS = 220000;
export const MAX_PROOF_IMAGE_CHARS = 280000;

export const DEFAULT_APP_LOGO_URL = '/ayo-hijrah-logo.png';

export const DEFAULT_APP_CONFIG: AppGlobalConfig = {
  appName: 'Ayo Hijrah',
  appTagline: "Sahabat Ibadah Harian, Al-Qur'an 114 Surah, Hadits & Panduan Mengaji",
  appLogoUrl: '',
  themeId: 'emerald',
  fontId: 'jakarta',
  donationEnabled: true,
  donationTitle: 'Infaq & Donasi Dukungan Aplikasi',
  donationDescription:
    'Bantu pengembangan dan perawatan aplikasi ibadah agar tetap gratis, bebas iklan, dan bermanfaat bagi semakin banyak umat. Nominal mulai Rp 10.000 seikhlasnya.',
  donationMinAmount: MIN_DONATION_AMOUNT,
  danaNumber: '',
  danaAccountName: 'Owner Ayo Hijrah',
  qrisImageUrl: '',
  qrisMerchantName: 'Ayo Hijrah',
  runningTextEnabled: true,
  runningText:
    'Mari beramal jariyah & dukung pengembangan aplikasi ibadah mulai Rp 10.000 melalui tab Donasi (QRIS & DANA). Jazakallahu khairan kepada seluruh donatur!',
  adzanIntroText:
    'Kita akan mendengarkan kumandang adzan dari aplikasi AYO HIJRAH',
  noticeIntroPrefix: '',
  noticeBrandSuffix: 'dari Aplikasi Ayo Hijrah',
  updatedAt: '',
};

export function isValidThemeId(val: unknown): val is ThemePresetId {
  return THEME_PRESETS.some((p) => p.id === val);
}

export function isValidFontId(val: unknown): val is FontPresetId {
  return FONT_PRESETS.some((p) => p.id === val);
}

export function getThemePreset(id: ThemePresetId): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) || THEME_PRESETS[0];
}

export function getFontPreset(id: FontPresetId): FontPreset {
  return FONT_PRESETS.find((p) => p.id === id) || FONT_PRESETS[0];
}

export function isSafeImageUrl(url: string, maxChars = MAX_PROOF_IMAGE_CHARS): boolean {
  if (!url) return true;
  if (url.length > maxChars) return false;
  if (/^https:\/\/[^\s<>"]+$/i.test(url)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return true;
  return false;
}

export function sanitizeAppConfig(raw: Partial<AppGlobalConfig> | null | undefined): AppGlobalConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APP_CONFIG };
  }
  const cleanName =
    typeof raw.appName === 'string' && raw.appName.trim().length > 0
      ? /^luthfi\s+hijrah$/i.test(raw.appName.trim())
        ? DEFAULT_APP_CONFIG.appName
        : raw.appName.trim().slice(0, 60)
      : DEFAULT_APP_CONFIG.appName;
  const cleanTagline =
    typeof raw.appTagline === 'string'
      ? raw.appTagline.trim().slice(0, 140)
      : DEFAULT_APP_CONFIG.appTagline;
  const cleanTheme: ThemePresetId = isValidThemeId(raw.themeId) ? raw.themeId : 'emerald';
  const cleanFont: FontPresetId = isValidFontId(raw.fontId) ? raw.fontId : 'jakarta';
  const rawMin = Number(raw.donationMinAmount);
  const cleanMin =
    Number.isFinite(rawMin) && rawMin >= MIN_DONATION_AMOUNT && rawMin <= 100000000
      ? Math.round(rawMin)
      : MIN_DONATION_AMOUNT;
  const logoRaw = typeof raw.appLogoUrl === 'string' ? raw.appLogoUrl.trim() : '';
  const cleanLogo = isSafeImageUrl(logoRaw, MAX_LOGO_IMAGE_CHARS) ? logoRaw : '';
  const qrisRaw = typeof raw.qrisImageUrl === 'string' ? raw.qrisImageUrl.trim() : '';
  const cleanQris = isSafeImageUrl(qrisRaw, MAX_QRIS_IMAGE_CHARS) ? qrisRaw : '';

  return {
    appName: cleanName,
    appTagline: cleanTagline || DEFAULT_APP_CONFIG.appTagline,
    appLogoUrl: cleanLogo,
    themeId: cleanTheme,
    fontId: cleanFont,
    donationEnabled: typeof raw.donationEnabled === 'boolean' ? raw.donationEnabled : true,
    donationTitle:
      typeof raw.donationTitle === 'string' && raw.donationTitle.trim()
        ? raw.donationTitle.trim().slice(0, 80)
        : DEFAULT_APP_CONFIG.donationTitle,
    donationDescription:
      typeof raw.donationDescription === 'string'
        ? raw.donationDescription.trim().slice(0, 400)
        : DEFAULT_APP_CONFIG.donationDescription,
    donationMinAmount: cleanMin,
    danaNumber:
      typeof raw.danaNumber === 'string'
        ? raw.danaNumber.trim().replace(/[^\d+\-\s]/g, '').slice(0, 32)
        : '',
    danaAccountName:
      typeof raw.danaAccountName === 'string'
        ? raw.danaAccountName.trim().replace(/^Owner Luthfi Hijrah$/i, DEFAULT_APP_CONFIG.danaAccountName).slice(0, 80)
        : DEFAULT_APP_CONFIG.danaAccountName,
    qrisImageUrl: cleanQris,
    qrisMerchantName:
      typeof raw.qrisMerchantName === 'string'
        ? raw.qrisMerchantName.trim().replace(/^Luthfi Hijrah$/i, cleanName).slice(0, 80)
        : cleanName,
    runningTextEnabled:
      typeof raw.runningTextEnabled === 'boolean' ? raw.runningTextEnabled : true,
    runningText:
      typeof raw.runningText === 'string' && raw.runningText.trim()
        ? raw.runningText.trim().slice(0, 260)
        : DEFAULT_APP_CONFIG.runningText,
    adzanIntroText:
      typeof raw.adzanIntroText === 'string' && raw.adzanIntroText.trim()
        ? raw.adzanIntroText.trim().replace(/LUTHFI HIJRAH/gi, 'AYO HIJRAH').slice(0, 180)
        : DEFAULT_APP_CONFIG.adzanIntroText,
    noticeIntroPrefix:
      typeof raw.noticeIntroPrefix === 'string'
        ? raw.noticeIntroPrefix.trim().replace(/Luthfi Hijrah/gi, 'Ayo Hijrah').slice(0, 120)
        : '',
    noticeBrandSuffix:
      typeof raw.noticeBrandSuffix === 'string'
        ? raw.noticeBrandSuffix.trim().replace(/Luthfi Hijrah/gi, 'Ayo Hijrah').slice(0, 100)
        : DEFAULT_APP_CONFIG.noticeBrandSuffix,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy.slice(0, 128) : undefined,
  };
}

export function aggregateLeaderboard(entries: DonorBoardEntry[]): LeaderboardRow[] {
  const grouped = new Map<
    string,
    {
      donorName: string;
      totalAmount: number;
      donationCount: number;
      latestMessage: string;
      latestVerifiedAt: string;
    }
  >();

  for (const entry of entries) {
    const cleanName = String(entry.donorName || 'Hamba Allah').trim().slice(0, 80) || 'Hamba Allah';
    const key = cleanName.toLowerCase();
    const amt = Number.isFinite(entry.amount) && entry.amount > 0 ? Math.round(entry.amount) : 0;
    if (amt <= 0) continue;

    const existing = grouped.get(key);
    const entryMs = Date.parse(entry.verifiedAt || '') || 0;
    if (!existing) {
      grouped.set(key, {
        donorName: cleanName,
        totalAmount: amt,
        donationCount: 1,
        latestMessage: entry.message ? String(entry.message).trim().slice(0, 160) : '',
        latestVerifiedAt: entry.verifiedAt || '',
      });
    } else {
      existing.totalAmount += amt;
      existing.donationCount += 1;
      const prevMs = Date.parse(existing.latestVerifiedAt || '') || 0;
      if (entryMs >= prevMs) {
        existing.latestVerifiedAt = entry.verifiedAt || existing.latestVerifiedAt;
        if (entry.message && entry.message.trim()) {
          existing.latestMessage = entry.message.trim().slice(0, 160);
        }
      }
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      if (b.donationCount !== a.donationCount) return b.donationCount - a.donationCount;
      return (Date.parse(b.latestVerifiedAt) || 0) - (Date.parse(a.latestVerifiedAt) || 0);
    })
    .map((row, idx) => ({
      rank: idx + 1,
      ...row,
    }));
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  try {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `Rp ${safe.toLocaleString('id-ID')}`;
  }
}

export async function compressImageToDataUrl(
  file: File,
  options: { maxDimension?: number; maxChars?: number; preferCrispQr?: boolean } = {},
): Promise<string> {
  const maxDimension = options.maxDimension ?? (options.preferCrispQr ? 820 : 960);
  const maxChars = options.maxChars ?? (options.preferCrispQr ? MAX_QRIS_IMAGE_CHARS : MAX_PROOF_IMAGE_CHARS);

  if (!file.type.startsWith('image/')) {
    throw new Error('File yang dipilih harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran file terlalu besar (maksimal 15 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const loadToCanvas = (dim: number, whiteBg: boolean): HTMLCanvasElement => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      const ratio = Math.min(1, dim / Math.max(width, height));
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Browser tidak mendukung pemrosesan gambar.');
      }
      if (whiteBg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = !options.preferCrispQr;
      ctx.drawImage(img, 0, 0, width, height);
      return canvas;
    };

    // For QRIS, try crisp PNG first so QR scanner reads edges sharply
    if (options.preferCrispQr) {
      for (const dim of [720, 600, 480]) {
        const canvas = loadToCanvas(dim, true);
        const pngData = canvas.toDataURL('image/png');
        if (pngData.length <= maxChars) {
          return pngData;
        }
      }
    }

    // Fallback to iteratively compressed WebP/JPEG with solid white background
    const dimensions = [maxDimension, Math.round(maxDimension * 0.8), 640, 520, 420];
    const qualities = options.preferCrispQr ? [0.92, 0.86, 0.78, 0.7] : [0.82, 0.72, 0.62, 0.52, 0.42];
    for (const dim of dimensions) {
      const canvas = loadToCanvas(dim, true);
      for (const mime of ['image/jpeg', 'image/webp'] as const) {
        for (const q of qualities) {
          const dataUrl = canvas.toDataURL(mime, q);
          if (dataUrl.startsWith(`data:${mime};base64,`) && dataUrl.length <= maxChars) {
            return dataUrl;
          }
        }
      }
    }

    throw new Error('Gambar terlalu kompleks untuk dikompres. Coba gunakan tangkapan layar yang lebih ringan.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function applyAppThemeAndBrand(config: AppGlobalConfig): void {
  const theme = getThemePreset(config.themeId);
  const font = getFontPreset(config.fontId);
  const root = document.documentElement;

  root.dataset.theme = theme.id;
  root.dataset.font = font.id;
  root.style.setProperty('--lh-primary', theme.primary);
  root.style.setProperty('--lh-primary-hover', theme.primaryHover);
  root.style.setProperty('--lh-primary-dark', theme.primaryDark);
  root.style.setProperty('--lh-primary-deep', theme.primaryDeep);
  root.style.setProperty('--lh-accent', theme.accent);
  root.style.setProperty('--lh-accent-dark', theme.accentDark);
  root.style.setProperty('--lh-bg', theme.bg);
  root.style.setProperty('--lh-surface', theme.surface);
  root.style.setProperty('--lh-soft-bg', theme.softBg);
  root.style.setProperty('--lh-text', theme.text);
  root.style.setProperty('--lh-muted', theme.mutedText);
  root.style.setProperty('--lh-border', theme.border);
  root.style.setProperty('--lh-font-sans', font.sansFamily);
  root.style.setProperty('--lh-font-display', font.displayFamily);
  root.style.setProperty('--font-sans', font.sansFamily);
  root.style.setProperty('--font-display', font.displayFamily);

  document.title = `${config.appName} — Sahabat Ibadah & Al-Qur'an Modern`;

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', theme.primary);
  }
  const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (appleMeta) {
    appleMeta.setAttribute('content', config.appName);
  }

  const safeLogo = config.appLogoUrl && isSafeImageUrl(config.appLogoUrl, MAX_LOGO_IMAGE_CHARS)
    ? config.appLogoUrl
    : '';
  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) {
    if (safeLogo) {
      iconLink.setAttribute('href', safeLogo);
      iconLink.removeAttribute('type');
    } else {
      iconLink.setAttribute('href', DEFAULT_APP_LOGO_URL);
      iconLink.setAttribute('type', 'image/png');
    }
  }
  const appleIconLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIconLink) {
    appleIconLink.setAttribute('href', safeLogo || '/apple-touch-icon.png');
  }
}
