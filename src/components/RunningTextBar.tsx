import React from 'react';
import { Megaphone, Trophy } from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { formatRupiah } from '../lib/appConfig';

interface RunningTextBarProps {
  onClick?: () => void;
  className?: string;
}

export const RunningTextBar: React.FC<RunningTextBarProps> = ({ onClick, className = '' }) => {
  const { config, leaderboard } = useAppConfig();

  if (!config.runningTextEnabled) {
    return null;
  }

  const topThree = leaderboard.slice(0, 3);
  const tickerItems: Array<{ kind: 'text' | 'donor'; content: string }> = [
    { kind: 'text', content: config.runningText || `Selamat datang di ${config.appName}` },
  ];

  if (topThree.length > 0) {
    const summary = topThree
      .map((row) => `#${row.rank} ${row.donorName} (${formatRupiah(row.totalAmount)})`)
      .join('  •  ');
    tickerItems.push({ kind: 'donor', content: `Top Donatur: ${summary}` });
  } else {
    tickerItems.push({
      kind: 'donor',
      content: `Jadilah Donatur #1 di Papan Donasi ${config.appName} (Mulai Rp 10.000)`,
    });
  }

  tickerItems.push({
    kind: 'text',
    content: 'Donasi mulai Rp 10.000 & kirim bukti transfer untuk membuka kirim pesan di Chat Global',
  });

  const renderTrackGroup = (prefix: string) => (
    <div className="flex items-center gap-8 pr-8 shrink-0" aria-hidden={prefix === 'b'}>
      {tickerItems.map((item, idx) => (
        <span
          key={`${prefix}-${idx}`}
          className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap"
        >
          {item.kind === 'donor' ? (
            <Trophy className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          ) : (
            <Megaphone className="h-3.5 w-3.5 text-amber-200 shrink-0" />
          )}
          <span className={item.kind === 'donor' ? 'text-amber-200 font-semibold' : 'text-emerald-50'}>
            {item.content}
          </span>
          <span className="text-amber-400/60">✦</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      role="region"
      aria-label="Informasi berjalan dan top donatur"
      onClick={onClick}
      className={`lh-marquee-container relative overflow-hidden bg-[#022C22] text-amber-100 border-b border-amber-400/25 ${
        onClick ? 'cursor-pointer hover:bg-[#044E3B] transition-colors' : ''
      } ${className}`}
    >
      <div className="flex h-8 items-center">
        <div className="lh-marquee-track">
          {renderTrackGroup('a')}
          {renderTrackGroup('b')}
        </div>
      </div>
    </div>
  );
};
