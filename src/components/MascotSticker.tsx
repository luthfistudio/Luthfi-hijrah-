import reactionAdzan from '../assets/images/reactions/reaction_adzan.jpg';
import reactionAmazed from '../assets/images/reactions/reaction_amazed.jpg';
import reactionDoa from '../assets/images/reactions/reaction_doa.jpg';
import reactionGrateful from '../assets/images/reactions/reaction_grateful.jpg';
import reactionHappy from '../assets/images/reactions/reaction_happy.jpg';
import reactionQuran from '../assets/images/reactions/reaction_quran.jpg';
import reactionSalam from '../assets/images/reactions/reaction_salam.jpg';
import reactionSorry from '../assets/images/reactions/reaction_sorry.jpg';
import reactionSpirit from '../assets/images/reactions/reaction_spirit.jpg';
import reactionTasbih from '../assets/images/reactions/reaction_tasbih.jpg';
import reactionThinking from '../assets/images/reactions/reaction_thinking.jpg';
import reactionThumbsup from '../assets/images/reactions/reaction_thumbsup.jpg';
import type { MascotReactionName } from '../lib/notifications';

export type MascotReaction = MascotReactionName;

export const MASCOT_REACTIONS: Record<MascotReaction, string> = {
  adzan: reactionAdzan,
  salam: reactionSalam,
  happy: reactionHappy,
  thumbsup: reactionThumbsup,
  doa: reactionDoa,
  quran: reactionQuran,
  tasbih: reactionTasbih,
  grateful: reactionGrateful,
  sorry: reactionSorry,
  thinking: reactionThinking,
  amazed: reactionAmazed,
  spirit: reactionSpirit,
};

export const MASCOT_LABELS: Record<MascotReaction, string> = {
  adzan: 'Adzan',
  salam: 'Salam',
  happy: 'Alhamdulillah!',
  thumbsup: 'Bagus!',
  doa: 'Berdoa',
  quran: 'Mengaji',
  tasbih: 'Berdzikir',
  grateful: 'Bersyukur',
  sorry: 'Muhasabah',
  thinking: 'Mencari',
  amazed: 'MasyaAllah!',
  spirit: 'Semangat!',
};

interface MascotStickerProps {
  reaction: MascotReaction;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  alt?: string;
  title?: string;
  className?: string;
  ring?: 'gold' | 'emerald' | 'none';
}

const SIZE_CLASSES: Record<NonNullable<MascotStickerProps['size']>, string> = {
  xs: 'w-9 h-9 rounded-xl p-0.5',
  sm: 'w-11 h-11 rounded-xl p-0.5',
  md: 'w-14 h-14 rounded-2xl p-1',
  lg: 'w-20 h-20 rounded-2xl p-1',
};

const RING_CLASSES: Record<NonNullable<MascotStickerProps['ring']>, string> = {
  gold: 'border border-amber-400/70 shadow-sm',
  emerald: 'border border-emerald-500/35 shadow-sm',
  none: '',
};

export function MascotSticker({
  reaction,
  size = 'sm',
  alt,
  title,
  className = '',
  ring = 'gold',
}: MascotStickerProps) {
  const src = MASCOT_REACTIONS[reaction] || MASCOT_REACTIONS.salam;
  const fallbackLabel = MASCOT_LABELS[reaction] || 'Luthfi Hijrah';

  return (
    <span
      title={title || fallbackLabel}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white select-none ${SIZE_CLASSES[size]} ${RING_CLASSES[ring]} ${className}`}
    >
      <img
        src={src}
        alt={alt || `Reaksi ${fallbackLabel} Luthfi Hijrah`}
        loading="lazy"
        draggable={false}
        className="w-full h-full object-contain rounded-[inherit]"
      />
    </span>
  );
}
