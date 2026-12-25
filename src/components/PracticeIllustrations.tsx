import React from 'react';
import wudhu01 from '../assets/images/practice/wudhu_01.jpg';
import wudhu02 from '../assets/images/practice/wudhu_02.jpg';
import wudhu03 from '../assets/images/practice/wudhu_03.jpg';
import wudhu04 from '../assets/images/practice/wudhu_04.jpg';
import wudhu05 from '../assets/images/practice/wudhu_05.jpg';
import wudhu06 from '../assets/images/practice/wudhu_06.jpg';
import wudhu07 from '../assets/images/practice/wudhu_07.jpg';
import wudhu08 from '../assets/images/practice/wudhu_08.jpg';
import wudhu09 from '../assets/images/practice/wudhu_09.jpg';
import wudhu10 from '../assets/images/practice/wudhu_10.jpg';

import sholat01 from '../assets/images/practice/sholat_01.jpg';
import sholat02 from '../assets/images/practice/sholat_02.jpg';
import sholat03 from '../assets/images/practice/sholat_03.jpg';
import sholat04 from '../assets/images/practice/sholat_04.jpg';
import sholat05 from '../assets/images/practice/sholat_05.jpg';
import sholat06 from '../assets/images/practice/sholat_06.jpg';
import sholat07 from '../assets/images/practice/sholat_07.jpg';
import sholat08 from '../assets/images/practice/sholat_08.jpg';
import sholat09 from '../assets/images/practice/sholat_09.jpg';
import sholat10 from '../assets/images/practice/sholat_10.jpg';
import sholat11 from '../assets/images/practice/sholat_11.jpg';
import sholat12 from '../assets/images/practice/sholat_12.jpg';

interface StepIllustrationProps {
  kind: 'wudhu' | 'wajib' | 'mayit-position';
  step?: number;
}

const EMERALD = '#044E3B';
const SAGE = '#D1FAE5';
const GOLD = '#D4AF37';

const WUDHU_IMAGES: Record<number, { src: string; alt: string; caption: string }> = {
  1: { src: wudhu01, alt: 'Praktek wudhu langkah 1: membaca basmalah dan niat', caption: 'Basmalah & Niat' },
  2: { src: wudhu02, alt: 'Praktek wudhu langkah 2: mencuci kedua telapak tangan', caption: 'Cuci Telapak Tangan (3×)' },
  3: { src: wudhu03, alt: 'Praktek wudhu langkah 3: berkumur-kumur', caption: 'Berkumur-kumur (3×)' },
  4: { src: wudhu04, alt: 'Praktek wudhu langkah 4: menghirup dan mengeluarkan air dari hidung', caption: 'Basuh Hidung (3×)' },
  5: { src: wudhu05, alt: 'Praktek wudhu langkah 5: membasuh seluruh wajah', caption: 'Basuh Wajah (Rukun)' },
  6: { src: wudhu06, alt: 'Praktek wudhu langkah 6: membasuh kedua tangan hingga siku', caption: 'Basuh Tangan s.d. Siku' },
  7: { src: wudhu07, alt: 'Praktek wudhu langkah 7: mengusap kepala', caption: 'Usap Kepala (Rukun)' },
  8: { src: wudhu08, alt: 'Praktek wudhu langkah 8: mengusap kedua telinga', caption: 'Usap Kedua Telinga' },
  9: { src: wudhu09, alt: 'Praktek wudhu langkah 9: membasuh kedua kaki hingga mata kaki', caption: 'Basuh Kaki s.d. Mata Kaki' },
  10: { src: wudhu10, alt: 'Praktek wudhu langkah 10: doa setelah wudhu', caption: 'Doa Setelah Wudhu' },
};

const SHOLAT_IMAGES: Record<number, { src: string; alt: string; caption: string }> = {
  1: { src: sholat01, alt: 'Praktek sholat langkah 1: berdiri tegak menghadap kiblat', caption: 'Berdiri Tegak & Niat' },
  2: { src: sholat02, alt: 'Praktek sholat langkah 2: takbiratul ihram', caption: 'Takbiratul Ihram' },
  3: { src: sholat03, alt: 'Praktek sholat langkah 3: bersedekap membaca doa iftitah', caption: 'Bersedekap · Doa Iftitah' },
  4: { src: sholat03, alt: 'Praktek sholat langkah 4: bersedekap membaca Al-Fatihah dan surah', caption: 'Bersedekap · Al-Fatihah' },
  5: { src: sholat04, alt: 'Praktek sholat langkah 5: ruku dengan tuma’ninah', caption: 'Ruku’ · Punggung Lurus' },
  6: { src: sholat05, alt: 'Praktek sholat langkah 6: i’tidal berdiri tegak kembali', caption: 'I’tidal · Bangkit Tegak' },
  7: { src: sholat06, alt: 'Praktek sholat langkah 7: sujud pertama', caption: 'Sujud Pertama' },
  8: { src: sholat07, alt: 'Praktek sholat langkah 8: duduk di antara dua sujud', caption: 'Duduk Antara Dua Sujud' },
  9: { src: sholat08, alt: 'Praktek sholat langkah 9: sujud kedua', caption: 'Sujud Kedua' },
  10: { src: sholat09, alt: 'Praktek sholat langkah 10: duduk tasyahud awal iftirasy', caption: 'Tasyahud Awal (Iftirasy)' },
  11: { src: sholat10, alt: 'Praktek sholat langkah 11: duduk tasyahud akhir tawarruk', caption: 'Tasyahud Akhir (Tawarruk)' },
};

function MayitPositionSvg() {
  return (
    <svg
      viewBox="0 0 460 150"
      className="h-full w-full block"
      role="img"
      aria-label="Diagram posisi imam pada sholat jenazah laki-laki dan perempuan"
    >
      <rect width="460" height="150" rx="14" fill="#F4F8F6" />

      {/* Panel 1: Laki-laki */}
      <g transform="translate(16 14)">
        <rect width="206" height="122" rx="10" fill="#FFFFFF" stroke={EMERALD} strokeOpacity="0.16" />
        <text x="103" y="20" textAnchor="middle" fill={EMERALD} fontSize="11" fontWeight="700">
          Jenazah Laki-Laki
        </text>
        <line x1="166" y1="36" x2="190" y2="36" stroke={GOLD} strokeWidth="2" />
        <polygon points="194,36 186,32 186,40" fill={GOLD} />
        <text x="178" y="30" textAnchor="middle" fill="#92400E" fontSize="8">Kiblat</text>
        <rect x="122" y="38" width="24" height="68" rx="10" fill={SAGE} stroke={EMERALD} strokeWidth="1.5" />
        <circle cx="134" cy="48" r="6" fill={EMERALD} />
        <text x="164" y="51" fill={EMERALD} fontSize="9">Kepala</text>
        <circle cx="72" cy="48" r="9" fill={GOLD} />
        <text x="72" y="68" textAnchor="middle" fill={EMERALD} fontSize="9" fontWeight="700">Imam</text>
        <line x1="84" y1="48" x2="120" y2="48" stroke={GOLD} strokeWidth="2" strokeDasharray="3 3" />
        <text x="103" y="114" textAnchor="middle" fill="#475569" fontSize="9">
          Imam sejajar bagian kepala jenazah
        </text>
      </g>

      {/* Panel 2: Perempuan */}
      <g transform="translate(238 14)">
        <rect width="206" height="122" rx="10" fill="#FFFFFF" stroke={EMERALD} strokeOpacity="0.16" />
        <text x="103" y="20" textAnchor="middle" fill={EMERALD} fontSize="11" fontWeight="700">
          Jenazah Perempuan
        </text>
        <line x1="166" y1="36" x2="190" y2="36" stroke={GOLD} strokeWidth="2" />
        <polygon points="194,36 186,32 186,40" fill={GOLD} />
        <text x="178" y="30" textAnchor="middle" fill="#92400E" fontSize="8">Kiblat</text>
        <rect x="122" y="38" width="24" height="68" rx="10" fill={SAGE} stroke={EMERALD} strokeWidth="1.5" />
        <circle cx="134" cy="48" r="6" fill={EMERALD} />
        <text x="164" y="75" fill={EMERALD} fontSize="9">Tengah</text>
        <circle cx="72" cy="72" r="9" fill={GOLD} />
        <text x="72" y="92" textAnchor="middle" fill={EMERALD} fontSize="9" fontWeight="700">Imam</text>
        <line x1="84" y1="72" x2="120" y2="72" stroke={GOLD} strokeWidth="2" strokeDasharray="3 3" />
        <text x="103" y="114" textAnchor="middle" fill="#475569" fontSize="9">
          Imam sejajar bagian tengah / perut
        </text>
      </g>
    </svg>
  );
}

export const PracticeIllustration: React.FC<StepIllustrationProps> = ({ kind, step = 1 }) => {
  if (kind === 'mayit-position') {
    return (
      <figure className="overflow-hidden rounded-xl border border-emerald-900/10 bg-[#F4F8F6]">
        <MayitPositionSvg />
      </figure>
    );
  }

  // Step 12 Salam shows both cropped salam illustrations side-by-side (right shoulder first, then left shoulder)
  if (kind === 'wajib' && step === 12) {
    return (
      <figure className="w-full sm:w-[270px] shrink-0 overflow-hidden rounded-xl border border-emerald-900/10 bg-white">
        <div className="grid grid-cols-2 divide-x divide-emerald-900/10 bg-white">
          <div className="p-1.5 flex flex-col items-center">
            <img
              src={sholat12}
              alt="Salam pertama menoleh ke kanan"
              loading="lazy"
              className="aspect-[460/380] w-full object-contain"
            />
            <span className="mt-1 text-[10px] font-semibold text-emerald-900">1. Kanan</span>
          </div>
          <div className="p-1.5 flex flex-col items-center">
            <img
              src={sholat11}
              alt="Salam kedua menoleh ke kiri"
              loading="lazy"
              className="aspect-[460/380] w-full object-contain"
            />
            <span className="mt-1 text-[10px] font-semibold text-emerald-900">2. Kiri</span>
          </div>
        </div>
        <figcaption className="border-t border-emerald-900/10 bg-[#F4F8F6] px-2.5 py-1.5 text-center text-[11px] font-semibold text-emerald-900">
          Salam Kanan lalu Kiri
        </figcaption>
      </figure>
    );
  }

  const item =
    kind === 'wudhu'
      ? WUDHU_IMAGES[step] || WUDHU_IMAGES[1]
      : SHOLAT_IMAGES[step] || SHOLAT_IMAGES[1];

  return (
    <figure className="w-full sm:w-[240px] shrink-0 overflow-hidden rounded-xl border border-emerald-900/10 bg-white">
      <div className="bg-white p-1.5">
        <img
          src={item.src}
          alt={item.alt}
          loading="lazy"
          className="aspect-[460/380] w-full object-contain"
        />
      </div>
      <figcaption className="border-t border-emerald-900/10 bg-[#F4F8F6] px-2.5 py-1.5 text-center text-[11px] font-semibold text-emerald-900">
        {item.caption}
      </figcaption>
    </figure>
  );
};
