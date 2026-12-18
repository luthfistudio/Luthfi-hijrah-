export interface HijriDateInfo {
  day: number;
  monthIndex: number; // 1..12
  monthName: string;
  year: number;
  formatted: string;
}

export const HIJRI_MONTH_NAMES = [
  'Muharram',
  'Safar',
  "Rabi'ul Awal",
  "Rabi'ul Akhir",
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  "Sya'ban",
  'Ramadhan',
  'Syawal',
  "Dzulqa'dah",
  'Dzulhijjah',
];

export const INDO_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const INDO_WEEKDAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const INDO_WEEKDAYS_FULL = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

// Fallback algorithmic Kuwaiti/Civil Hijri converter when Intl Islamic calendar is unavailable
function gregorianToHijriFallback(date: Date): HijriDateInfo {
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const year = date.getFullYear();

  let m = month;
  let y = year;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  let b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  const jd =
    Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l3) / 709);
  const hDay = l3 - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  const clampedMonth = Math.min(12, Math.max(1, hMonth));
  const monthName = HIJRI_MONTH_NAMES[clampedMonth - 1];

  return {
    day: hDay,
    monthIndex: clampedMonth,
    monthName,
    year: hYear,
    formatted: `${hDay} ${monthName} ${hYear} H`,
  };
}

let cachedIntlFormatter: Intl.DateTimeFormat | null | undefined;

function getHijriFormatter(): Intl.DateTimeFormat | null {
  if (cachedIntlFormatter !== undefined) return cachedIntlFormatter;
  const locales = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic-civil', 'en-u-ca-islamic'];
  for (const loc of locales) {
    try {
      const fmt = new Intl.DateTimeFormat(loc, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      });
      const parts = fmt.formatToParts(new Date(2026, 0, 1));
      const cal = fmt.resolvedOptions().calendar;
      if (cal && cal.includes('islamic') && parts.some((p) => p.type === 'month')) {
        cachedIntlFormatter = fmt;
        return fmt;
      }
    } catch {
      // try next
    }
  }
  cachedIntlFormatter = null;
  return null;
}

export function getHijriDate(date: Date): HijriDateInfo {
  const fmt = getHijriFormatter();
  if (!fmt) {
    return gregorianToHijriFallback(date);
  }
  try {
    // Anchor around midday so UTC/WIB timezone boundary never shifts calendar day
    const midday = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    const parts = fmt.formatToParts(midday);
    const dayStr = parts.find((p) => p.type === 'day')?.value || '1';
    const monthStr = parts.find((p) => p.type === 'month')?.value || '1';
    const yearStr = parts.find((p) => p.type === 'year')?.value || '1448';

    const day = Number.parseInt(dayStr.replace(/\D/g, ''), 10) || 1;
    const monthIndex = Math.min(12, Math.max(1, Number.parseInt(monthStr.replace(/\D/g, ''), 10) || 1));
    const year = Number.parseInt(yearStr.replace(/\D/g, ''), 10) || 1448;
    const monthName = HIJRI_MONTH_NAMES[monthIndex - 1];

    return {
      day,
      monthIndex,
      monthName,
      year,
      formatted: `${day} ${monthName} ${year} H`,
    };
  } catch {
    return gregorianToHijriFallback(date);
  }
}

export function formatIndonesianFullDate(date: Date): string {
  const dayName = INDO_WEEKDAYS_FULL[date.getDay()];
  return `${dayName}, ${date.getDate()} ${INDO_MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export interface CalendarSpecialNote {
  type: 'islamic' | 'sunnah' | 'national';
  label: string;
}

const ISLAMIC_MAJOR_DATES: Record<string, string> = {
  '1-1': 'Tahun Baru Islam 1 Muharram',
  '1-10': 'Hari Asyura (Puasa Sunnah 10 Muharram)',
  '3-12': 'Maulid Nabi Muhammad SAW',
  '7-27': "Isra Mi'raj Nabi Muhammad SAW",
  '8-15': "Nisfu Sya'ban",
  '9-1': 'Awal Ramadhan',
  '9-17': "Nuzulul Qur'an",
  '10-1': 'Hari Raya Idul Fitri',
  '12-9': 'Hari Arafah (Puasa Sunnah Arafah)',
  '12-10': 'Hari Raya Idul Adha',
};

const INDONESIA_FIXED_HOLIDAYS: Record<string, string> = {
  '1-1': 'Tahun Baru Masehi',
  '5-1': 'Hari Buruh Internasional',
  '6-1': 'Hari Lahir Pancasila',
  '8-17': 'Hari Kemerdekaan Republik Indonesia',
  '10-22': 'Hari Santri Nasional',
  '12-25': 'Hari Natal (Libur Nasional)',
};

export function getDaySpecialNotes(date: Date, hijri: HijriDateInfo): CalendarSpecialNote[] {
  const notes: CalendarSpecialNote[] = [];
  const hKey = `${hijri.monthIndex}-${hijri.day}`;
  const gKey = `${date.getMonth() + 1}-${date.getDate()}`;

  if (ISLAMIC_MAJOR_DATES[hKey]) {
    notes.push({ type: 'islamic', label: ISLAMIC_MAJOR_DATES[hKey] });
  }
  if (hijri.day >= 13 && hijri.day <= 15) {
    notes.push({ type: 'sunnah', label: 'Puasa Sunnah Ayyamul Bidh' });
  }
  const dow = date.getDay();
  if (dow === 1) {
    notes.push({ type: 'sunnah', label: 'Puasa Sunnah Hari Senin' });
  } else if (dow === 4) {
    notes.push({ type: 'sunnah', label: 'Puasa Sunnah Hari Kamis' });
  } else if (dow === 5) {
    notes.push({ type: 'islamic', label: 'Hari Jumat (Sayyidul Ayyam · Al-Kahfi)' });
  }

  if (INDONESIA_FIXED_HOLIDAYS[gKey]) {
    notes.push({ type: 'national', label: INDONESIA_FIXED_HOLIDAYS[gKey] });
  }
  return notes;
}
