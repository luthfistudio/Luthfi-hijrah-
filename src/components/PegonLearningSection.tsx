import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenText,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  PEGON_BASE_MAPPINGS,
  PEGON_GUNDUL_ABBREVIATIONS,
  PEGON_GUNDUL_DRILL_GROUPS,
  PEGON_GUNDUL_RULES,
  PEGON_GUNDUL_TWINS,
  PEGON_READING_LEVELS,
  PEGON_SPECIAL_LETTERS,
  PEGON_VOWEL_RULES,
  transliterateLatinToPegonMode,
  type PegonConverterMode,
  type PegonReadingItem,
} from '../data/pegonData';
import { speakArabicLesson } from '../lib/audioEngine';
import { AudioActionButtons } from './AudioActionButtons';

type PegonView = 'huruf' | 'gundul' | 'baca' | 'kuis' | 'konverter';

const PEGON_DONE_KEY = 'luthfi_hijrah_pegon_done';

const ALL_PEGON_ITEMS: PegonReadingItem[] = PEGON_READING_LEVELS.flatMap((lvl) => lvl.items);
const ALL_GUNDUL_DRILLS = PEGON_GUNDUL_DRILL_GROUPS.flatMap((grp) => grp.items);

function pickQuizChoices(
  correct: PegonReadingItem,
  pool: PegonReadingItem[],
  seed: number,
): PegonReadingItem[] {
  const distractors = pool.filter((item) => item.id !== correct.id);
  const rotated = distractors.map((item, idx) => ({
    item,
    score: ((idx + 1) * 31 + seed * 17 + item.latin.length * 7) % 97,
  }));
  rotated.sort((a, b) => a.score - b.score);
  const chosen = [correct, ...rotated.slice(0, 3).map((r) => r.item)];
  return chosen
    .map((item, idx) => ({
      item,
      order: ((idx + 1) * 23 + seed * 13 + item.id.charCodeAt(1)) % 53,
    }))
    .sort((a, b) => a.order - b.order)
    .map((entry) => entry.item);
}

export const PegonLearningSection: React.FC = () => {
  const [view, setView] = useState<PegonView>('huruf');
  const [showHarakat, setShowHarakat] = useState<boolean>(true);
  const [showLatin, setShowLatin] = useState<boolean>(true);
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [activeGundulGroup, setActiveGundulGroup] = useState<string>(PEGON_GUNDUL_DRILL_GROUPS[0].id);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [peekHarakatIds, setPeekHarakatIds] = useState<Record<string, boolean>>({});
  const [revealedTwinIds, setRevealedTwinIds] = useState<Record<string, boolean>>({});
  const [doneItems, setDoneItems] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(PEGON_DONE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  // Quiz state
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizRound, setQuizRound] = useState<number>(1);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizAnswered, setQuizAnswered] = useState<string | null>(null);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);

  // Converter state
  const [latinInput, setLatinInput] = useState<string>('ngaji bareng guru');
  const [converterMode, setConverterMode] = useState<PegonConverterMode>('gundul-murni');
  const [copiedPegon, setCopiedPegon] = useState<boolean>(false);

  const quizLength = 8;
  const quizQuestions = useMemo(() => {
    return [...ALL_PEGON_ITEMS]
      .map((item, idx) => ({
        item,
        rank: ((idx + 1) * 29 + quizRound * 19 + item.id.charCodeAt(item.id.length - 1)) % 89,
      }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, quizLength)
      .map((entry) => entry.item);
  }, [quizRound]);

  const currentQuestion = quizQuestions[quizIndex] || quizQuestions[0];
  const quizChoices = useMemo(
    () => pickQuizChoices(currentQuestion, ALL_PEGON_ITEMS, quizRound * 10 + quizIndex),
    [currentQuestion, quizRound, quizIndex],
  );

  const currentLevelData =
    PEGON_READING_LEVELS.find((lvl) => lvl.level === activeLevel) || PEGON_READING_LEVELS[0];

  const currentGundulGroupData =
    PEGON_GUNDUL_DRILL_GROUPS.find((grp) => grp.id === activeGundulGroup) ||
    PEGON_GUNDUL_DRILL_GROUPS[0];

  const totalItems = ALL_PEGON_ITEMS.length + ALL_GUNDUL_DRILLS.length;
  const completedItems =
    ALL_PEGON_ITEMS.filter((item) => doneItems[item.id]).length +
    ALL_GUNDUL_DRILLS.filter((item) => doneItems[item.id]).length;

  const pegonOutput = useMemo(
    () => transliterateLatinToPegonMode(latinInput, converterMode),
    [latinInput, converterMode],
  );

  const previewModes = useMemo(() => {
    const trimmed = latinInput.trim();
    if (!trimmed) return null;
    return {
      'gundul-murni': transliterateLatinToPegonMode(trimmed, 'gundul-murni'),
      gundul: transliterateLatinToPegonMode(trimmed, 'gundul'),
      berharakat: transliterateLatinToPegonMode(trimmed, 'berharakat'),
    };
  }, [latinInput]);

  const toggleItemDone = (id: string) => {
    setDoneItems((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(PEGON_DONE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const toggleRevealItem = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const togglePeekHarakat = (id: string) => {
    setPeekHarakatIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleRevealTwin = (id: string) => {
    setRevealedTwinIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectQuizAnswer = (choiceId: string) => {
    if (quizAnswered) return;
    setQuizAnswered(choiceId);
    if (choiceId === currentQuestion.id) {
      setQuizScore((s) => s + 1);
    }
    speakArabicLesson('', currentQuestion.latin, `pegon-quiz-${currentQuestion.id}`, currentQuestion.latin);
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 >= quizLength) {
      setQuizFinished(true);
      return;
    }
    setQuizIndex((idx) => idx + 1);
    setQuizAnswered(null);
  };

  const handleRestartQuiz = () => {
    setQuizRound((r) => r + 1);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizAnswered(null);
    setQuizFinished(false);
  };

  const handleCopyPegon = async () => {
    if (!pegonOutput) return;
    try {
      await navigator.clipboard.writeText(pegonOutput);
      setCopiedPegon(true);
      globalThis.setTimeout(() => setCopiedPegon(false), 1800);
    } catch {
      // ignore clipboard permission error
    }
  };

  return (
    <div className="space-y-5">
      {/* Intro & Internal Sub-Tabs */}
      <div className="rounded-2xl border border-emerald-900/10 bg-[#FBF9F2] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-700">
              Arab Pegon &amp; Huruf Gundul · Progres Baca {completedItems}/{totalItems} Materi
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold text-emerald-950">
              Belajar Huruf, Pegon &amp; Gundul
            </h3>
            <p className="mt-1 text-sm text-emerald-900/75 max-w-2xl">
              Pegon adalah aksara Arab untuk menulis bahasa Indonesia dan Jawa di pesantren. Kuasai
              5 huruf khusus, aturan vokal saksi, hingga mahir membaca{' '}
              <strong className="text-emerald-950">huruf gundul tanpa harakat</strong> &amp; makna
              gandul kitab — semua bisa dipelajari offline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1 self-start sm:self-auto">
            {(
              [
                { id: 'huruf', label: 'Huruf & Vokal' },
                { id: 'gundul', label: 'Huruf Gundul' },
                { id: 'baca', label: 'Latihan Baca' },
                { id: 'kuis', label: 'Kuis Baca' },
                { id: 'konverter', label: 'Latin → Pegon' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  view === item.id
                    ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                    : 'text-emerald-900/75 hover:text-emerald-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Global Harakat / Gundul toggle for huruf, baca, kuis */}
        {view !== 'konverter' && view !== 'gundul' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowHarakat((v) => !v)}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                showHarakat
                  ? 'border-emerald-700/20 bg-white text-emerald-950 hover:bg-emerald-50'
                  : 'border-amber-500 bg-amber-100 text-emerald-950'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              <span>{showHarakat ? 'Mode: Berharakat (Pemula)' : 'Mode: Pegon Gundul (Uji Baca)'}</span>
            </button>

            {view === 'baca' && (
              <button
                type="button"
                onClick={() => setShowLatin((v) => !v)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  showLatin
                    ? 'border-emerald-700/20 bg-white text-emerald-950 hover:bg-emerald-50'
                    : 'border-[#044E3B] bg-[#044E3B] text-amber-100'
                }`}
              >
                {showLatin ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{showLatin ? 'Bacaan Latin: Tampil' : 'Bacaan Latin: Disembunyikan'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('gundul')}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <BookOpenText className="h-3.5 w-3.5 text-amber-700" />
              <span>Buka Modul Huruf Gundul →</span>
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: HURUF KHUSUS & VOKAL */}
      {view === 'huruf' && (
        <div className="space-y-6">
          {/* 5 Special Pegon Letters */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                5 Huruf Khusus Pegon
              </h4>
              <p className="text-sm text-emerald-900/70">
                Huruf-huruf ini tidak ada dalam abjad Arab asli, sehingga ditambahkan titik khusus
                untuk mewakili bunyi C, Ng, G, Ny, dan P.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PEGON_SPECIAL_LETTERS.map((letter) => (
                <article
                  key={letter.id}
                  className="rounded-2xl border border-emerald-900/10 bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-amber-700">
                          Huruf Latin: {letter.latin.toUpperCase()}
                        </p>
                        <h5 className="font-display text-2xl font-bold text-emerald-950">
                          {letter.name}
                        </h5>
                      </div>
                      <span
                        className="font-arabic text-5xl leading-[1.4] text-[#044E3B] px-2"
                        dir="rtl"
                      >
                        {letter.arabic}
                      </span>
                    </div>

                    <p className="text-xs text-emerald-900/80 leading-relaxed">
                      {letter.baseLetterNote}
                    </p>

                    {/* Bentuk posisi huruf */}
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-emerald-900/10 bg-[#F9FAF8] p-2.5 text-center">
                      {(
                        [
                          { label: 'Akhir', glyph: letter.forms.final },
                          { label: 'Tengah', glyph: letter.forms.medial },
                          { label: 'Awal', glyph: letter.forms.initial },
                          { label: 'Berdiri', glyph: letter.forms.isolated },
                        ] as const
                      ).map((pos) => (
                        <div key={pos.label}>
                          <p className="font-arabic text-2xl leading-[1.9] text-emerald-950" dir="rtl">
                            {pos.glyph}
                          </p>
                          <p className="text-[10px] font-medium text-emerald-900/60">{pos.label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Contoh kata */}
                    <div className="rounded-xl border border-amber-400/35 bg-amber-50/70 p-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-amber-800">
                          Contoh: {letter.exampleLatin}
                        </p>
                        <p className="text-xs text-emerald-900/75">{letter.exampleMeaning}</p>
                      </div>
                      <span
                        className="font-arabic text-3xl leading-[2] text-emerald-950"
                        dir="rtl"
                      >
                        {showHarakat ? letter.exampleArabic : letter.exampleGundul}
                      </span>
                    </div>

                    <p className="text-[11px] text-emerald-900/65 leading-relaxed">{letter.tip}</p>
                  </div>

                  <AudioActionButtons
                    id={`pegon-letter-${letter.id}`}
                    title={`Huruf ${letter.name}`}
                    arabic=""
                    latin={`Huruf ${letter.name}, bunyi ${letter.latin}. Contoh kata: ${letter.exampleLatin}`}
                    meaning={`${letter.exampleLatin} artinya ${letter.exampleMeaning}`}
                    arabicLabel="Putar Bunyi"
                    meaningLabel="Putar Contoh"
                    bothLabel="Bunyi & Contoh"
                    compact
                  />
                </article>
              ))}
            </div>
          </div>

          {/* Vowel & Saksi Rules */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                Aturan Vokal &amp; Huruf Saksi
              </h4>
              <p className="text-sm text-emerald-900/70">
                Dalam tulisan Pegon, huruf Alif (ا), Ya (ي), dan Waw (و) berfungsi sebagai penanda
                vokal agar tetap mudah dibaca walaupun tanpa harakat.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {PEGON_VOWEL_RULES.map((rule) => (
                <article
                  key={rule.id}
                  className="rounded-2xl border border-emerald-900/10 bg-white p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-amber-700">Bunyi {rule.vowel}</p>
                      <h5 className="font-display text-lg font-bold text-emerald-950">
                        {rule.title}
                      </h5>
                    </div>
                    <span
                      className="rounded-xl bg-emerald-50 px-3 py-1 font-arabic text-2xl leading-[1.8] text-[#044E3B]"
                      dir="rtl"
                    >
                      {rule.symbol}
                    </span>
                  </div>

                  <p className="text-xs text-emerald-900/80 leading-relaxed">{rule.rule}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-[#F9FAF8] px-4 py-3">
                    <div>
                      <p className="font-arabic text-2xl leading-[2.2] text-emerald-950" dir="rtl">
                        {showHarakat ? rule.exampleHarakat : rule.exampleGundul}
                      </p>
                      <p className="text-xs font-semibold text-amber-800">{rule.exampleLatin}</p>
                      <p className="text-[11px] text-emerald-900/65">{rule.exampleMeaning}</p>
                    </div>
                    <AudioActionButtons
                      id={`pegon-vowel-${rule.id}`}
                      title={rule.title}
                      arabic=""
                      latin={rule.exampleLatin}
                      meaning={`${rule.exampleLatin}. ${rule.exampleMeaning}`}
                      arabicLabel="Putar Bacaan"
                      meaningLabel="Putar Artinya"
                      bothLabel="Bacaan & Arti"
                      compact
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Base Latin -> Pegon Reference */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 space-y-3">
            <div>
              <h4 className="font-display text-lg font-bold text-emerald-950">
                Tabel Padanan Huruf Latin ke Pegon
              </h4>
              <p className="text-xs text-emerald-900/70">
                Gunakan tabel ringkas ini saat mulai mengeja nama sendiri atau kata sehari-hari.
              </p>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {PEGON_BASE_MAPPINGS.map((m) => (
                <div
                  key={m.latin}
                  className="rounded-xl border border-emerald-900/10 bg-[#FBF9F2] px-3 py-2 text-center"
                >
                  <p className="font-arabic text-2xl leading-[1.8] text-emerald-950" dir="rtl">
                    {m.arabic}
                  </p>
                  <p className="text-xs font-bold text-[#044E3B]">{m.latin}</p>
                  <p className="text-[10px] text-emerald-900/65">{m.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: BELAJAR KHUSUS HURUF GUNDUL */}
      {view === 'gundul' && (
        <div className="space-y-6">
          {/* 3-Form Comparison Banner */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-amber-700">
                Kenali 3 Tingkatan Tulisan Pegon
              </p>
              <h4 className="mt-0.5 font-display text-2xl font-bold text-emerald-950">
                Dari Berharakat Menuju Huruf Gundul
              </h4>
              <p className="mt-1 text-sm text-emerald-900/75">
                Bandingkan bagaimana kata <strong className="text-emerald-950">bener</strong> &amp;{' '}
                <strong className="text-emerald-950">ngerti</strong> berubah saat harakat dan huruf
                saksinya dilepas satu per satu.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-900/10 bg-[#FBF9F2] p-4 text-center space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900/70">
                  1. Berharakat (Pemula)
                </p>
                <p className="font-arabic text-3xl leading-[2.2] text-emerald-950" dir="rtl">
                  بٓنٓرْ · ڠٓرْتِي
                </p>
                <p className="text-xs text-emerald-900/70">
                  Semua tanda vokal dan sukun ditulis lengkap.
                </p>
              </div>
              <div className="rounded-xl border border-amber-400/50 bg-amber-50/70 p-4 text-center space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  2. Gundul Kitab (Saksi)
                </p>
                <p className="font-arabic text-3xl leading-[2.2] text-emerald-950" dir="rtl">
                  بنر · ڠرتي
                </p>
                <p className="text-xs text-emerald-900/75">
                  Tanpa harakat, hanya mengandalkan saksi ا / ي / و seperlunya.
                </p>
              </div>
              <div className="rounded-xl border border-[#044E3B]/30 bg-emerald-50/60 p-4 text-center space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#044E3B]">
                  3. Gundul Polos (Mahir)
                </p>
                <p className="font-arabic text-3xl leading-[2.2] text-emerald-950" dir="rtl">
                  بنر · ڠرت
                </p>
                <p className="text-xs text-emerald-900/75">
                  Rangka konsonan murni — dibaca dari kebiasaan &amp; konteks kalimat.
                </p>
              </div>
            </div>
          </div>

          {/* 6 Kunci Membaca Huruf Gundul */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                6 Kunci Cepat Membaca Huruf Gundul
              </h4>
              <p className="text-sm text-emerald-900/70">
                Prinsip dasar yang dipakai santri saat membaca catatan Pegon gundul maupun kitab
                kuning tanpa harakat.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PEGON_GUNDUL_RULES.map((rule) => (
                <article
                  key={rule.id}
                  className="rounded-2xl border border-emerald-900/10 bg-white p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#044E3B] text-xs font-bold text-amber-100">
                          {rule.number}
                        </span>
                        <h5 className="font-display text-lg font-bold text-emerald-950 leading-snug">
                          {rule.title}
                        </h5>
                      </div>
                    </div>
                    <p className="text-xs text-emerald-900/80 leading-relaxed">{rule.summary}</p>
                  </div>

                  <div className="rounded-xl border border-emerald-900/10 bg-[#FBF9F2] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#044E3B]">{rule.exampleLatin}</p>
                      <p className="text-[11px] text-emerald-900/65 mt-0.5 leading-snug">
                        {rule.tip}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-arabic text-2xl leading-[1.8] text-emerald-950" dir="rtl">
                        {rule.exampleGundul}
                      </p>
                      <p className="font-arabic text-xs leading-[1.5] text-amber-800/85" dir="rtl">
                        ({rule.exampleHarakat})
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Interactive Twin Homographs (Kata Kembar Huruf Gundul) */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                Latihan Konteks: Kata Kembar Huruf Gundul
              </h4>
              <p className="mt-0.5 text-sm text-emerald-900/70">
                Satu ejaan gundul di bawah ini bisa dibaca{' '}
                <strong className="text-emerald-950">dua bunyi berbeda</strong>. Tebak dulu lalu
                ketuk untuk membuka kedua artinya!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {PEGON_GUNDUL_TWINS.map((twin) => {
                const open = Boolean(revealedTwinIds[twin.id]);
                return (
                  <article
                    key={twin.id}
                    className="rounded-2xl border border-emerald-900/10 bg-[#FBF9F2] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="text-center rounded-xl bg-white border border-emerald-900/10 py-3 px-4">
                      <p className="font-arabic text-4xl leading-[2] text-[#044E3B]" dir="rtl">
                        {twin.gundul}
                      </p>
                    </div>

                    {open ? (
                      <div className="space-y-2 text-xs">
                        <div className="rounded-lg bg-white border border-emerald-900/10 p-2.5">
                          <p className="font-bold text-[#044E3B]">
                            1. {twin.readingA.latin}{' '}
                            <span className="font-normal text-emerald-900/60">
                              — {twin.readingA.meaning}
                            </span>
                          </p>
                          <p className="text-[11px] text-amber-800 mt-0.5 italic">
                            “{twin.readingA.contextExample}”
                          </p>
                        </div>
                        <div className="rounded-lg bg-white border border-emerald-900/10 p-2.5">
                          <p className="font-bold text-[#044E3B]">
                            2. {twin.readingB.latin}{' '}
                            <span className="font-normal text-emerald-900/60">
                              — {twin.readingB.meaning}
                            </span>
                          </p>
                          <p className="text-[11px] text-amber-800 mt-0.5 italic">
                            “{twin.readingB.contextExample}”
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              speakArabicLesson(
                                '',
                                `${twin.readingA.latin}, atau ${twin.readingB.latin}.`,
                                `pegon-twin-${twin.id}`,
                                `${twin.readingA.latin} / ${twin.readingB.latin}`,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#044E3B] px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-emerald-900 cursor-pointer"
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>Dengar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleRevealTwin(twin.id)}
                            className="text-[11px] font-semibold text-emerald-900/65 hover:text-emerald-950 cursor-pointer"
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleRevealTwin(twin.id)}
                        className="min-h-[38px] w-full rounded-xl border border-dashed border-amber-500/70 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
                      >
                        Buka 2 Cara Baca
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          {/* Interactive Gundul Reading Drills */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PEGON_GUNDUL_DRILL_GROUPS.map((grp, idx) => {
                const grpDone = grp.items.filter((i) => doneItems[i.id]).length;
                const active = grp.id === activeGundulGroup;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setActiveGundulGroup(grp.id)}
                    className={`rounded-xl px-4 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                    }`}
                  >
                    <p className="text-xs font-bold">
                      Tahap {idx + 1}: {idx === 0 ? 'Gundul Polos' : idx === 1 ? 'Pegon Pesantren' : 'Kalimat Kitab'}
                    </p>
                    <p
                      className={`mt-0.5 text-[10px] font-mono ${
                        active ? 'text-amber-200/85' : 'text-emerald-900/60'
                      }`}
                    >
                      {grpDone}/{grp.items.length} Dikuasai
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
              <div>
                <h4 className="font-display text-2xl font-bold text-emerald-950">
                  {currentGundulGroupData.title}
                </h4>
                <p className="mt-1 text-sm text-emerald-900/75">
                  {currentGundulGroupData.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentGundulGroupData.items.map((item) => {
                  const isDone = Boolean(doneItems[item.id]);
                  const isRevealed = Boolean(revealedIds[item.id]);
                  const isPeeking = Boolean(peekHarakatIds[item.id]);

                  return (
                    <article
                      key={item.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isDone
                          ? 'border-emerald-600/30 bg-emerald-50/40'
                          : 'border-emerald-900/10 bg-[#FBF9F2]/60'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-amber-800">
                            {isPeeking ? 'Bantuan Harakat' : 'Huruf Gundul'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => togglePeekHarakat(item.id)}
                              className="min-h-[30px] rounded-lg border border-amber-400/60 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-950 hover:bg-amber-100 cursor-pointer"
                            >
                              {isPeeking ? 'Tutup Harakat' : 'Intip Harakat'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleItemDone(item.id)}
                              className={`min-h-[30px] inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                isDone
                                  ? 'bg-[#044E3B] text-amber-100'
                                  : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <Circle className="h-3.5 w-3.5" />
                              )}
                              <span>{isDone ? 'Bisa' : 'Tandai'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bg-white border border-emerald-900/10 px-4 py-4 text-center space-y-1">
                          <p
                            className="font-arabic text-3xl sm:text-4xl leading-[2.4] text-emerald-950"
                            dir="rtl"
                          >
                            {isPeeking ? item.harakat : item.gundul}
                          </p>
                          <p className="text-[11px] font-mono text-emerald-900/55">
                            Rangka: {item.skeletonHint}
                          </p>
                        </div>

                        {isRevealed ? (
                          <div className="space-y-1">
                            <p className="text-base font-bold text-[#044E3B]">{item.latin}</p>
                            <p className="text-xs text-emerald-900/80">{item.meaning}</p>
                            <p className="text-[11px] text-amber-800/90 pt-0.5">{item.tip}</p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleRevealItem(item.id)}
                            className="min-h-[38px] w-full rounded-xl border border-dashed border-amber-500/70 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            Coba baca gundul dulu, ketuk untuk lihat jawaban
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <AudioActionButtons
                          id={`pegon-gd-${item.id}`}
                          title={item.latin}
                          arabic=""
                          latin={item.latin}
                          meaning={item.meaning}
                          arabicLabel="Putar Bacaan"
                          meaningLabel="Putar Artinya"
                          bothLabel="Bacaan & Arti"
                          compact
                        />
                        {isRevealed && (
                          <button
                            type="button"
                            onClick={() => toggleRevealItem(item.id)}
                            className="text-[11px] font-semibold text-emerald-900/65 hover:text-emerald-950 cursor-pointer"
                          >
                            Sembunyikan
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Singkatan Makna Gandul Pesantren */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 space-y-3">
            <div>
              <h4 className="font-display text-lg font-bold text-emerald-950">
                Kode Singkatan Makna Gandul (Kitab Kuning &amp; Pegon)
              </h4>
              <p className="text-xs text-emerald-900/70">
                Huruf kecil gundul yang sering ditulis miring di bawah teks Arab untuk menandai
                posisi kata dalam bahasa Jawa/pesantren.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {PEGON_GUNDUL_ABBREVIATIONS.map((abbr) => (
                <div
                  key={abbr.symbol}
                  className="rounded-xl border border-emerald-900/10 bg-[#FBF9F2] p-3 text-center space-y-0.5"
                >
                  <p className="font-arabic text-3xl leading-[1.7] text-[#044E3B]" dir="rtl">
                    {abbr.symbol}
                  </p>
                  <p className="text-xs font-bold text-emerald-950">
                    {abbr.latin}{' '}
                    <span className="font-arabic font-normal text-amber-800" dir="rtl">
                      ({abbr.pegon})
                    </span>
                  </p>
                  <p className="text-[10.5px] text-emerald-900/65 leading-snug">{abbr.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: LATIHAN BACA BERTAHAP */}
      {view === 'baca' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {PEGON_READING_LEVELS.map((lvl) => {
              const lvlDone = lvl.items.filter((i) => doneItems[i.id]).length;
              const isActive = lvl.level === activeLevel;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setActiveLevel(lvl.level)}
                  className={`rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                      : 'border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                  }`}
                >
                  <p className="text-xs font-bold">Tingkat {lvl.level}</p>
                  <p
                    className={`mt-0.5 text-[10px] font-mono ${
                      isActive ? 'text-amber-200/85' : 'text-emerald-900/60'
                    }`}
                  >
                    {lvlDone}/{lvl.items.length} Dikuasai
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h4 className="font-display text-2xl font-bold text-emerald-950">
                {currentLevelData.title}
              </h4>
              <p className="mt-1 text-sm text-emerald-900/75">{currentLevelData.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {currentLevelData.items.map((item) => {
                const isDone = Boolean(doneItems[item.id]);
                const isRevealed = showLatin || Boolean(revealedIds[item.id]);
                const isPeeking = Boolean(peekHarakatIds[item.id]);
                const displayText = showHarakat || isPeeking ? item.harakat : item.gundul;
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isDone
                        ? 'border-emerald-600/30 bg-emerald-50/40'
                        : 'border-emerald-900/10 bg-[#FBF9F2]/60'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-amber-800">
                          {showHarakat
                            ? 'Pegon Berharakat'
                            : isPeeking
                              ? 'Bantuan Harakat'
                              : 'Pegon Gundul'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {!showHarakat && (
                            <button
                              type="button"
                              onClick={() => togglePeekHarakat(item.id)}
                              className="min-h-[32px] rounded-lg border border-amber-400/60 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-950 hover:bg-amber-100 cursor-pointer"
                            >
                              {isPeeking ? 'Gundul' : 'Intip Harakat'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleItemDone(item.id)}
                            className={`min-h-[32px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                              isDone
                                ? 'bg-[#044E3B] text-amber-100'
                                : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                            <span>{isDone ? 'Sudah Bisa' : 'Tandai Bisa'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-emerald-900/10 px-4 py-4 text-center">
                        <p
                          className="font-arabic text-3xl sm:text-4xl leading-[2.4] text-emerald-950"
                          dir="rtl"
                        >
                          {displayText}
                        </p>
                      </div>

                      {isRevealed ? (
                        <div className="space-y-1">
                          <p className="text-base font-bold text-[#044E3B]">{item.latin}</p>
                          <p className="text-xs text-emerald-900/80">{item.meaning}</p>
                          {item.note && (
                            <p className="text-[11px] text-amber-800/90 pt-0.5">{item.note}</p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleRevealItem(item.id)}
                          className="min-h-[38px] w-full rounded-xl border border-dashed border-amber-500/70 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          Coba baca dulu, lalu ketuk untuk lihat jawaban
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <AudioActionButtons
                        id={`pegon-read-${item.id}`}
                        title={item.latin}
                        arabic=""
                        latin={item.latin}
                        meaning={item.meaning}
                        arabicLabel="Putar Bacaan"
                        meaningLabel="Putar Artinya"
                        bothLabel="Bacaan & Arti"
                        compact
                      />
                      {!showLatin && revealedIds[item.id] && (
                        <button
                          type="button"
                          onClick={() => toggleRevealItem(item.id)}
                          className="text-[11px] font-semibold text-emerald-900/65 hover:text-emerald-950 cursor-pointer"
                        >
                          Sembunyikan lagi
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: KUIS BACA PEGON */}
      {view === 'kuis' && (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-5">
          {quizFinished ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#044E3B]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <p className="text-xs font-semibold text-amber-700">Latihan Selesai</p>
                <h4 className="mt-1 font-display text-3xl font-bold text-emerald-950">
                  Skor Kamu: {quizScore} / {quizLength}
                </h4>
                <p className="mt-1 text-sm text-emerald-900/75 max-w-md mx-auto">
                  {quizScore >= 7
                    ? 'Luar biasa! Mata kamu sudah sangat terbiasa membaca huruf Pegon.'
                    : quizScore >= 5
                      ? 'Bagus! Coba ulangi sekali lagi atau aktifkan mode Pegon Gundul untuk tantangan lebih seru.'
                      : 'Terus berlatih pelan-pelan di tab Huruf & Vokal atau Huruf Gundul lalu ulangi kuis ini.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRestartQuiz}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-sm font-semibold text-amber-100 hover:bg-emerald-900 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Mulai Kuis Baru</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-amber-700">
                    Soal {quizIndex + 1} dari {quizLength} ·{' '}
                    {showHarakat ? 'Berharakat' : 'Pegon Gundul'}
                  </p>
                  <h4 className="font-display text-xl font-bold text-emerald-950">
                    Bagaimana cara membaca tulisan Pegon ini?
                  </h4>
                </div>
                <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#044E3B]">
                  Skor: {quizScore}
                </span>
              </div>

              <div className="rounded-2xl border border-emerald-900/10 bg-[#FBF9F2] px-6 py-8 text-center space-y-3">
                <p
                  className="font-arabic text-4xl sm:text-5xl leading-[2.3] text-emerald-950"
                  dir="rtl"
                >
                  {showHarakat ? currentQuestion.harakat : currentQuestion.gundul}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakArabicLesson(
                      '',
                      currentQuestion.latin,
                      `pegon-hint-${currentQuestion.id}`,
                      'Contoh bacaan Pegon',
                    )
                  }
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-amber-700" />
                  <span>Dengar Suara Bacaan</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {quizChoices.map((choice) => {
                  const isCorrect = choice.id === currentQuestion.id;
                  const isSelected = quizAnswered === choice.id;
                  let btnCls =
                    'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50';
                  if (quizAnswered) {
                    if (isCorrect) {
                      btnCls = 'border-emerald-600 bg-emerald-100 text-emerald-950';
                    } else if (isSelected && !isCorrect) {
                      btnCls = 'border-rose-400 bg-rose-50 text-rose-900';
                    } else {
                      btnCls = 'border-emerald-900/10 bg-white text-emerald-900/50';
                    }
                  }
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={Boolean(quizAnswered)}
                      onClick={() => handleSelectQuizAnswer(choice.id)}
                      className={`min-h-[52px] rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${btnCls}`}
                    >
                      {choice.latin}
                    </button>
                  );
                })}
              </div>

              {quizAnswered && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      {quizAnswered === currentQuestion.id
                        ? 'Benar!'
                        : `Belum tepat. Jawaban benar: "${currentQuestion.latin}"`}
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-900/80">
                      Arti: {currentQuestion.meaning}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{quizIndex + 1 >= quizLength ? 'Lihat Skor' : 'Soal Berikutnya'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* VIEW 5: KONVERTER SEDERHANA LATIN -> PEGON & GUNDUL */}
      {view === 'konverter' && (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h4 className="font-display text-2xl font-bold text-emerald-950">
              Latihan Ubah Tulisan Latin ke Pegon &amp; Gundul
            </h4>
            <p className="mt-1 text-sm text-emerald-900/75">
              Ketik kata bahasa Indonesia atau Jawa sederhana untuk langsung membandingkan bentuk{' '}
              <strong className="text-emerald-950">Gundul Murni</strong>,{' '}
              <strong className="text-emerald-950">Gundul Saksi</strong>, dan{' '}
              <strong className="text-emerald-950">Berharakat</strong> di perangkatmu.
            </p>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-emerald-900" htmlFor="pegon-input">
              Teks Latin
            </label>
            <input
              id="pegon-input"
              type="text"
              value={latinInput}
              onChange={(e) => setLatinInput(e.target.value)}
              placeholder="Contoh: ngaji bareng guru"
              className="w-full rounded-xl border border-emerald-900/20 bg-[#FBF9F2] px-4 py-3 text-sm text-emerald-950 focus:border-[#044E3B] focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2">
              {['ngaji bareng guru', 'sabar bakal slamet', 'pagi cerah', 'bapak ibu', 'utawi iku'].map(
                (sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setLatinInput(sample)}
                    className="min-h-[32px] rounded-lg border border-emerald-900/15 bg-white px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                  >
                    {sample}
                  </button>
                ),
              )}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
              {(
                [
                  { id: 'gundul-murni', label: 'Gundul Murni' },
                  { id: 'gundul', label: 'Gundul (Saksi ا/ي/و)' },
                  { id: 'berharakat', label: 'Berharakat' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setConverterMode(mode.id)}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    converterMode === mode.id
                      ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                      : 'text-emerald-900/75 hover:text-emerald-950'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-[#FBF9F2] px-5 py-7 text-center space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              {converterMode === 'gundul-murni'
                ? 'Hasil Gundul Murni (Tanpa Harakat & Vokal Dalam)'
                : converterMode === 'gundul'
                  ? 'Hasil Gundul Kitab (Tanpa Harakat, Dengan Saksi ا/ي/و)'
                  : 'Hasil Pegon Berharakat'}
            </p>
            <p
              className="font-arabic text-4xl sm:text-5xl leading-[2.4] text-emerald-950 min-h-[72px] break-words"
              dir="rtl"
            >
              {pegonOutput || '—'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakArabicLesson('', latinInput.trim(), 'pegon-converter', latinInput.trim())
                }
                disabled={!latinInput.trim()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-emerald-900 disabled:opacity-40 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Putar Bacaan</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPegon}
                disabled={!pegonOutput}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
              >
                {copiedPegon ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Pegon</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {previewModes && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'gundul-murni', label: 'Gundul Murni' },
                  { id: 'gundul', label: 'Gundul Saksi' },
                  { id: 'berharakat', label: 'Berharakat' },
                ] as const
              ).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setConverterMode(entry.id)}
                  className={`rounded-xl border px-3.5 py-2.5 text-center transition-colors cursor-pointer ${
                    converterMode === entry.id
                      ? 'border-[#044E3B] bg-emerald-50/70'
                      : 'border-emerald-900/10 bg-white hover:bg-[#FBF9F2]'
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/60">
                    {entry.label}
                  </p>
                  <p
                    className="mt-1 font-arabic text-2xl leading-[1.9] text-emerald-950 break-words"
                    dir="rtl"
                  >
                    {previewModes[entry.id]}
                  </p>
                </button>
              ))}
            </div>
          )}

          <p className="text-xs text-emerald-900/65 leading-relaxed">
            Catatan: Pengubah ini memakai aturan dasar huruf khusus (c→چ, ng→ڠ, g→ڮ, ny→ڽ, p→ڤ) dan
            pilihan gundul murni / saksi vokal (a→ا, i/e→ي, u/o→و). Untuk kata serapan Arab (seperti
            salat, ikhlas, sabar), ejaan kitab pesantren biasanya tetap mengikuti tulisan Arab
            aslinya.
          </p>
        </div>
      )}
    </div>
  );
};
