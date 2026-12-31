import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Volume2 } from 'lucide-react';
import {
  HIJAIYAH_LETTERS,
  IQRA_LESSONS,
  TAJWID_RULES,
  type TajwidRule,
} from '../data/mengajiData';
import { speakArabicLesson } from '../lib/audioEngine';
import { toQuranicSukun } from '../lib/arabicFormat';
import { AudioActionButtons } from './AudioActionButtons';
import { MascotSticker } from './MascotSticker';
import { PegonLearningSection } from './PegonLearningSection';

export type MengajiTab = 'iqra' | 'hijaiyah' | 'tajwid' | 'pegon';
type HarakatMode = 'asli' | 'fathah' | 'kasrah' | 'dhammah' | 'fathatain' | 'kasratain' | 'dhammatain';

const IQRA_DONE_KEY = 'luthfi_hijrah_iqra_done';

interface MengajiPanelProps {
  initialTab?: MengajiTab;
  initialTabSeq?: number;
}

export const MengajiPanel: React.FC<MengajiPanelProps> = ({ initialTab, initialTabSeq }) => {
  const [tab, setTab] = useState<MengajiTab>(initialTab || 'iqra');
  const [harakat, setHarakat] = useState<HarakatMode>('fathah');
  const [activeJilid, setActiveJilid] = useState<number>(1);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [tajwidCategory, setTajwidCategory] = useState<'Semua' | TajwidRule['category']>('Semua');
  const [activeSoundLabel, setActiveSoundLabel] = useState<string>('');
  const [doneChapters, setDoneChapters] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(IQRA_DONE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab, initialTabSeq]);

  useEffect(() => {
    setActiveChapterIdx(0);
  }, [activeJilid]);

  const toggleChapterDone = (chapterId: string) => {
    setDoneChapters((prev) => {
      const next = { ...prev, [chapterId]: !prev[chapterId] };
      try {
        localStorage.setItem(IQRA_DONE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const handlePlaySound = (arabic: string, label: string) => {
    setActiveSoundLabel(`${toQuranicSukun(arabic)} (${label})`);
    speakArabicLesson(arabic, label);
  };

  const renderWithHarakat = (letter: string, mode: HarakatMode): string => {
    if (mode === 'fathah') return `${letter}\u064E`;
    if (mode === 'kasrah') return `${letter}\u0650`;
    if (mode === 'dhammah') return `${letter}\u064F`;
    if (mode === 'fathatain') return `${letter}\u064B`;
    if (mode === 'kasratain') return `${letter}\u064D`;
    if (mode === 'dhammatain') return `${letter}\u064C`;
    return letter;
  };

  const getHarakatLabel = (item: (typeof HIJAIYAH_LETTERS)[number], mode: HarakatMode): string => {
    if (mode === 'fathah') return item.fathahSound;
    if (mode === 'kasrah') return item.kasrahSound;
    if (mode === 'dhammah') return item.dhammahSound;
    if (mode === 'fathatain') return `${item.latin}an`;
    if (mode === 'kasratain') return `${item.latin}in`;
    if (mode === 'dhammatain') return `${item.latin}un`;
    return item.name;
  };

  const currentIqra = IQRA_LESSONS.find((l) => l.jilid === activeJilid) || IQRA_LESSONS[0];
  const currentChapter = currentIqra.chapters[activeChapterIdx] || currentIqra.chapters[0];
  const filteredTajwid =
    tajwidCategory === 'Semua'
      ? TAJWID_RULES
      : TAJWID_RULES.filter((r) => r.category === tajwidCategory);

  const totalChapters = IQRA_LESSONS.reduce((acc, l) => acc + l.chapters.length, 0);
  const completedCount = Object.values(doneChapters).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5">
          <MascotSticker reaction="quran" size="md" alt="Reaksi belajar mengaji" className="mt-1" />
          <div>
            <p className="text-xs font-semibold text-amber-700">
              Belajar Mengaji · Progres {completedCount}/{totalChapters} Bab Iqra
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-emerald-950">
              Iqro Jilid 1–6, Hijaiyah, Tajwid &amp; Pegon
            </h2>
            <p className="mt-1 text-sm text-emerald-900/75 max-w-2xl">
              Kurikulum mengaji lengkap dari pengenalan huruf tunggal, tajwid, hingga belajar
              membaca Arab Pegon, dilengkapi jarak baris lapang dan suara pelafalan.
            </p>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1 self-start sm:self-auto">
          {(
            [
              { id: 'iqra', label: 'Iqra Jilid 1–6' },
              { id: 'hijaiyah', label: 'Huruf Hijaiyah' },
              { id: 'tajwid', label: 'Panduan Tajwid' },
              { id: 'pegon', label: 'Belajar Pegon' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeSoundLabel && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/40 bg-amber-50 px-4 py-2.5 text-xs font-medium text-emerald-950">
          <Volume2 className="h-4 w-4 text-amber-700 shrink-0" />
          <span>Melafalkan: {activeSoundLabel}</span>
        </div>
      )}

      {/* TAB 1: IQRA JILID 1-6 LENGKAP */}
      {tab === 'iqra' && (
        <div className="space-y-5">
          {/* Jilid Picker */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {IQRA_LESSONS.map((lesson) => {
              const jilidDone = lesson.chapters.filter((ch) => doneChapters[ch.id]).length;
              return (
                <button
                  key={lesson.jilid}
                  type="button"
                  onClick={() => setActiveJilid(lesson.jilid)}
                  className={`flex flex-col items-center justify-center rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeJilid === lesson.jilid
                      ? 'bg-[#044E3B] text-amber-200 shadow-sm'
                      : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  <span>Iqra {lesson.jilid}</span>
                  <span
                    className={`mt-0.5 font-mono text-[10px] ${
                      activeJilid === lesson.jilid ? 'text-amber-100/80' : 'text-emerald-900/55'
                    }`}
                  >
                    {jilidDone}/{lesson.chapters.length} Bab
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                {currentIqra.title}
              </h3>
              <p className="mt-1 text-sm text-emerald-900/75">{currentIqra.subtitle}</p>
            </div>

            {/* Chapters inside Selected Jilid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {currentIqra.chapters.map((ch, cIdx) => {
                const isSelected = cIdx === activeChapterIdx;
                const isCompleted = Boolean(doneChapters[ch.id]);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapterIdx(cIdx)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50 text-emerald-950'
                        : 'border-emerald-900/10 bg-[#F9FAF8] text-emerald-900/80 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="line-clamp-2">{ch.title}</span>
                    {isCompleted && <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Active Chapter Header & Done Button */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/25 bg-[#FBF9F2] p-4">
              <div>
                <p className="text-xs font-bold text-amber-800">{currentChapter.title}</p>
                <p className="text-xs text-emerald-900/80 mt-0.5">
                  Target: {currentChapter.targetSkill}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleChapterDone(currentChapter.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  doneChapters[currentChapter.id]
                    ? 'bg-emerald-900 text-amber-200'
                    : 'border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                }`}
              >
                {doneChapters[currentChapter.id] ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Bab Selesai</span>
                  </>
                ) : (
                  <>
                    <Circle className="h-4 w-4" />
                    <span>Tandai Selesai</span>
                  </>
                )}
              </button>
            </div>

            {/* Chapter Drill Cards with Spacious Arabic Line Height */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {currentChapter.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#FCFBF7] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-emerald-900/55">
                      Latihan {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlaySound(item.arabic, item.latin)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Putar Suara</span>
                    </button>
                  </div>

                  <p
                    className="my-6 py-2 font-arabic text-3xl sm:text-4xl text-center text-emerald-950 leading-[2.85]"
                    lang="ar"
                  >
                    {toQuranicSukun(item.arabic)}
                  </p>

                  <div className="border-t border-emerald-900/10 pt-3">
                    <p className="text-sm font-bold text-amber-800">{item.latin}</p>
                    <p className="mt-1 text-xs text-emerald-900/75 leading-relaxed">{item.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HURUF HIJAIYAH */}
      {tab === 'hijaiyah' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4">
            <p className="text-xs font-medium text-emerald-900/75">
              Pilih harakat (baris &amp; tanwin) untuk melatih bunyi setiap huruf:
            </p>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
              {(
                [
                  { id: 'asli', label: 'Asli' },
                  { id: 'fathah', label: 'Fathah (a)' },
                  { id: 'kasrah', label: 'Kasrah (i)' },
                  { id: 'dhammah', label: 'Dhammah (u)' },
                  { id: 'fathatain', label: 'Fathatain (an)' },
                  { id: 'kasratain', label: 'Kasratain (in)' },
                  { id: 'dhammatain', label: 'Dhammatain (un)' },
                ] as const
              ).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHarakat(h.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    harakat === h.id
                      ? 'bg-white text-emerald-950 shadow-sm'
                      : 'text-emerald-900/70 hover:text-emerald-950'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" dir="rtl">
            {HIJAIYAH_LETTERS.map((item) => {
              const glyph = renderWithHarakat(item.letter, harakat);
              const soundLabel = getHarakatLabel(item, harakat);

              return (
                <div
                  key={item.id}
                  dir="ltr"
                  className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-4 hover:border-amber-500/60 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-[11px] text-emerald-900/45 tabular-nums">
                      #{item.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlaySound(glyph, soundLabel)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900/5 text-emerald-900 hover:bg-emerald-900 hover:text-amber-200 transition-colors cursor-pointer"
                      aria-label={`Putar suara huruf ${item.name}`}
                      title={`Putar suara huruf ${item.name}`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="my-4 text-center">
                    <p
                      className="font-arabic text-5xl text-emerald-950 leading-[2.4] py-1"
                      lang="ar"
                    >
                      {toQuranicSukun(glyph)}
                    </p>
                    <p className="mt-2 text-sm font-bold text-emerald-950">
                      {item.name} · <span className="text-amber-700">{soundLabel}</span>
                    </p>
                  </div>

                  <p className="text-[11px] text-emerald-900/65 text-center leading-snug">
                    {item.makhraj}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PANDUAN TAJWID */}
      {tab === 'tajwid' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                'Semua',
                'Nun Sukun & Tanwin',
                'Mim Sukun',
                'Hukum Mad',
                'Qalqalah & Alif Lam',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTajwidCategory(cat)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  tajwidCategory === cat
                    ? 'bg-[#044E3B] text-amber-200'
                    : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTajwid.map((rule) => (
              <article
                key={rule.id}
                className="rounded-2xl border border-emerald-900/10 bg-white p-6 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-amber-700">{rule.category}</p>
                      <h3 className="mt-0.5 font-display text-2xl font-bold text-emerald-950">
                        {rule.name}
                      </h3>
                    </div>
                    <span className="font-arabic text-xl text-emerald-900 leading-[2.3]" lang="ar">
                      {toQuranicSukun(rule.arabicTitle)}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-semibold text-emerald-900">
                    Huruf:{' '}
                    <span className="font-arabic text-lg mx-1 leading-[2.4]">{toQuranicSukun(rule.letters)}</span>
                  </p>
                  <p className="mt-2 text-sm text-emerald-900/80 leading-relaxed">
                    {rule.explanation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-emerald-50/50 p-4">
                  <div>
                    <p
                      className="font-arabic text-2xl text-emerald-950 leading-[2.7] py-1"
                      lang="ar"
                    >
                      {toQuranicSukun(rule.exampleArabic)}
                    </p>
                    <p className="text-xs font-semibold text-amber-800 mt-1">
                      {rule.exampleLatin}
                    </p>
                  </div>
                  <AudioActionButtons
                    id={`tajwid-${rule.id}`}
                    title={rule.name}
                    arabic={rule.exampleArabic}
                    latin={rule.exampleLatin}
                    meaning={`${rule.name}. ${rule.explanation}`}
                    arabicLabel="Putar Arab"
                    meaningLabel="Putar Penjelasan"
                    bothLabel="Arab & Penjelasan"
                    compact
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BELAJAR PEGON & MEMBACANYA */}
      {tab === 'pegon' && <PegonLearningSection />}
    </div>
  );
};
