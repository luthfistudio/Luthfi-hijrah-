import React, { useEffect, useState } from 'react';
import { DEFAULT_APP_LOGO_URL, isSafeImageUrl, MAX_LOGO_IMAGE_CHARS } from '../lib/appConfig';

interface AppBrandLogoProps {
  logoUrl?: string;
  appName: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AppBrandLogoProps['size']>, string> = {
  xs: 'h-7 w-7',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-24 w-24',
};

const ICON_CLASSES: Record<NonNullable<AppBrandLogoProps['size']>, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-12 w-12',
};

export const AppBrandLogo: React.FC<AppBrandLogoProps> = ({
  logoUrl = '',
  appName,
  size = 'sm',
  shape = 'circle',
  className = '',
}) => {
  const [customFailed, setCustomFailed] = useState(false);
  const [defaultFailed, setDefaultFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [logoUrl]);

  const trimmed = logoUrl.trim();
  const hasValidCustom =
    Boolean(trimmed) && !customFailed && isSafeImageUrl(trimmed, MAX_LOGO_IMAGE_CHARS);
  const activeSrc = hasValidCustom ? trimmed : !defaultFailed ? DEFAULT_APP_LOGO_URL : '';
  const shapeCls = shape === 'circle' ? 'rounded-full' : 'rounded-xl';

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#073622] shadow-sm ${SIZE_CLASSES[size]} ${shapeCls} ${className}`}
    >
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={`Logo ${appName}`}
          className="h-full w-full object-cover"
          onError={() => {
            if (hasValidCustom) {
              setCustomFailed(true);
            } else {
              setDefaultFailed(true);
            }
          }}
        />
      ) : (
        <svg viewBox="0 0 64 64" className={ICON_CLASSES[size]} aria-hidden="true">
          <path
            d="M36 12a20 20 0 1 0 16 32 15.5 15.5 0 1 1-16-32z"
            fill="#E5C158"
          />
          <polygon
            points="44,18 46,23 51,23 47,26 48.5,31 44,28 39.5,31 41,26 37,23 42,23"
            fill="#F7E3A1"
          />
        </svg>
      )}
    </span>
  );
};
