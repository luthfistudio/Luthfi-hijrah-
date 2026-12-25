import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatIndonesianFullDate,
  getDaySpecialNotes,
  getHijriDate,
  INDO_MONTH_NAMES,
  INDO_WEEKDAYS_SHORT,
} from '../lib/hijriCalendar';
import { MascotSticker } from './MascotSticker';

interface HijriCalendarPanelProps {
  now: Date;
}

export const HijriCalendarPanel: React.FC<HijriCalendarPanelProps> = ({ now }) => {
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate()),
  );

  const todayHijri = useMemo(() => getHijriDate(now), [now]);
  const todayIndo = useMemo(() => formatIndonesianFullDate(now), [now]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay(); // 0 = Minggu
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      date: Date | null;
      hijri: ReturnType<typeof getHijriDate> | null;
      notes: ReturnType<typeof getDaySpecialNotes>;
      isToday: boolean;
      isSelected: boolean;
    }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ date: null, hijri: null, notes: [], isToday: false, isSelected: false });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(viewYear, viewMonth, day);
      const hijri = getHijriDate(d);
      const notes = getDaySpecialNotes(d, hijri);
      const isToday =
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate();
      const isSelected =
        d.getFullYear() === selectedDate.getFullYear() &&
        d.getMonth() === selectedDate.getMonth() &&
        d.getDate() === selectedDate.getDate();

      cells.push({ date: d, hijri, notes, isToday, isSelected });
    }

    return cells;
  }, [now, selectedDate, viewMonth, viewYear]);

  const hijriMonthSpan = useMemo(() => {
    const first = getHijriDate(new Date(viewYear, viewMonth, 1));
    const lastDay = new Date(viewYear, viewMonth + 1, 0);
    const last = getHijriDate(lastDay);
    if (first.monthName === last.monthName && first.year === last.year) {
      return `${first.monthName} ${first.year} H`;
    }
    if (first.year === last.year) {
      return `${first.monthName} – ${last.monthName} ${first.year} H`;
    }
    return `${first.monthName} ${first.year} H – ${last.monthName} ${last.year} H`;
  }, [viewMonth, viewYear]);

  const selectedHijri = useMemo(() => getHijriDate(selectedDate), [selectedDate]);
  const selectedNotes = useMemo(
    () => getDaySpecialNotes(selectedDate, selectedHijri),
    [selectedDate, selectedHijri],
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    setSelectedDate(t);
  };

  const handleDateInputChange = (val: string) => {
    if (!val) return;
    const [y, m, d] = val.split('-').map((n) => Number.parseInt(n, 10));
    if (!y || !m || !d) return;
    const target = new Date(y, m - 1, d);
    setViewYear(y);
    setViewMonth(m - 1);
    setSelectedDate(target);
  };

  const selectedInputValue = `${selectedDate.getFullYear()}-${String(
    selectedDate.getMonth() + 1,
  ).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#033A2C] p-6 sm:p-8 text-white">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-amber-300">
              Penanggalan Masehi Indonesia &amp; Kalender Islam (Ummul Qura)
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
              Kalender Hijriyah &amp; Indonesia
            </h2>
            <p className="text-sm text-emerald-100/85 leading-relaxed">
              Pantau padanan tanggal Masehi Indonesia dan Hijriyah setiap hari, jadwal puasa sunnah
              Senin–Kamis &amp; Ayyamul Bidh, serta hari besar Islam dan nasional.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <MascotSticker reaction="salam" size="lg" alt="Salam hangat kalender Hijriyah" />
            <div className="rounded-2xl border border-amber-400/30 bg-[#02241B]/80 px-5 py-4 space-y-1 shrink-0">
              <p className="text-[11px] text-amber-200/80">Tanggal Hari Ini</p>
              <p className="text-sm font-semibold text-white">{todayIndo}</p>
              <p className="font-display text-2xl font-bold text-amber-300">
                {todayHijri.formatted}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="lg:col-span-8 rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950">
                {INDO_MONTH_NAMES[viewMonth]} {viewYear}
              </h3>
              <p className="text-xs font-medium text-amber-700 mt-0.5">{hijriMonthSpan}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="min-h-[44px] rounded-xl border border-emerald-900/15 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {INDO_WEEKDAYS_SHORT.map((day, idx) => (
              <div
                key={day}
                className={`py-2 text-xs font-semibold ${
                  idx === 0 ? 'text-red-700' : idx === 5 ? 'text-emerald-800' : 'text-emerald-950/70'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.date || !cell.hijri) {
                return <div key={`empty-${idx}`} className="min-h-[60px] sm:min-h-[72px]" />;
              }
              const isSunday = cell.date.getDay() === 0;
              const isFriday = cell.date.getDay() === 5;
              const hasMajorIslamic = cell.notes.some((n) => n.type === 'islamic');
              const hasNational = cell.notes.some((n) => n.type === 'national');
              const hasSunnah = cell.notes.some((n) => n.type === 'sunnah');

              return (
                <button
                  key={cell.date.toISOString()}
                  type="button"
                  onClick={() => setSelectedDate(cell.date!)}
                  className={`flex min-h-[62px] sm:min-h-[74px] flex-col justify-between rounded-xl border p-1.5 sm:p-2 text-left transition-colors cursor-pointer ${
                    cell.isToday
                      ? 'border-amber-500 bg-[#044E3B] text-white shadow-sm'
                      : cell.isSelected
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                        : 'border-emerald-900/10 bg-white hover:bg-emerald-50/50 text-emerald-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`font-mono text-sm sm:text-base font-bold tabular-nums leading-none ${
                        cell.isToday
                          ? 'text-white'
                          : isSunday || hasNational
                            ? 'text-red-700'
                            : isFriday
                              ? 'text-emerald-800'
                              : 'text-emerald-950'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
                    {(hasMajorIslamic || hasSunnah || hasNational) && (
                      <span
                        className={`text-[10px] font-semibold leading-none ${
                          cell.isToday
                            ? 'text-amber-300'
                            : hasMajorIslamic
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {hasMajorIslamic ? '★' : hasSunnah ? '•' : ''}
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-mono text-[10px] sm:text-[11px] tabular-nums leading-tight truncate ${
                      cell.isToday ? 'text-amber-200' : 'text-emerald-900/65'
                    }`}
                  >
                    {cell.hijri.day} {cell.hijri.monthName.slice(0, 3)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-emerald-900/10 pt-3 text-[11px] text-emerald-900/70">
            <span>★ Peringatan Hari Besar Islam</span>
            <span aria-hidden="true">·</span>
            <span>• Puasa Sunnah (Senin, Kamis, Ayyamul Bidh)</span>
            <span aria-hidden="true">·</span>
            <span className="text-red-700 font-medium">Merah: Hari Ahad / Libur Nasional</span>
          </div>
        </div>

        {/* Selected Day Details & Converter */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900/70">
              <CalendarDays className="h-4 w-4 text-amber-700" />
              <span>Detail Tanggal Pilihan</span>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-emerald-900">
                {formatIndonesianFullDate(selectedDate)}
              </p>
              <p className="font-display text-3xl font-bold text-emerald-950">
                {selectedHijri.formatted}
              </p>
            </div>

            <div className="border-t border-emerald-900/10 pt-4 space-y-2">
              <p className="text-xs font-semibold text-emerald-950">
                Catatan Ibadah &amp; Peringatan:
              </p>
              {selectedNotes.length > 0 ? (
                <ul className="space-y-2 text-xs text-emerald-900/85">
                  {selectedNotes.map((n) => (
                    <li
                      key={n.label}
                      className="rounded-xl border border-amber-500/25 bg-[#FBF9F2] px-3 py-2.5 font-medium"
                    >
                      {n.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-emerald-900/65">
                  Hari biasa — perbanyak dzikir, tilawah Al-Qur&apos;an, dan menjaga sholat lima
                  waktu tepat pada waktunya.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 space-y-3">
            <label
              htmlFor="hijri-converter-date"
              className="block text-sm font-bold text-emerald-950"
            >
              Cek Konversi Tanggal Masehi → Hijriyah
            </label>
            <p className="text-xs text-emerald-900/70">
              Pilih tanggal berapapun untuk langsung melihat padanan tanggal Hijriyahnya.
            </p>
            <input
              id="hijri-converter-date"
              type="date"
              value={selectedInputValue}
              onChange={(e) => handleDateInputChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-emerald-900/15 px-3.5 py-2 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
