import React from 'react';
import type { HouseId } from '../types/game';

interface HouseSymbolProps {
  house: HouseId;
  className?: string;
  color?: string;
}

/**
 * Custom House Signet Symbols:
 * - solis (House Solis): Gold 5-pointed sun symbol
 * - lumen (House Lantern): Silver elongated hollow diamond with vertical slit of light
 * - verdant (House Verdant): Green symmetrical 3-branched tree rooted on horizontal baseline
 * - umbra (House Cairn): Very dark grey column of 3 tapered flat stones
 * - crimson (House Anvil): Rusty red stylized horned anvil silhouette
 */
export const HouseSymbol: React.FC<HouseSymbolProps> = ({ house, className = 'w-4 h-4', color }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      style={color ? { color } : undefined}
      aria-hidden="true"
      fill="none"
    >
      {house === 'solis' && (
        <g>
          {/* 5-pointed Sun Symbol */}
          <path
            d="M16 2.5 L19.4 10.6 L28.2 11.4 L21.5 17.2 L23.5 25.8 L16 21.3 L8.5 25.8 L10.5 17.2 L3.8 11.4 L12.6 10.6 Z"
            fill="currentColor"
          />
          <circle cx="16" cy="15.8" r="3.4" fill="#FFFBEB" fillOpacity="0.9" />
        </g>
      )}

      {house === 'lumen' && (
        <g>
          {/* Elongated hollow diamond enclosing a single vertical slit of light */}
          <polygon
            points="16,2.2 25.2,16 16,29.8 6.8,16"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinejoin="round"
            fill="none"
          />
          <rect x="14.6" y="9.2" width="2.8" height="13.6" rx="1.4" fill="currentColor" />
        </g>
      )}

      {house === 'verdant' && (
        <g>
          {/* Symmetrical three-branched oak/cypress silhouette rooted in a solid horizontal baseline */}
          <rect x="4" y="25.5" width="24" height="3" rx="1.2" fill="currentColor" />
          {/* Central trunk & upright center bough */}
          <path
            d="M16 3 C18.5 6.8 18.7 10.5 17.5 13.5 L17.5 26 L14.5 26 L14.5 13.5 C13.3 10.5 13.5 6.8 16 3 Z"
            fill="currentColor"
          />
          {/* Symmetrical left branch */}
          <path
            d="M14.8 20.5 C10.4 19.6 7.2 16.4 6.6 11.6 C9.6 11.8 12.6 13.6 14.8 17 Z"
            fill="currentColor"
          />
          {/* Symmetrical right branch */}
          <path
            d="M17.2 20.5 C21.6 19.6 24.8 16.4 25.4 11.6 C22.4 11.8 19.4 13.6 17.2 17 Z"
            fill="currentColor"
          />
        </g>
      )}

      {house === 'umbra' && (
        <g>
          {/* Three tapered flat stones balanced vertically in a clean totemic column */}
          <polygon points="11.2,4.5 20.8,4.5 19.3,9.5 12.7,9.5" fill="currentColor" />
          <polygon points="8.5,12.5 23.5,12.5 21.8,18 10.2,18" fill="currentColor" />
          <polygon points="5.5,21 26.5,21 24.5,27 7.5,27" fill="currentColor" />
        </g>
      )}

      {house === 'crimson' && (
        <g>
          {/* Stylized horned anvil silhouette */}
          <path
            d="M2.8 11 L10.2 9.5 L26.5 9.5 L28 13.2 L21.2 14.4 L19.6 20.6 L24.5 24.8 L24.5 27.2 L7.5 27.2 L7.5 24.8 L12.4 20.6 L11.4 15.6 C7.4 15.2 4.3 13.6 2.8 11 Z"
            fill="currentColor"
          />
        </g>
      )}
    </svg>
  );
};
