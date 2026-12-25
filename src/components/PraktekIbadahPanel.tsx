import React, { useState } from 'react';
import { CheckCircle2, Circle, Volume2 } from 'lucide-react';
import {
  SHOLAT_MAYIT_GUIDE,
  SHOLAT_SUNNAH_LIST,
  SHOLAT_WAJIB_NIAT,
  SHOLAT_WAJIB_STEPS,
  WUDHU_STEPS,
  type PracticeStep,
} from '../data/ibadahPracticeData';
import { speakArabicLesson } from '../lib/audioEngine';
import { toQuranicSukun } from '../lib/arabicFormat';
import { PracticeIllustration } from './PracticeIllustrations';
import { MascotSticker } from './MascotSticker';

type PracticeTab = 'wudhu' | 'wajib' | 'sunnah' | 'mayit';

export const PraktekIbadahPanel: React.FC = () => {
  const [tab, setTab] = useState<PracticeTab>('wudhu');
  const [selectedWajibId, setSelectedWajibId] = useState(SHOLAT_WAJIB_NIAT[0].id);
  const [selectedSunnahId, setSelectedSunnahId] = useState(SHOLAT_SUNNAH_LIST[0].id);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});

  const toggleStep = (key: string) => {
    setCompletedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedWajib =
    SHOLAT_WAJIB_NIAT.find((item) => item.id === selectedWajibId) || SHOLAT_WAJIB_NIAT[0];
  const selectedSunnah =
    SHOLAT_SUNNAH_LIST.find((item) => item.id === selectedSunnahId) || SHOLAT_SUNNAH_LIST[0];

  const renderStepList = (steps: PracticeStep[], prefix: string) => (
    <div className="space-y-4">
      {steps.map((s) => {
        const key = `${prefix}-${s.step}`;
        const checked = Boolean(completedSteps[key]);
        return (
          <div
            key={key}
            className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
              checked
                ? 'border-emerald-700/35 bg-emerald-50/50'
                : 'border-emerald-900/10 bg-white'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(key)}
                  aria-label={`Tandai langkah ${s.step} selesai`}
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                >
                  {checked ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                  ) : (
                    <Circle className="h-5 w-5 text-emerald-900/35" />
                  )}
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900/65">
                    <span className="font-mono font-semibold tabular-nums">
                      Langkah {String(s.step).padStart(2, '0')}
                    </span>
                    {s.countHint && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{s.countHint}</span>
                      </>
                    )}
                  </div>
                  <h4 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-emerald-950">
                    {s.title}
                  </h4>
                </div>
              </div>

              {s.arabic && (
                <button
                  type="button"
                  onClick={() => speakArabicLesson(s.arabic!, s.latin)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-xl border border-emerald-900/15 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Dengarkan</span>
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-col sm:flex-row gap-4 items-start">
              {(prefix === 'wudhu' || prefix === 'wajib') && (
                <PracticeIllustration kind={prefix} step={s.step} />
              )}
              <div className="min-w-0 flex-1 space-y-3 w-full">
                <p className="text-sm text-emerald-950/85 leading-relaxed">{s.instruction}</p>

            {s.arabic && (
              <div className="mt-4 rounded-xl border border-amber-500/20 bg-[#FBF9F2] p-4 space-y-2.5">
                <p
                  className="font-arabic text-2xl sm:text-3xl text-emerald-950 text-right leading-[2.8] py-1"
                  lang="ar"
                >
                  {toQuranicSukun(s.arabic)}
                </p>
                {s.latin && (
                  <p className="text-xs sm:text-sm font-semibold text-emerald-900 leading-relaxed">
                    {s.latin}
                  </p>
                )}
                {s.meaning && (
                  <p className="text-xs text-emerald-950/80 leading-relaxed">
                    <span className="font-semibold">Artinya: </span>
                    {s.meaning}
                  </p>
                )}
              </div>
            )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#033A2C] p-6 sm:p-8 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <MascotSticker reaction="spirit" size="lg" alt="Semangat belajar wudhu dan sholat" />
          <div>
            <p className="text-xs font-medium text-amber-300">
              Panduan Ibadah Praktis · Tata Cara &amp; Bacaan Lengkap
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
              Praktek Wudhu, Sholat Wajib, Sunnah &amp; Jenazah
            </h2>
            <p className="mt-2 text-sm text-emerald-100/85 max-w-2xl leading-relaxed">
              Ikuti langkah praktek bersuci dan sholat secara berurutan lengkap dengan teks Arab,
              transliterasi Latin, terjemahan bahasa Indonesia, serta pemutar suara bacaan.
            </p>
          </div>
        </div>

        {/* 4 Category Switcher */}
        <div
          role="tablist"
          aria-label="Kategori Praktek Ibadah"
          className="mt-6 flex flex-wrap gap-1.5 rounded-2xl border border-amber-300/25 bg-emerald-950/70 p-1.5"
        >
          {(
            [
              { id: 'wudhu', label: 'Praktek Wudhu' },
              { id: 'wajib', label: 'Sholat Wajib' },
              { id: 'sunnah', label: 'Sholat Sunnah' },
              { id: 'mayit', label: 'Sholat Mayit (Jenazah)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-amber-400 text-emerald-950 shadow-sm'
                  : 'text-emerald-100/85 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Wudhu */}
      {tab === 'wudhu' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-2xl font-bold text-emerald-950">
              10 Urutan Praktek Wudhu &amp; Doa Setelah Wudhu
            </h3>
            <span className="text-xs text-emerald-900/65">
              Rukun wajib + kesunnahan agar wudhu sempurna
            </span>
          </div>
          {renderStepList(WUDHU_STEPS, 'wudhu')}
        </div>
      )}

      {/* Tab 2: Sholat Wajib */}
      {tab === 'wajib' && (
        <div className="space-y-6">
          {/* Niat 5 Sholat Wajib */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 space-y-5">
            <div>
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Niat Sholat Wajib 5 Waktu
              </h3>
              <p className="text-xs text-emerald-900/70 mt-1">
                Pilih salah satu waktu sholat wajib untuk melihat niat dan jumlah rakaatnya.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {SHOLAT_WAJIB_NIAT.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedWajibId(item.id)}
                  className={`min-h-[44px] rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedWajib.id === item.id
                      ? 'border-amber-500 bg-[#044E3B] text-amber-100'
                      : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                  }`}
                >
                  {item.name} ({item.rakaat} Rakaat)
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-amber-500/25 bg-[#FBF9F2] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-emerald-900/70">
                    {selectedWajib.rakaat} Rakaat · {selectedWajib.timeHint}
                  </p>
                  <h4 className="font-display text-xl font-bold text-emerald-950 mt-0.5">
                    Niat {selectedWajib.name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => speakArabicLesson(selectedWajib.arabic, selectedWajib.latin)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Dengarkan Niat</span>
                </button>
              </div>
              <p className="font-arabic text-2xl sm:text-3xl text-emerald-950 text-right leading-[2.8] py-1" lang="ar">
                {toQuranicSukun(selectedWajib.arabic)}
              </p>
              <p className="text-sm font-semibold text-emerald-900">{selectedWajib.latin}</p>
              <p className="text-xs text-emerald-950/80">
                <span className="font-semibold">Artinya: </span>
                {selectedWajib.meaning}
              </p>
            </div>
          </div>

          {/* 12 Steps */}
          <div className="space-y-4">
            <h3 className="font-display text-2xl font-bold text-emerald-950">
              Praktek Gerakan &amp; Bacaan Sholat Wajib (Takbir hingga Salam)
            </h3>
            {renderStepList(SHOLAT_WAJIB_STEPS, 'wajib')}
          </div>
        </div>
      )}

      {/* Tab 3: Sholat Sunnah */}
      {tab === 'sunnah' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {SHOLAT_SUNNAH_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedSunnahId(item.id)}
                className={`min-h-[44px] rounded-xl border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSunnah.id === item.id
                    ? 'border-amber-500 bg-[#044E3B] text-amber-100'
                    : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900/65">
                <span>{selectedSunnah.rakaat}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSunnah.timeHint}</span>
              </div>
              <h3 className="font-display text-3xl font-bold text-emerald-950">
                {selectedSunnah.name}
              </h3>
              <p className="text-sm text-emerald-950/80 leading-relaxed">
                <span className="font-semibold text-emerald-950">Keutamaan: </span>
                {selectedSunnah.virtue}
              </p>
            </div>

            {/* Niat */}
            <div className="rounded-2xl border border-amber-500/25 bg-[#FBF9F2] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-emerald-950">Bacaan Niat</h4>
                <button
                  type="button"
                  onClick={() =>
                    speakArabicLesson(selectedSunnah.niatArabic, selectedSunnah.niatLatin)
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Dengarkan</span>
                </button>
              </div>
              <p className="font-arabic text-2xl sm:text-3xl text-emerald-950 text-right leading-[2.8] py-1" lang="ar">
                {toQuranicSukun(selectedSunnah.niatArabic)}
              </p>
              <p className="text-sm font-semibold text-emerald-900">{selectedSunnah.niatLatin}</p>
              <p className="text-xs text-emerald-950/80">
                <span className="font-semibold">Artinya: </span>
                {selectedSunnah.niatMeaning}
              </p>
            </div>

            {/* Tata Cara */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-emerald-950">Tata Cara Pelaksanaan</h4>
              <ol className="space-y-2.5 text-sm text-emerald-950/85">
                {selectedSunnah.procedure.map((stepText, idx) => (
                  <li key={stepText} className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-950/5 font-mono text-xs font-bold text-emerald-900">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Special Dua */}
            {selectedSunnah.specialDuaArabic && (
              <div className="rounded-2xl border border-emerald-900/15 bg-emerald-50/50 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-emerald-950">
                    {selectedSunnah.specialDuaTitle}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      speakArabicLesson(
                        selectedSunnah.specialDuaArabic!,
                        selectedSunnah.specialDuaLatin,
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Dengarkan Doa</span>
                  </button>
                </div>
                <p className="font-arabic text-2xl sm:text-3xl text-emerald-950 text-right leading-[2.8] py-1" lang="ar">
                  {toQuranicSukun(selectedSunnah.specialDuaArabic)}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-emerald-900 leading-relaxed">
                  {selectedSunnah.specialDuaLatin}
                </p>
                <p className="text-xs text-emerald-950/80 leading-relaxed">
                  <span className="font-semibold">Artinya: </span>
                  {selectedSunnah.specialDuaMeaning}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Sholat Mayit / Jenazah */}
      {tab === 'mayit' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 space-y-4">
            <h3 className="font-display text-2xl font-bold text-emerald-950">
              Ketentuan &amp; Posisi Sholat Mayit (Jenazah)
            </h3>
            <p className="text-sm text-emerald-950/85 leading-relaxed">
              {SHOLAT_MAYIT_GUIDE.overview}
            </p>
            <p className="rounded-xl border border-amber-500/25 bg-amber-50/70 p-4 text-xs sm:text-sm text-emerald-950 leading-relaxed">
              {SHOLAT_MAYIT_GUIDE.positionNote}
            </p>
            <PracticeIllustration kind="mayit-position" />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {[SHOLAT_MAYIT_GUIDE.niatLaki, SHOLAT_MAYIT_GUIDE.niatPerempuan].map((niat) => (
                <div
                  key={niat.title}
                  className="rounded-2xl border border-emerald-900/10 bg-[#FBF9F2] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-emerald-950">{niat.title}</h4>
                    <button
                      type="button"
                      onClick={() => speakArabicLesson(niat.arabic, niat.latin)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Dengarkan</span>
                    </button>
                  </div>
                  <p className="font-arabic text-2xl text-emerald-950 text-right leading-[2.8] py-1" lang="ar">
                    {toQuranicSukun(niat.arabic)}
                  </p>
                  <p className="text-xs font-semibold text-emerald-900">{niat.latin}</p>
                  <p className="text-xs text-emerald-950/80">{niat.meaning}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-2xl font-bold text-emerald-950">
              Praktek 4 Takbir Sholat Jenazah &amp; Bacaannya
            </h3>
            {renderStepList(SHOLAT_MAYIT_GUIDE.steps, 'mayit')}
          </div>
        </div>
      )}
    </div>
  );
};
