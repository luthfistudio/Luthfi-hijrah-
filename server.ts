import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

interface WhatsAppUserRecord {
  uid: string;
  phone: string;
  displayName: string;
  username?: string;
  photoURL?: string;
  loginMethod: 'whatsapp';
  city?: string;
  lastReadSurah?: number;
  lastReadAyah?: number;
  lastReadSurahName?: string;
  favoriteHadithIds?: string[];
  favoriteDoaIds?: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

interface UsernameUserRecord {
  uid: string;
  username: string;
  displayName: string;
  photoURL?: string;
  passwordHash: string;
  loginMethod: 'username';
  role?: 'owner' | 'user';
  city?: string;
  lastReadSurah?: number;
  lastReadAyah?: number;
  lastReadSurahName?: string;
  favoriteHadithIds?: string[];
  favoriteDoaIds?: string[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

interface PendingOtp {
  code: string;
  fullName: string;
  mode: 'login' | 'register';
  expiresAt: number;
  attempts: number;
}

const OWNER_EMAIL = 'ahmadlthfi10@gmail.com';
const OWNER_USERNAME = 'touwengs';
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, '.data');
const WA_USERS_FILE = path.join(DATA_DIR, 'whatsapp_users.json');
const APP_USERS_FILE = path.join(DATA_DIR, 'app_users.json');
const APP_CONFIG_FILE = path.join(DATA_DIR, 'app_config.json');
const GLOBAL_BRAND_CONFIG_FILE = path.join(DATA_DIR, 'global_app_config.json');
const DONATIONS_FILE = path.join(DATA_DIR, 'donations.json');
const GLOBAL_CHAT_FILE = path.join(DATA_DIR, 'global_chat.json');
const SESSION_COOKIE_NAME = 'luthfi_session';
const RUNTIME_SESSION_FALLBACK = crypto.randomBytes(32).toString('hex');

const VALID_THEME_IDS = new Set([
  'emerald',
  'midnight',
  'teal-gold',
  'royal-blue',
  'sand-amber',
  'rosewood',
]);
const VALID_FONT_IDS = new Set(['jakarta', 'poppins', 'nunito', 'lora', 'serif']);

interface GlobalAppConfigRecord {
  appName: string;
  appTagline: string;
  appLogoUrl: string;
  themeId: string;
  fontId: string;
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

interface GlobalChatServerRecord {
  id: string;
  uid: string;
  authorName: string;
  authorBadge: 'owner' | 'donor' | 'member';
  text: string;
  createdAt: string;
}

interface DonationServerRecord {
  id: string;
  uid: string;
  donorName: string;
  amount: number;
  method: 'qris' | 'dana';
  message: string;
  proofImageUrl: string;
  status: 'pending' | 'verified' | 'rejected';
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

interface AppReleaseConfig {
  githubRepo: string;
  customApkUrl: string;
  updatedAt: string;
}

interface ApkReleaseStatus {
  configured: boolean;
  available: boolean;
  mode?: 'github' | 'custom';
  repo?: string;
  downloadUrl?: string;
  releaseUrl?: string;
  actionsUrl?: string;
  releasesUrl?: string;
  fileName?: string;
  sizeBytes?: number;
  updatedAt?: string;
  reason?: 'not_configured' | 'release_not_found' | 'github_error';
}

const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = fs.existsSync(configPath)
  ? (JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig)
  : { projectId: '' };

const SESSION_SECRET = process.env.SESSION_SECRET || RUNTIME_SESSION_FALLBACK;

const otpStore = new Map<string, PendingOtp>();
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedApkStatus: { cacheKey: string; value: ApkReleaseStatus; expiresAt: number } | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readWhatsAppUsers(): WhatsAppUserRecord[] {
  ensureDataDir();
  if (!fs.existsSync(WA_USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(WA_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WhatsAppUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeWhatsAppUsers(users: WhatsAppUserRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(WA_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function readUsernameUsers(): UsernameUserRecord[] {
  ensureDataDir();
  if (!fs.existsSync(APP_USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(APP_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UsernameUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsernameUsers(users: UsernameUserRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(APP_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function normalizeGitHubRepoSlug(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
        return null;
      }
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length < 2) return null;
      candidate = `${segments[0]}/${segments[1]}`;
    } catch {
      return null;
    }
  }
  candidate = candidate.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(candidate)) {
    return null;
  }
  return candidate;
}

function normalizeHttpUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function readAppReleaseConfig(): AppReleaseConfig {
  ensureDataDir();
  let fileCfg: Partial<AppReleaseConfig> = {};
  if (fs.existsSync(APP_CONFIG_FILE)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(APP_CONFIG_FILE, 'utf8')) as Partial<AppReleaseConfig>;
    } catch {
      fileCfg = {};
    }
  }
  const envRepo =
    normalizeGitHubRepoSlug(process.env.APK_GITHUB_REPO || process.env.VITE_GITHUB_REPO || '') || '';
  const envUrl = normalizeHttpUrl(process.env.APK_DOWNLOAD_URL || '') || '';
  return {
    githubRepo:
      typeof fileCfg.githubRepo === 'string' && fileCfg.githubRepo
        ? fileCfg.githubRepo
        : envRepo,
    customApkUrl:
      typeof fileCfg.customApkUrl === 'string' && fileCfg.customApkUrl
        ? fileCfg.customApkUrl
        : envUrl,
    updatedAt: typeof fileCfg.updatedAt === 'string' ? fileCfg.updatedAt : '',
  };
}

function writeAppReleaseConfig(cfg: AppReleaseConfig): void {
  ensureDataDir();
  fs.writeFileSync(APP_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
  cachedApkStatus = null;
}

const DEFAULT_GLOBAL_BRAND_CONFIG: GlobalAppConfigRecord = {
  appName: 'Luthfi Hijrah',
  appTagline: "Sahabat Ibadah Harian, Al-Qur'an 114 Surah, Hadits & Panduan Mengaji",
  appLogoUrl: '',
  themeId: 'emerald',
  fontId: 'jakarta',
  donationEnabled: true,
  donationTitle: 'Infaq & Donasi Dukungan Aplikasi',
  donationDescription:
    'Bantu pengembangan dan perawatan aplikasi ibadah agar tetap gratis, bebas iklan, dan bermanfaat bagi semakin banyak umat. Nominal mulai Rp 10.000 seikhlasnya.',
  donationMinAmount: 10000,
  danaNumber: '',
  danaAccountName: 'Owner Luthfi Hijrah',
  qrisImageUrl: '',
  qrisMerchantName: 'Luthfi Hijrah',
  runningTextEnabled: true,
  runningText:
    'Mari beramal jariyah & dukung pengembangan aplikasi ibadah mulai Rp 10.000 melalui tab Donasi (QRIS & DANA). Jazakallahu khairan kepada seluruh donatur!',
  adzanIntroText:
    'Kita akan mendengarkan kumandang adzan dari aplikasi LUTHFI HIJRAH',
  noticeIntroPrefix: '',
  noticeBrandSuffix: 'dari Aplikasi Luthfi Hijrah',
  updatedAt: '',
};

function isSafeImageDataUrlOrHttps(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length > maxLen) return '';
  if (/^https:\/\/[^\s<>"]+$/i.test(trimmed)) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return trimmed;
  return '';
}

function sanitizeGlobalBrandConfig(
  raw: Partial<GlobalAppConfigRecord> | null | undefined,
): GlobalAppConfigRecord {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_GLOBAL_BRAND_CONFIG };
  }
  const appName =
    typeof raw.appName === 'string' && raw.appName.trim()
      ? raw.appName.trim().slice(0, 60)
      : DEFAULT_GLOBAL_BRAND_CONFIG.appName;
  const appTagline =
    typeof raw.appTagline === 'string' && raw.appTagline.trim()
      ? raw.appTagline.trim().slice(0, 140)
      : DEFAULT_GLOBAL_BRAND_CONFIG.appTagline;
  const themeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId)
      ? raw.themeId
      : DEFAULT_GLOBAL_BRAND_CONFIG.themeId;
  const fontId =
    typeof raw.fontId === 'string' && VALID_FONT_IDS.has(raw.fontId)
      ? raw.fontId
      : DEFAULT_GLOBAL_BRAND_CONFIG.fontId;
  const minRaw = Number(raw.donationMinAmount);
  const donationMinAmount =
    Number.isFinite(minRaw) && minRaw >= 10000 && minRaw <= 100000000
      ? Math.round(minRaw)
      : 10000;

  return {
    appName,
    appTagline,
    appLogoUrl: isSafeImageDataUrlOrHttps(raw.appLogoUrl, 120000),
    themeId,
    fontId,
    donationEnabled:
      typeof raw.donationEnabled === 'boolean' ? raw.donationEnabled : true,
    donationTitle:
      typeof raw.donationTitle === 'string' && raw.donationTitle.trim()
        ? raw.donationTitle.trim().slice(0, 80)
        : DEFAULT_GLOBAL_BRAND_CONFIG.donationTitle,
    donationDescription:
      typeof raw.donationDescription === 'string'
        ? raw.donationDescription.trim().slice(0, 400)
        : DEFAULT_GLOBAL_BRAND_CONFIG.donationDescription,
    donationMinAmount,
    danaNumber:
      typeof raw.danaNumber === 'string'
        ? raw.danaNumber.trim().replace(/[^\d+\-\s]/g, '').slice(0, 32)
        : '',
    danaAccountName:
      typeof raw.danaAccountName === 'string'
        ? raw.danaAccountName.trim().slice(0, 80)
        : DEFAULT_GLOBAL_BRAND_CONFIG.danaAccountName,
    qrisImageUrl: isSafeImageDataUrlOrHttps(raw.qrisImageUrl, 220000),
    qrisMerchantName:
      typeof raw.qrisMerchantName === 'string'
        ? raw.qrisMerchantName.trim().slice(0, 80)
        : appName,
    runningTextEnabled:
      typeof raw.runningTextEnabled === 'boolean' ? raw.runningTextEnabled : true,
    runningText:
      typeof raw.runningText === 'string' && raw.runningText.trim()
        ? raw.runningText.trim().slice(0, 260)
        : DEFAULT_GLOBAL_BRAND_CONFIG.runningText,
    adzanIntroText:
      typeof raw.adzanIntroText === 'string' && raw.adzanIntroText.trim()
        ? raw.adzanIntroText.trim().slice(0, 180)
        : DEFAULT_GLOBAL_BRAND_CONFIG.adzanIntroText,
    noticeIntroPrefix:
      typeof raw.noticeIntroPrefix === 'string'
        ? raw.noticeIntroPrefix.trim().slice(0, 120)
        : '',
    noticeBrandSuffix:
      typeof raw.noticeBrandSuffix === 'string'
        ? raw.noticeBrandSuffix.trim().slice(0, 100)
        : DEFAULT_GLOBAL_BRAND_CONFIG.noticeBrandSuffix,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy.slice(0, 128) : undefined,
  };
}

function readGlobalBrandConfig(): GlobalAppConfigRecord {
  ensureDataDir();
  if (!fs.existsSync(GLOBAL_BRAND_CONFIG_FILE)) {
    return { ...DEFAULT_GLOBAL_BRAND_CONFIG };
  }
  try {
    const parsed = JSON.parse(
      fs.readFileSync(GLOBAL_BRAND_CONFIG_FILE, 'utf8'),
    ) as Partial<GlobalAppConfigRecord>;
    return sanitizeGlobalBrandConfig(parsed);
  } catch {
    return { ...DEFAULT_GLOBAL_BRAND_CONFIG };
  }
}

function writeGlobalBrandConfig(cfg: GlobalAppConfigRecord): void {
  ensureDataDir();
  fs.writeFileSync(GLOBAL_BRAND_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8');
}

function readDonations(): DonationServerRecord[] {
  ensureDataDir();
  if (!fs.existsSync(DONATIONS_FILE)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DONATIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as DonationServerRecord[]) : [];
  } catch {
    return [];
  }
}

function writeDonations(items: DonationServerRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(DONATIONS_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function readGlobalChat(): GlobalChatServerRecord[] {
  ensureDataDir();
  if (!fs.existsSync(GLOBAL_CHAT_FILE)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(GLOBAL_CHAT_FILE, 'utf8'));
    return Array.isArray(parsed) ? (parsed as GlobalChatServerRecord[]) : [];
  } catch {
    return [];
  }
}

function writeGlobalChat(items: GlobalChatServerRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(GLOBAL_CHAT_FILE, JSON.stringify(items, null, 2), 'utf8');
}

async function resolveApkReleaseStatus(forceRefresh = false): Promise<ApkReleaseStatus> {
  const cfg = readAppReleaseConfig();
  if (cfg.customApkUrl) {
    return {
      configured: true,
      available: true,
      mode: 'custom',
      repo: cfg.githubRepo || undefined,
      downloadUrl: cfg.customApkUrl,
      fileName: 'Luthfi-Hijrah-Android.apk',
      updatedAt: cfg.updatedAt || undefined,
    };
  }

  if (!cfg.githubRepo) {
    return {
      configured: false,
      available: false,
      reason: 'not_configured',
    };
  }

  const cacheKey = cfg.githubRepo;
  if (
    !forceRefresh &&
    cachedApkStatus &&
    cachedApkStatus.cacheKey === cacheKey &&
    cachedApkStatus.expiresAt > Date.now()
  ) {
    return cachedApkStatus.value;
  }

  const ghHeaders = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Luthfi-Hijrah-App',
  };

  interface GitHubReleaseResponse {
    html_url?: string;
    published_at?: string;
    assets?: Array<{
      name?: string;
      size?: number;
      updated_at?: string;
      browser_download_url?: string;
    }>;
  }

  const endpoints = [
    `https://api.github.com/repos/${cfg.githubRepo}/releases/tags/latest-apk`,
    `https://api.github.com/repos/${cfg.githubRepo}/releases/latest`,
  ];

  let result: ApkReleaseStatus = {
    configured: true,
    available: false,
    mode: 'github',
    repo: cfg.githubRepo,
    reason: 'release_not_found',
    actionsUrl: `https://github.com/${cfg.githubRepo}/actions`,
    releasesUrl: `https://github.com/${cfg.githubRepo}/releases`,
  };

  try {
    for (const endpoint of endpoints) {
      const resp = await fetch(endpoint, { headers: ghHeaders });
      if (resp.status === 404) {
        continue;
      }
      if (!resp.ok) {
        result = {
          ...result,
          reason: 'github_error',
        };
        break;
      }
      const data = (await resp.json()) as GitHubReleaseResponse;
      const apkAsset = (data.assets || []).find(
        (asset) => typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.apk') && asset.browser_download_url,
      );
      if (apkAsset && apkAsset.browser_download_url) {
        result = {
          configured: true,
          available: true,
          mode: 'github',
          repo: cfg.githubRepo,
          downloadUrl: apkAsset.browser_download_url,
          releaseUrl: data.html_url || `https://github.com/${cfg.githubRepo}/releases`,
          actionsUrl: `https://github.com/${cfg.githubRepo}/actions`,
          releasesUrl: `https://github.com/${cfg.githubRepo}/releases`,
          fileName: apkAsset.name || 'Luthfi-Hijrah-Android.apk',
          sizeBytes: typeof apkAsset.size === 'number' ? apkAsset.size : undefined,
          updatedAt: apkAsset.updated_at || data.published_at || undefined,
        };
        break;
      }
    }
  } catch {
    result = {
      ...result,
      reason: 'github_error',
    };
  }

  cachedApkStatus = {
    cacheKey,
    value: result,
    expiresAt: Date.now() + (result.available ? 60_000 : 15_000),
  };
  return result;
}

function sanitizeUsernameUser(u: UsernameUserRecord) {
  return {
    uid: u.uid,
    username: u.username,
    displayName: u.displayName,
    ...(u.photoURL ? { photoURL: u.photoURL } : {}),
    loginMethod: 'username' as const,
    isOwner: u.role === 'owner' || u.username === OWNER_USERNAME,
    city: u.city,
    lastReadSurah: u.lastReadSurah,
    lastReadAyah: u.lastReadAyah,
    lastReadSurahName: u.lastReadSurahName,
    favoriteHadithIds: u.favoriteHadithIds || [],
    favoriteDoaIds: u.favoriteDoaIds || [],
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function validateSafePhotoUrl(input: unknown): { valid: boolean; value?: string } {
  if (input === undefined) return { valid: true };
  if (typeof input !== 'string') return { valid: false };
  const trimmed = input.trim();
  if (!trimmed) return { valid: true, value: '' };
  if (trimmed.length > 32768) return { valid: false };
  if (
    /^https:\/\/[^\s]+$/i.test(trimmed) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return { valid: true, value: trimmed };
  }
  return { valid: false };
}

function isEnvOwnerPasscodeConfigured(): boolean {
  return (process.env.OWNER_PASSCODE || '').trim().length >= 6;
}

function verifyEnvOwnerPasscode(candidate: string): boolean {
  const configured = (process.env.OWNER_PASSCODE || '').trim();
  if (configured.length < 6) return false;
  const expectedDigest = crypto.createHash('sha256').update(configured).digest();
  const actualDigest = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

function normalizeUsername(input: string): string | null {
  const cleaned = input.trim().toLowerCase().replace(/\s+/g, '_');
  if (!/^[a-z0-9_]{3,32}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const expectedBuf = Buffer.from(hexHash, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  if (!digits) return null;
  let cleaned = digits;
  if (cleaned.startsWith('0')) {
    cleaned = '+62' + cleaned.slice(1);
  } else if (cleaned.startsWith('62')) {
    cleaned = '+' + cleaned;
  } else if (!cleaned.startsWith('+')) {
    cleaned = '+62' + cleaned;
  }
  const justNums = cleaned.replace(/\D/g, '');
  if (justNums.length < 9 || justNums.length > 15) {
    return null;
  }
  return '+' + justNums;
}

function signSessionToken(payloadObj: { uid: string; method: 'username' | 'whatsapp'; sub: string }): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...payloadObj,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string,
): { uid: string; method: 'username' | 'whatsapp'; sub: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: string;
      method?: 'username' | 'whatsapp';
      sub?: string;
      phone?: string;
      exp: number;
    };
    if (!parsed.uid || parsed.exp < Date.now()) return null;
    const method = parsed.method || 'whatsapp';
    const sub = parsed.sub || parsed.phone || '';
    return { uid: parsed.uid, method, sub };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || forwarded.includes('https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = 60 * 60 * 24 * 30;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

const DEFAULT_ALLOWED_CORS_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function getAllowedCorsOrigins(): Set<string> {
  const set = new Set<string>(DEFAULT_ALLOWED_CORS_ORIGINS);
  const envRaw = String(process.env.ALLOWED_ORIGINS || '').trim();
  if (envRaw) {
    for (const part of envRaw.split(',')) {
      const cleaned = part.trim().replace(/\/+$/, '');
      if (cleaned) set.add(cleaned);
    }
  }
  return set;
}

function isAllowedCrossOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  return getAllowedCorsOrigins().has(origin.trim().replace(/\/+$/, ''));
}

function isTrustedCsrfRequest(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'LuthfiHijrahApp') {
    return true;
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ') && authHeader.slice(7).trim().length > 10) {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    if (isAllowedCrossOrigin(origin)) {
      return true;
    }
    try {
      const originHost = new URL(origin).host;
      return originHost === String(host);
    } catch {
      return false;
    }
  }
  return false;
}

function extractVerifiedSession(req: Request): {
  uid: string;
  method: 'username' | 'whatsapp';
  sub: string;
} | null {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (bearer) {
    const parsedBearer = verifySessionToken(bearer);
    if (parsedBearer) return parsedBearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const parsed = verifySessionToken(cookieToken);
    if (parsed) return parsed;
  }
  return null;
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && cachedCerts.expiresAt > Date.now()) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Gagal memuat sertifikat verifikasi Firebase');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
  return certs;
}

async function verifyFirebaseIdToken(idToken: string): Promise<{
  uid: string;
  email?: string;
  email_verified?: boolean;
}> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error(
      'Sesi Owner tidak valid atau sudah berakhir. Silakan klik foto profil → Keluar (Logout), lalu masuk kembali dengan akun @TOUWENGS atau Google Owner (ahmadlthfi10@gmail.com).',
    );
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Algoritma token tidak didukung');
  }
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Kunci publik Firebase tidak ditemukan');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const signature = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(cert, signature)) {
    throw new Error('Tanda tangan token tidak valid');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const projectId = firebaseConfig.projectId;
  if (!projectId) {
    throw new Error('Konfigurasi Firebase projectId tidak ditemukan');
  }
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Audience atau issuer token tidak cocok');
  }
  if (!payload.sub || !payload.exp || payload.exp <= nowSec) {
    throw new Error('Token sudah kedaluwarsa');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    email_verified: payload.email_verified,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin && isAllowedCrossOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'luthfi-hijrah' });
  });

  // Safe allowlisted Indonesian TTS proxy for Baca Arti (no user-supplied host/URL)
  const ttsCache = new Map<string, Buffer>();
  const TTS_MAX_CACHE = 60;
  const TTS_MAX_BYTES = 512 * 1024;
  app.get('/api/tts', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.query.text === 'string' ? req.query.text : '';
      const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'id';
      const ttsLang = rawLang === 'ar' || rawLang.startsWith('ar-') ? 'ar' : 'id';
      const clean = rawText
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean || clean.length > 220) {
        res.status(400).json({ error: 'Teks TTS tidak valid (1–220 karakter).' });
        return;
      }

      const cacheKey = `${ttsLang}:${clean}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(cached);
        return;
      }

      const ttsUrl = new URL('https://translate.googleapis.com/translate_tts');
      ttsUrl.searchParams.set('ie', 'UTF-8');
      ttsUrl.searchParams.set('tl', ttsLang);
      ttsUrl.searchParams.set('client', 'tw-ob');
      ttsUrl.searchParams.set('q', clean);

      const upstream = await fetch(ttsUrl.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36',
          Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.5',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Layanan suara terjemahan sedang sibuk.' });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > TTS_MAX_BYTES) {
        res.status(502).json({ error: 'Ukuran audio terjemahan tidak valid.' });
        return;
      }

      const audioBuf = Buffer.from(arrayBuf);
      if (ttsCache.size >= TTS_MAX_CACHE) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey !== undefined) {
          ttsCache.delete(oldestKey);
        }
      }
      ttsCache.set(cacheKey, audioBuf);

      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioBuf);
    } catch {
      res.status(502).json({ error: 'Gagal memuat suara terjemahan.' });
    }
  });

  // Owner First-Run Bootstrap Status (never exposes secrets)
  app.get('/api/auth/owner/status', (_req: Request, res: Response) => {
    const envConfigured = isEnvOwnerPasscodeConfigured();
    const users = readUsernameUsers();
    const claimed = users.some((u) => u.username === OWNER_USERNAME);
    res.json({
      claimed: claimed || envConfigured,
      envConfigured,
      needsClaim: !envConfigured && !claimed,
    });
  });

  // One-Time Owner Claim for username TOUWENGS (locks permanently once claimed or OWNER_PASSCODE is set)
  app.post('/api/auth/owner/claim', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    if (isEnvOwnerPasscodeConfigured()) {
      res.status(403).json({
        error: 'Kata sandi Owner sudah dikonfigurasi di server. Silakan langsung masuk.',
      });
      return;
    }

    const body = (req.body || {}) as {
      username?: string;
      displayName?: string;
      password?: string;
    };
    const username = normalizeUsername(String(body.username || ''));
    if (username !== OWNER_USERNAME) {
      res.status(400).json({ error: 'Username aktivasi Owner harus TOUWENGS.' });
      return;
    }

    const password = String(body.password || '');
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi Owner minimal 6 karakter.' });
      return;
    }

    const users = readUsernameUsers();
    if (users.some((u) => u.username === OWNER_USERNAME)) {
      res.status(409).json({
        error: 'Akun Owner TOUWENGS sudah pernah diaktifkan. Silakan masuk dengan kata sandi Owner.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const displayName = String(body.displayName || '').trim().slice(0, 120) || 'Owner Luthfi Hijrah';
    const ownerRecord: UsernameUserRecord = {
      uid: 'owner_touwengs',
      username: OWNER_USERNAME,
      displayName,
      passwordHash: hashPassword(password),
      loginMethod: 'username',
      role: 'owner',
      city: 'Jakarta',
      favoriteHadithIds: [],
      favoriteDoaIds: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    };

    users.push(ownerRecord);
    writeUsernameUsers(users);

    const token = signSessionToken({
      uid: ownerRecord.uid,
      method: 'username',
      sub: ownerRecord.username,
    });
    setSessionCookie(req, res, token);
    res.json({ ok: true, token, user: sanitizeUsernameUser(ownerRecord) });
  });

  // Username & Password Registration (stored in .data/app_users.json with scrypt hash)
  app.post('/api/auth/username/register', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }

    const body = (req.body || {}) as {
      username?: string;
      displayName?: string;
      password?: string;
      city?: string;
    };

    const username = normalizeUsername(String(body.username || ''));
    if (!username) {
      res.status(400).json({
        error: 'Username harus 3–32 karakter (hanya huruf kecil, angka, dan garis bawah _).',
      });
      return;
    }

    if (username === OWNER_USERNAME) {
      res.status(403).json({
        error: 'Username ini dicadangkan. Silakan pilih username lain atau masuk lewat tab Masuk Username.',
      });
      return;
    }

    const displayName = String(body.displayName || '').trim().slice(0, 120);
    if (!displayName) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }

    const password = String(body.password || '');
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const users = readUsernameUsers();
    if (users.some((u) => u.username === username)) {
      res.status(409).json({ error: `Username "${username}" sudah digunakan. Silakan pilih username lain.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const uid = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const newRecord: UsernameUserRecord = {
      uid,
      username,
      displayName,
      passwordHash: hashPassword(password),
      loginMethod: 'username',
      role: 'user',
      city: typeof body.city === 'string' && body.city ? body.city.slice(0, 80) : 'Jakarta',
      favoriteHadithIds: [],
      favoriteDoaIds: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      lastLoginAt: nowIso,
    };

    users.push(newRecord);
    writeUsernameUsers(users);

    const token = signSessionToken({ uid: newRecord.uid, method: 'username', sub: newRecord.username });
    setSessionCookie(req, res, token);
    res.json({ ok: true, token, user: sanitizeUsernameUser(newRecord) });
  });

  // Username & Password Login (supports reserved Owner username TOUWENGS)
  app.post('/api/auth/username/login', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }

    const body = (req.body || {}) as { username?: string; password?: string };
    const username = normalizeUsername(String(body.username || ''));
    const password = String(body.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
      return;
    }

    const users = readUsernameUsers();

    // Special handling for Owner username TOUWENGS (case-insensitive)
    if (username === OWNER_USERNAME) {
      const nowIso = new Date().toISOString();
      const idx = users.findIndex((u) => u.username === OWNER_USERNAME);

      if (isEnvOwnerPasscodeConfigured()) {
        if (!verifyEnvOwnerPasscode(password)) {
          res.status(401).json({ error: 'Kata sandi Owner TOUWENGS tidak sesuai.' });
          return;
        }
        let ownerRecord: UsernameUserRecord;
        if (idx >= 0) {
          ownerRecord = {
            ...users[idx],
            role: 'owner',
            lastLoginAt: nowIso,
            updatedAt: nowIso,
          };
          users[idx] = ownerRecord;
        } else {
          ownerRecord = {
            uid: 'owner_touwengs',
            username: OWNER_USERNAME,
            displayName: 'Owner Luthfi Hijrah',
            passwordHash: hashPassword(password),
            loginMethod: 'username',
            role: 'owner',
            city: 'Jakarta',
            favoriteHadithIds: [],
            favoriteDoaIds: [],
            createdAt: nowIso,
            updatedAt: nowIso,
            lastLoginAt: nowIso,
          };
          users.push(ownerRecord);
        }
        writeUsernameUsers(users);
        const token = signSessionToken({
          uid: ownerRecord.uid,
          method: 'username',
          sub: ownerRecord.username,
        });
        setSessionCookie(req, res, token);
        res.json({ ok: true, token, user: sanitizeUsernameUser(ownerRecord) });
        return;
      }

      if (idx < 0) {
        res.status(404).json({
          error: 'Akun Owner TOUWENGS belum diaktifkan. Buat kata sandi Owner terlebih dahulu.',
          needsOwnerClaim: true,
        });
        return;
      }

      if (!verifyPassword(password, users[idx].passwordHash)) {
        res.status(401).json({ error: 'Kata sandi Owner TOUWENGS tidak sesuai.' });
        return;
      }

      users[idx] = {
        ...users[idx],
        role: 'owner',
        lastLoginAt: nowIso,
        updatedAt: nowIso,
      };
      writeUsernameUsers(users);

      const token = signSessionToken({
        uid: users[idx].uid,
        method: 'username',
        sub: users[idx].username,
      });
      setSessionCookie(req, res, token);
      res.json({ ok: true, token, user: sanitizeUsernameUser(users[idx]) });
      return;
    }

    const idx = users.findIndex((u) => u.username === username);
    if (idx < 0 || !verifyPassword(password, users[idx].passwordHash)) {
      res.status(401).json({ error: 'Username atau kata sandi tidak sesuai.' });
      return;
    }

    const nowIso = new Date().toISOString();
    users[idx] = {
      ...users[idx],
      lastLoginAt: nowIso,
      updatedAt: nowIso,
    };
    writeUsernameUsers(users);

    const token = signSessionToken({
      uid: users[idx].uid,
      method: 'username',
      sub: users[idx].username,
    });
    setSessionCookie(req, res, token);
    res.json({ ok: true, token, user: sanitizeUsernameUser(users[idx]) });
  });

  // Current Server Cookie Session (Username or WhatsApp)
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const verified = extractVerifiedSession(req);
    if (!verified) {
      res.status(401).json({ error: 'Belum masuk' });
      return;
    }

    if (verified.method === 'username') {
      const users = readUsernameUsers();
      const user = users.find((u) => u.uid === verified.uid);
      if (!user) {
        res.status(404).json({ error: 'Akun tidak ditemukan' });
        return;
      }
      res.json({ user: sanitizeUsernameUser(user) });
      return;
    }

    const waUsers = readWhatsAppUsers();
    const waUser = waUsers.find((u) => u.uid === verified.uid);
    if (!waUser) {
      res.status(404).json({ error: 'Akun tidak ditemukan' });
      return;
    }
    res.json({ user: waUser });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.patch('/api/auth/profile', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    const verified = extractVerifiedSession(req);
    if (!verified) {
      res.status(401).json({ error: 'Sesi tidak valid' });
      return;
    }

    const body = (req.body || {}) as {
      username?: string;
      displayName?: string;
      photoURL?: string;
      city?: string;
      lastReadSurah?: number;
      lastReadAyah?: number;
      lastReadSurahName?: string;
      favoriteHadithIds?: string[];
      favoriteDoaIds?: string[];
    };

    const photoCheck = validateSafePhotoUrl(body.photoURL);
    if (!photoCheck.valid) {
      res.status(400).json({ error: 'Format atau ukuran foto profil tidak valid (maksimal 32 KB, JPG/PNG/WebP).' });
      return;
    }

    if (verified.method === 'username') {
      const users = readUsernameUsers();
      const idx = users.findIndex((u) => u.uid === verified.uid);
      if (idx < 0) {
        res.status(404).json({ error: 'Akun tidak ditemukan' });
        return;
      }

      let nextUsername = users[idx].username;
      if (typeof body.username === 'string' && body.username.trim()) {
        const normalized = normalizeUsername(body.username);
        if (!normalized) {
          res.status(400).json({ error: 'Format username tidak valid (3–32 huruf kecil/angka/_).' });
          return;
        }
        if (normalized === OWNER_USERNAME && users[idx].username !== OWNER_USERNAME) {
          res.status(403).json({ error: 'Username ini dicadangkan untuk Owner.' });
          return;
        }
        if (users.some((u, i) => i !== idx && u.username === normalized)) {
          res.status(409).json({ error: 'Username sudah dipakai pengguna lain.' });
          return;
        }
        nextUsername = normalized;
      }

      const updated: UsernameUserRecord = {
        ...users[idx],
        username: nextUsername,
        ...(typeof body.displayName === 'string' && body.displayName.trim()
          ? { displayName: body.displayName.trim().slice(0, 120) }
          : {}),
        ...(photoCheck.value !== undefined ? { photoURL: photoCheck.value } : {}),
        ...(typeof body.city === 'string' ? { city: body.city.slice(0, 80) } : {}),
        ...(typeof body.lastReadSurah === 'number' ? { lastReadSurah: body.lastReadSurah } : {}),
        ...(typeof body.lastReadAyah === 'number' ? { lastReadAyah: body.lastReadAyah } : {}),
        ...(typeof body.lastReadSurahName === 'string'
          ? { lastReadSurahName: body.lastReadSurahName.slice(0, 80) }
          : {}),
        ...(Array.isArray(body.favoriteHadithIds)
          ? {
              favoriteHadithIds: body.favoriteHadithIds
                .filter((x): x is string => typeof x === 'string')
                .slice(0, 200),
            }
          : {}),
        ...(Array.isArray(body.favoriteDoaIds)
          ? {
              favoriteDoaIds: body.favoriteDoaIds
                .filter((x): x is string => typeof x === 'string')
                .slice(0, 200),
            }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      users[idx] = updated;
      writeUsernameUsers(users);
      res.json({ user: sanitizeUsernameUser(updated) });
      return;
    }

    const waUsers = readWhatsAppUsers();
    const idx = waUsers.findIndex((u) => u.uid === verified.uid);
    if (idx < 0) {
      res.status(404).json({ error: 'Akun WhatsApp tidak ditemukan' });
      return;
    }

    const nextWaUsername = typeof body.username === 'string' ? normalizeUsername(body.username) : null;
    if (nextWaUsername === OWNER_USERNAME) {
      res.status(403).json({ error: 'Username ini dicadangkan untuk Owner.' });
      return;
    }

    const updatedWa: WhatsAppUserRecord = {
      ...waUsers[idx],
      ...(nextWaUsername ? { username: nextWaUsername } : {}),
      ...(typeof body.displayName === 'string' && body.displayName.trim()
        ? { displayName: body.displayName.trim().slice(0, 120) }
        : {}),
      ...(photoCheck.value !== undefined ? { photoURL: photoCheck.value } : {}),
      ...(typeof body.city === 'string' ? { city: body.city.slice(0, 80) } : {}),
      ...(typeof body.lastReadSurah === 'number' ? { lastReadSurah: body.lastReadSurah } : {}),
      ...(typeof body.lastReadAyah === 'number' ? { lastReadAyah: body.lastReadAyah } : {}),
      ...(typeof body.lastReadSurahName === 'string'
        ? { lastReadSurahName: body.lastReadSurahName.slice(0, 80) }
        : {}),
      ...(Array.isArray(body.favoriteHadithIds)
        ? {
            favoriteHadithIds: body.favoriteHadithIds
              .filter((x): x is string => typeof x === 'string')
              .slice(0, 200),
          }
        : {}),
      ...(Array.isArray(body.favoriteDoaIds)
        ? {
            favoriteDoaIds: body.favoriteDoaIds
              .filter((x): x is string => typeof x === 'string')
              .slice(0, 200),
          }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    waUsers[idx] = updatedWa;
    writeWhatsAppUsers(waUsers);
    res.json({ user: updatedWa });
  });

  app.post('/api/auth/whatsapp/request-otp', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    const body = (req.body || {}) as {
      phone?: string;
      fullName?: string;
      mode?: 'login' | 'register';
    };
    const normalized = normalizePhone(String(body.phone || ''));
    if (!normalized) {
      res.status(400).json({ error: 'Nomor WhatsApp tidak valid. Gunakan format seperti 081234567890.' });
      return;
    }

    const mode = body.mode === 'register' ? 'register' : 'login';
    const fullName = String(body.fullName || '').trim().slice(0, 120);
    const users = readWhatsAppUsers();
    const existingUser = users.find((u) => u.phone === normalized);

    if (mode === 'register' && !fullName) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi untuk registrasi WhatsApp.' });
      return;
    }
    if (mode === 'login' && !existingUser && !fullName) {
      res.status(404).json({
        error: 'Nomor WhatsApp belum terdaftar. Silakan pindah ke tab Daftar WhatsApp terlebih dahulu.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(normalized, {
      code,
      fullName: fullName || existingUser?.displayName || 'Sahabat Hijrah',
      mode,
      expiresAt: Date.now() + 5 * 60 * 1000,
      attempts: 0,
    });

    const waDigits = normalized.replace(/\D/g, '');
    const waText = encodeURIComponent(
      `Assalamu'alaikum, kode verifikasi Luthfi Hijrah saya adalah ${code}`,
    );

    res.json({
      ok: true,
      normalizedPhone: normalized,
      demoOtp: code,
      whatsappUrl: `https://wa.me/${waDigits}?text=${waText}`,
      expiresInSeconds: 300,
    });
  });

  app.post('/api/auth/whatsapp/verify-otp', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    const body = (req.body || {}) as { phone?: string; code?: string; city?: string; username?: string };
    const normalized = normalizePhone(String(body.phone || ''));
    const code = String(body.code || '').trim();

    if (!normalized || !code) {
      res.status(400).json({ error: 'Nomor WhatsApp dan kode OTP wajib diisi.' });
      return;
    }

    const pending = otpStore.get(normalized);
    if (!pending || pending.expiresAt < Date.now()) {
      otpStore.delete(normalized);
      res.status(400).json({ error: 'Kode OTP sudah kedaluwarsa. Silakan minta kode baru.' });
      return;
    }

    pending.attempts += 1;
    if (pending.attempts > 5) {
      otpStore.delete(normalized);
      res.status(429).json({ error: 'Terlalu banyak percobaan OTP. Silakan minta kode baru.' });
      return;
    }

    if (pending.code !== code) {
      res.status(401).json({ error: 'Kode OTP tidak sesuai. Silakan periksa kembali.' });
      return;
    }

    otpStore.delete(normalized);
    const now = new Date().toISOString();
    const users = readWhatsAppUsers();
    const idx = users.findIndex((u) => u.phone === normalized);
    const requestedUsername = body.username ? normalizeUsername(body.username) : null;

    let record: WhatsAppUserRecord;
    if (idx >= 0) {
      record = {
        ...users[idx],
        displayName: pending.mode === 'register' ? pending.fullName : users[idx].displayName,
        ...(requestedUsername ? { username: requestedUsername } : {}),
        city: body.city ? String(body.city).slice(0, 80) : users[idx].city,
        updatedAt: now,
        lastLoginAt: now,
      };
      users[idx] = record;
    } else {
      const uid = `wa_${crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16)}`;
      const fallbackUsername =
        requestedUsername ||
        normalizeUsername(pending.fullName.replace(/[^a-zA-Z0-9_]/g, '_')) ||
        `jamaah_${uid.slice(3, 9)}`;
      record = {
        uid,
        phone: normalized,
        displayName: pending.fullName,
        username: fallbackUsername,
        loginMethod: 'whatsapp',
        city: body.city ? String(body.city).slice(0, 80) : 'Jakarta',
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };
      users.push(record);
    }

    writeWhatsAppUsers(users);
    const token = signSessionToken({ uid: record.uid, method: 'whatsapp', sub: record.phone });
    setSessionCookie(req, res, token);
    res.json({ ok: true, token, user: record });
  });

  app.get('/api/auth/whatsapp/me', (req: Request, res: Response) => {
    const verified = extractVerifiedSession(req);
    if (!verified || verified.method !== 'whatsapp') {
      res.status(401).json({ error: 'Sesi WhatsApp tidak valid' });
      return;
    }
    const users = readWhatsAppUsers();
    const user = users.find((u) => u.uid === verified.uid);
    if (!user) {
      res.status(404).json({ error: 'Akun WhatsApp tidak ditemukan' });
      return;
    }
    res.json({ user });
  });

  app.patch('/api/auth/whatsapp/progress', (req: Request, res: Response) => {
    if (!isTrustedCsrfRequest(req)) {
      res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
      return;
    }
    const verified = extractVerifiedSession(req);
    if (!verified || verified.method !== 'whatsapp') {
      res.status(401).json({ error: 'Sesi WhatsApp tidak valid' });
      return;
    }
    const body = (req.body || {}) as {
      lastReadSurah?: number;
      lastReadAyah?: number;
      lastReadSurahName?: string;
      city?: string;
    };
    const users = readWhatsAppUsers();
    const idx = users.findIndex((u) => u.uid === verified.uid);
    if (idx < 0) {
      res.status(404).json({ error: 'Akun WhatsApp tidak ditemukan' });
      return;
    }

    const updated: WhatsAppUserRecord = {
      ...users[idx],
      ...(typeof body.lastReadSurah === 'number' ? { lastReadSurah: body.lastReadSurah } : {}),
      ...(typeof body.lastReadAyah === 'number' ? { lastReadAyah: body.lastReadAyah } : {}),
      ...(typeof body.lastReadSurahName === 'string'
        ? { lastReadSurahName: body.lastReadSurahName.slice(0, 80) }
        : {}),
      ...(typeof body.city === 'string' ? { city: body.city.slice(0, 80) } : {}),
      updatedAt: new Date().toISOString(),
    };
    users[idx] = updated;
    writeWhatsAppUsers(users);
    res.json({ user: updated });
  });

  const OWNER_SESSION_EXPIRED_MSG =
    'Sesi Owner sudah berakhir atau belum terverifikasi. Silakan klik foto profil → Keluar (Logout), lalu masuk kembali dengan akun @TOUWENGS atau Google Owner (ahmadlthfi10@gmail.com).';

  async function verifyOwnerAccess(req: Request): Promise<boolean> {
    const session = extractVerifiedSession(req);
    if (session && session.method === 'username' && session.sub === OWNER_USERNAME) {
      const ownerRecord = readUsernameUsers().find((u) => u.uid === session.uid);
      if (ownerRecord && ownerRecord.username === OWNER_USERNAME && ownerRecord.role === 'owner') {
        return true;
      }
    }

    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    // Custom @touwengs HMAC session tokens have 2 parts (payload.sig), not 3 JWT parts.
    // Never pass a non-JWT or stale session token into Firebase ID token verification.
    if (!idToken || idToken.split('.').length !== 3) {
      return false;
    }
    try {
      const decoded = await verifyFirebaseIdToken(idToken);
      return decoded.email === OWNER_EMAIL && decoded.email_verified === true;
    } catch {
      return false;
    }
  }

  // Public Android APK Release status for web download button
  app.get('/api/app/apk-release', async (req: Request, res: Response) => {
    try {
      const refresh = req.query.refresh === '1';
      const status = await resolveApkReleaseStatus(refresh);
      res.json(status);
    } catch {
      res.json({ configured: false, available: false, reason: 'github_error' });
    }
  });

  // Owner-only APK Release / GitHub repository configuration
  app.get('/api/owner/apk-config', async (req: Request, res: Response) => {
    try {
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const config = readAppReleaseConfig();
      const status = await resolveApkReleaseStatus(true);
      res.json({ config, status });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : OWNER_SESSION_EXPIRED_MSG,
      });
    }
  });

  app.put('/api/owner/apk-config', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }

      const body = (req.body || {}) as { githubRepo?: string; customApkUrl?: string };
      const rawRepo = String(body.githubRepo || '').trim();
      const rawCustomUrl = String(body.customApkUrl || '').trim();

      let normalizedRepo = '';
      if (rawRepo) {
        const parsedRepo = normalizeGitHubRepoSlug(rawRepo);
        if (!parsedRepo) {
          res.status(400).json({
            error: 'Format repositori GitHub tidak valid. Contoh: username/luthfi-hijrah atau https://github.com/username/luthfi-hijrah',
          });
          return;
        }
        normalizedRepo = parsedRepo;
      }

      let normalizedCustomUrl = '';
      if (rawCustomUrl) {
        const parsedUrl = normalizeHttpUrl(rawCustomUrl);
        if (!parsedUrl) {
          res.status(400).json({
            error: 'Format URL APK langsung tidak valid. Awali dengan https://',
          });
          return;
        }
        normalizedCustomUrl = parsedUrl;
      }

      const nextConfig: AppReleaseConfig = {
        githubRepo: normalizedRepo,
        customApkUrl: normalizedCustomUrl,
        updatedAt: new Date().toISOString(),
      };
      writeAppReleaseConfig(nextConfig);
      const status = await resolveApkReleaseStatus(true);
      res.json({ ok: true, config: nextConfig, status });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan APK',
      });
    }
  });

  app.get('/api/owner/whatsapp-users', async (req: Request, res: Response) => {
    try {
      const authorizedOwner = await verifyOwnerAccess(req);
      if (!authorizedOwner) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }

      const waUsers = readWhatsAppUsers().map((u) => ({
        uid: u.uid,
        username: u.username,
        displayName: u.displayName,
        photoURL: u.photoURL,
        phone: u.phone,
        loginMethod: 'whatsapp' as const,
        city: u.city,
        lastReadSurahName: u.lastReadSurahName,
        lastReadAyah: u.lastReadAyah,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
      }));
      const usernameUsers = readUsernameUsers().map((u) => ({
        uid: u.uid,
        username: u.username,
        displayName: u.displayName,
        photoURL: u.photoURL,
        phone: `@${u.username}`,
        loginMethod: 'username' as const,
        city: u.city,
        lastReadSurahName: u.lastReadSurahName,
        lastReadAyah: u.lastReadAyah,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
      }));
      const combined = [...waUsers, ...usernameUsers].sort(
        (a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime(),
      );
      res.json({ users: combined });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : 'Verifikasi owner gagal',
      });
    }
  });

  async function resolveRequestUid(req: Request): Promise<string | null> {
    const session = extractVerifiedSession(req);
    if (session?.uid) return session.uid;
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!bearer) return null;
    try {
      const decoded = await verifyFirebaseIdToken(bearer);
      return decoded.uid || null;
    } catch {
      return null;
    }
  }

  // Public global branding, theme, font, and donation configuration
  app.get('/api/app-config', (_req: Request, res: Response) => {
    res.json({ config: readGlobalBrandConfig() });
  });

  // Owner-only global branding, theme, font, and donation payment settings
  app.put('/api/owner/app-config', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const body = (req.body || {}) as Partial<GlobalAppConfigRecord>;
      const prev = readGlobalBrandConfig();
      const rawQris =
        typeof body.qrisImageUrl === 'string' ? body.qrisImageUrl.trim() : prev.qrisImageUrl;
      if (rawQris && !isSafeImageDataUrlOrHttps(rawQris, 220000)) {
        res.status(400).json({
          error: 'Gambar QRIS tidak valid atau ukurannya melebihi batas kompresi.',
        });
        return;
      }
      const next = sanitizeGlobalBrandConfig({
        ...prev,
        ...body,
        qrisImageUrl: rawQris,
        updatedAt: new Date().toISOString(),
        updatedBy: (await resolveRequestUid(req)) || 'owner',
      });
      writeGlobalBrandConfig(next);
      res.json({ ok: true, config: next });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan aplikasi.',
      });
    }
  });

  // Authenticated user submits donation transfer proof
  app.post('/api/donations', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const uid = await resolveRequestUid(req);
      if (!uid) {
        res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk mengirim bukti donasi.' });
        return;
      }
      const cfg = readGlobalBrandConfig();
      if (!cfg.donationEnabled) {
        res.status(400).json({ error: 'Layanan donasi sedang ditutup sementara.' });
        return;
      }

      const body = (req.body || {}) as {
        id?: string;
        donorName?: string;
        amount?: number;
        method?: string;
        message?: string;
        proofImageUrl?: string;
      };
      const donorName = String(body.donorName || '').trim().slice(0, 80);
      if (!donorName) {
        res.status(400).json({ error: 'Nama donatur wajib diisi.' });
        return;
      }
      const amount = Math.round(Number(body.amount));
      const minAllowed = Math.max(10000, cfg.donationMinAmount || 10000);
      if (!Number.isFinite(amount) || amount < minAllowed || amount > 1000000000) {
        res.status(400).json({
          error: `Nominal donasi minimal Rp ${minAllowed.toLocaleString('id-ID')}.`,
        });
        return;
      }
      const method = body.method === 'dana' ? 'dana' : body.method === 'qris' ? 'qris' : null;
      if (!method) {
        res.status(400).json({ error: 'Metode pembayaran harus QRIS atau DANA.' });
        return;
      }
      const proofImageUrl = isSafeImageDataUrlOrHttps(body.proofImageUrl, 280000);
      if (!proofImageUrl) {
        res.status(400).json({
          error: 'Bukti transfer wajib berupa gambar valid (JPG/PNG/WebP).',
        });
        return;
      }
      const message = String(body.message || '').trim().slice(0, 300);
      const customId =
        typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(body.id)
          ? body.id
          : `don_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const nowIso = new Date().toISOString();

      const record: DonationServerRecord = {
        id: customId,
        uid,
        donorName,
        amount,
        method,
        message,
        proofImageUrl,
        status: 'pending',
        adminNote: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const existing = readDonations().filter((d) => d.id !== record.id);
      existing.unshift(record);
      writeDonations(existing.slice(0, 1000));
      res.status(201).json({ ok: true, donation: record });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengirim bukti donasi.',
      });
    }
  });

  // Current authenticated user reads their own donation history
  app.get('/api/donations/mine', async (req: Request, res: Response) => {
    const uid = await resolveRequestUid(req);
    if (!uid) {
      res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
      return;
    }
    const mine = readDonations()
      .filter((d) => d.uid === uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ donations: mine });
  });

  // Owner lists all donations
  app.get('/api/owner/donations', async (req: Request, res: Response) => {
    try {
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const list = readDonations().sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      res.json({ donations: list });
    } catch {
      res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
    }
  });

  // Owner verifies/rejects donation
  app.patch('/api/owner/donations/:id', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const id = String(req.params.id || '');
      const body = (req.body || {}) as { status?: string; adminNote?: string };
      if (body.status !== 'pending' && body.status !== 'verified' && body.status !== 'rejected') {
        res.status(400).json({ error: 'Status donasi tidak valid.' });
        return;
      }
      const items = readDonations();
      const idx = items.findIndex((d) => d.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'Data donasi tidak ditemukan.' });
        return;
      }
      items[idx] = {
        ...items[idx],
        status: body.status,
        adminNote:
          typeof body.adminNote === 'string'
            ? body.adminNote.trim().slice(0, 200)
            : items[idx].adminNote,
        updatedAt: new Date().toISOString(),
      };
      writeDonations(items);
      res.json({ ok: true, donation: items[idx] });
    } catch {
      res.status(400).json({ error: 'Gagal memperbarui status donasi.' });
    }
  });

  // Owner deletes a donation record
  app.delete('/api/owner/donations/:id', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const id = String(req.params.id || '');
      const items = readDonations();
      const next = items.filter((d) => d.id !== id);
      if (next.length === items.length) {
        res.status(404).json({ error: 'Data donasi tidak ditemukan.' });
        return;
      }
      writeDonations(next);
      res.json({ ok: true });
    } catch {
      res.status(400).json({ error: 'Gagal menghapus data donasi.' });
    }
  });

  // Public-safe verified donor leaderboard (NO proof images, NO UIDs, NO emails)
  app.get('/api/donations/leaderboard', (_req: Request, res: Response) => {
    const entries = readDonations()
      .filter((d) => d.status === 'verified')
      .map((d) => ({
        id: d.id,
        donorName: d.donorName,
        amount: d.amount,
        method: d.method,
        message: d.message ? d.message.slice(0, 160) : '',
        verifiedAt: d.updatedAt || d.createdAt,
      }));
    res.json({ entries });
  });

  // Public read of latest global chat messages in Donasi tab
  app.get('/api/chat/global', (_req: Request, res: Response) => {
    const messages = readGlobalChat()
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(-80);
    res.json({ messages });
  });

  // Authenticated user posts a message to global chat
  app.post('/api/chat/global', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const uid = await resolveRequestUid(req);
      if (!uid) {
        res.status(401).json({ error: 'Silakan masuk terlebih dahulu untuk mengirim pesan.' });
        return;
      }
      const body = (req.body || {}) as {
        id?: string;
        authorName?: string;
        text?: string;
      };
      const text = String(body.text || '').trim().slice(0, 300);
      if (!text) {
        res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
        return;
      }
      const authorName = String(body.authorName || 'Jamaah').trim().slice(0, 60) || 'Jamaah';
      const ownerOk = await verifyOwnerAccess(req);
      const userDonations = readDonations().filter((d) => d.uid === uid);
      const hasSubmittedProof = userDonations.some(
        (d) => Boolean(d.proofImageUrl) && d.proofImageUrl.trim().length >= 10,
      );
      if (!ownerOk && !hasSubmittedProof) {
        res.status(403).json({
          error:
            'Kirim Chat Global belum terbuka. Silakan berdonasi (minimal Rp 10.000) dan unggah bukti transfer terlebih dahulu.',
        });
        return;
      }
      const isDonor = userDonations.some((d) => d.status === 'verified');
      const authorBadge: 'owner' | 'donor' | 'member' = ownerOk
        ? 'owner'
        : isDonor
          ? 'donor'
          : 'member';
      const msgId =
        typeof body.id === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(body.id)
          ? body.id
          : `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const record: GlobalChatServerRecord = {
        id: msgId,
        uid,
        authorName,
        authorBadge,
        text,
        createdAt: new Date().toISOString(),
      };
      const list = readGlobalChat().filter((m) => m.id !== record.id);
      list.push(record);
      writeGlobalChat(list.slice(-200));
      res.status(201).json({ ok: true, message: record });
    } catch {
      res.status(400).json({ error: 'Gagal mengirim pesan chat global.' });
    }
  });

  // Owner deletes a global chat message
  app.delete('/api/owner/chat/global/:id', async (req: Request, res: Response) => {
    try {
      if (!isTrustedCsrfRequest(req)) {
        res.status(403).json({ error: 'Permintaan tidak diizinkan.' });
        return;
      }
      const authorized = await verifyOwnerAccess(req);
      if (!authorized) {
        res.status(403).json({ error: OWNER_SESSION_EXPIRED_MSG });
        return;
      }
      const id = String(req.params.id || '');
      const items = readGlobalChat();
      const next = items.filter((m) => m.id !== id);
      writeGlobalChat(next);
      res.json({ ok: true });
    } catch {
      res.status(400).json({ error: 'Gagal menghapus pesan.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
        const sheetsMap = new Map();
        export function updateStyle(id, content) {
          let style = sheetsMap.get(id);
          if (!style) {
            style = document.createElement('style');
            style.setAttribute('type', 'text/css');
            style.setAttribute('data-vite-dev-id', id);
            style.textContent = content;
            document.head.appendChild(style);
            sheetsMap.set(id, style);
          } else {
            style.textContent = content;
          }
        }
        export function removeStyle(id) {
          const style = sheetsMap.get(id);
          if (style) {
            document.head.removeChild(style);
            sheetsMap.delete(id);
          }
        }
        export function createHotContext() {
          return {
            data: {},
            accept() {},
            dispose() {},
            prune() {},
            invalidate() {},
            decline() {},
            on() {},
            off() {},
            send() {},
          };
        }
        export function injectQuery(url, queryToInject) {
          if (url[0] !== '.' && url[0] !== '/') return url;
          const pathname = url.replace(/[?#].*$/, '');
          const { search, hash } = new URL(url, 'http://vite.dev');
          return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
        }
        export class ErrorOverlay {}
      `);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Luthfi Hijrah server berjalan di port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server Luthfi Hijrah:', err);
  process.exit(1);
});
