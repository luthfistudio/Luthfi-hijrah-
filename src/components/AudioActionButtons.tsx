import React, { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import {
  getLessonAudioState,
  speakArabicAndMeaning,
  speakArabicLesson,
  speakMeaningOnlyLesson,
  stopAllLessonAudio,
  subscribeLessonAudioState,
  type LessonAudioState,
} from '../lib/audioEngine';

interface AudioActionButtonsProps {
  id: string;
  title?: string;
  arabic?: string;
  latin?: string;
  meaning?: string;
  arabicLabel?: string;
  meaningLabel?: string;
  bothLabel?: string;
  variant?: 'light' | 'dark';
  compact?: boolean;
  showMeaningButton?: boolean;
  onBeforePlay?: () => void;
  className?: string;
}

export const AudioActionButtons: React.FC<AudioActionButtonsProps> = ({
  id,
  title = 'Bacaan',
  arabic = '',
  latin = '',
  meaning = '',
  arabicLabel = 'Putar Arab',
  meaningLabel = 'Putar Artinya',
  bothLabel = 'Putar Arab & Arti',
  variant = 'light',
  compact = false,
  showMeaningButton = true,
  onBeforePlay,
  className = '',
}) => {
  const [audioState, setAudioState] = useState<LessonAudioState>(getLessonAudioState);

  useEffect(() => subscribeLessonAudioState(setAudioState), []);

  const hasArabic = Boolean((arabic || latin).trim());
  const hasMeaning = Boolean(meaning.trim());
  if (!hasArabic && !hasMeaning) return null;

  const isArabActive = audioState.key === id && audioState.mode === 'arab';
  const isMeaningActive = audioState.key === id && audioState.mode === 'meaning';
  const isBothActive = audioState.key === id && audioState.mode === 'both';

  const sizeCls = compact
    ? 'min-h-[34px] px-2.5 py-1 text-[11px] rounded-lg'
    : 'min-h-[38px] px-3 py-1.5 text-xs rounded-xl';

  const idleBaseCls =
    variant === 'dark'
      ? 'border border-amber-300/30 bg-emerald-950/75 text-amber-100 hover:bg-emerald-800'
      : 'border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-900 hover:text-white';

  const idleBothCls =
    variant === 'dark'
      ? 'border border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-emerald-950'
      : 'border border-emerald-800/20 bg-emerald-50 text-emerald-950 hover:bg-[#044E3B] hover:text-amber-100';

  const activeCls =
    variant === 'dark'
      ? 'border border-amber-300 bg-amber-400 text-emerald-950 hover:bg-amber-300'
      : 'border border-amber-500 bg-amber-400 text-emerald-950 hover:bg-amber-300';

  const handleArab = () => {
    if (isArabActive) {
      stopAllLessonAudio();
      return;
    }
    onBeforePlay?.();
    speakArabicLesson(arabic, latin, id, title);
  };

  const handleMeaning = () => {
    if (isMeaningActive) {
      stopAllLessonAudio();
      return;
    }
    onBeforePlay?.();
    speakMeaningOnlyLesson(meaning, id, `${title} — Artinya`);
  };

  const handleBoth = () => {
    if (isBothActive) {
      stopAllLessonAudio();
      return;
    }
    onBeforePlay?.();
    speakArabicAndMeaning(arabic, meaning, latin, id, title);
  };

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {hasArabic && (
        <button
          type="button"
          onClick={handleArab}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${sizeCls} ${
            isArabActive ? activeCls : idleBaseCls
          }`}
          aria-label={isArabActive ? 'Hentikan audio' : `${arabicLabel}: ${title}`}
        >
          {isArabActive ? (
            <Square className="h-3 w-3 fill-current" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          <span>{isArabActive ? 'Hentikan' : arabicLabel}</span>
        </button>
      )}

      {showMeaningButton && hasMeaning && (
        <button
          type="button"
          onClick={handleMeaning}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${sizeCls} ${
            isMeaningActive ? activeCls : idleBaseCls
          }`}
          aria-label={isMeaningActive ? 'Hentikan audio' : `${meaningLabel}: ${title}`}
        >
          {isMeaningActive ? (
            <Square className="h-3 w-3 fill-current" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          <span>{isMeaningActive ? 'Hentikan' : meaningLabel}</span>
        </button>
      )}

      {hasArabic && hasMeaning && (
        <button
          type="button"
          onClick={handleBoth}
          className={`inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${sizeCls} ${
            isBothActive ? activeCls : idleBothCls
          }`}
          aria-label={isBothActive ? 'Hentikan audio' : `${bothLabel}: ${title}`}
        >
          {isBothActive ? (
            <Square className="h-3 w-3 fill-current" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          <span>
            {isBothActive
              ? audioState.stage === 'meaning'
                ? 'Hentikan (Arti)'
                : 'Hentikan (Arab)'
              : bothLabel}
          </span>
        </button>
      )}
    </div>
  );
};
