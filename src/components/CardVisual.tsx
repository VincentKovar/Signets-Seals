import React, { useEffect, useState } from 'react';
import { Shield, Swords, Sparkles, Compass, ScrollText, KeyRound, Eye } from 'lucide-react';
import type { CardDefinition, HouseId } from '../types/game';
import { getCardArtImage, HOUSE_META } from '../data/inkboundCatalog';
import { HouseSymbol } from './HouseSymbol';

interface CardVisualProps {
  card: CardDefinition;
  compact?: boolean;
  fullWidth?: boolean;
  exerted?: boolean;
  sealedShut?: boolean;
  shake?: boolean;
  damage?: number;
  strengthBonus?: number;
  effectivePower?: number;
  effectiveWillpower?: number;
  playable?: boolean;
  selected?: boolean;
  onClick?: () => void;
  onInspect?: () => void;
  countBadge?: number;
}

const HOUSE_GRADIENTS: Record<HouseId, string> = {
  solis: 'from-amber-100 via-yellow-50 to-amber-100',
  lumen: 'from-slate-200 via-zinc-50 to-slate-200',
  verdant: 'from-emerald-100 via-green-50 to-teal-100',
  crimson: 'from-red-100 via-orange-50 to-red-100',
  umbra: 'from-zinc-200 via-stone-100 to-zinc-200',
};

const HOUSE_RING: Record<HouseId, string> = {
  solis: 'border-amber-400',
  lumen: 'border-slate-400',
  verdant: 'border-emerald-500',
  crimson: 'border-[#B9382C]',
  umbra: 'border-zinc-700',
};

const HOUSE_HEADER_BG: Record<HouseId, string> = {
  solis: 'bg-amber-600',
  lumen: 'bg-slate-600',
  verdant: 'bg-emerald-700',
  crimson: 'bg-[#9E2A20]',
  umbra: 'bg-zinc-800',
};

function EmblemArt({ card }: { card: CardDefinition }) {
  const meta = HOUSE_META[card.house];
  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${HOUSE_GRADIENTS[card.house]} flex flex-col items-center justify-center p-3 relative overflow-hidden`}
    >
      <div className="w-16 h-16 rounded-full bg-white/85 border-2 flex items-center justify-center shadow-xs" style={{ borderColor: meta.accentHex }}>
        <HouseSymbol house={card.house} className="w-10 h-10" color={meta.accentHex} />
      </div>
      <div className="mt-1.5 text-[10px] font-mono-nums font-semibold text-stone-700 flex items-center gap-1">
        {card.archetype === 'canto' && <ScrollText className="w-3 h-3" />}
        {card.archetype === 'relic' && <KeyRound className="w-3 h-3" />}
        {card.archetype === 'glimmer' && <Compass className="w-3 h-3" />}
        <span className="uppercase tracking-wider">
          {card.archetype === 'glimmer' ? 'imprint' : card.archetype === 'canto' ? 'writ' : card.archetype}
        </span>
      </div>
    </div>
  );
}

export const CardVisual: React.FC<CardVisualProps> = ({
  card,
  compact = false,
  fullWidth = false,
  exerted = false,
  sealedShut = false,
  shake = false,
  damage = 0,
  strengthBonus = 0,
  effectivePower,
  effectiveWillpower,
  playable = false,
  selected = false,
  onClick,
  onInspect,
  countBadge,
}) => {
  const [imgError, setImgError] = useState(false);
  const meta = HOUSE_META[card.house];
  const baseWillpower = effectiveWillpower ?? card.willpower;
  const currentWillpower = Math.max(0, baseWillpower - damage);
  const currentStrength = effectivePower ?? (card.strength + strengthBonus);
  const isPowerBuffed = effectivePower !== undefined ? effectivePower > card.strength : strengthBonus > 0;
  const artSrc = getCardArtImage(card);
  const isEpic = card.rarity === 'Vault Epic';
  const hasBespokeArt = Boolean(card.artImage);

  useEffect(() => {
    setImgError(false);
  }, [card.id, artSrc]);

  const sizeClass = compact
    ? fullWidth
      ? 'w-full h-48'
      : 'w-36 h-48 shrink-0'
    : 'w-full h-full';

  return (
    <div className={`relative group ${sizeClass} ${shake ? 'animate-[card-shake_0.32s_ease-in-out]' : ''}`}>
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={`w-full h-full text-left bg-white rounded-xl border-2 transition-transform duration-150 select-none overflow-hidden flex flex-col ${
          isEpic ? 'border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.32)]' : HOUSE_RING[card.house]
        } ${
          exerted ? 'rotate-6 opacity-85 ring-2 ring-amber-300' : ''
        } ${
          sealedShut ? 'ring-2 ring-rose-400/90' : ''
        } ${playable ? 'ring-2 ring-emerald-400 shadow-md -translate-y-1 cursor-pointer' : ''} ${
          selected ? 'ring-4 ring-[#D1357A] -translate-y-1.5 shadow-lg' : ''
        } ${onClick ? 'hover:-translate-y-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D1357A]' : 'cursor-default'}`}
      >
        {/* Top Bar: Wax Cost + Meltable ring + Name */}
        <div
          className={`flex items-center justify-between gap-1.5 px-2.5 shrink-0 text-white ${
            compact ? 'h-8' : 'h-9'
          } ${HOUSE_HEADER_BG[card.house]}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`${compact ? 'w-5 h-5 text-[11px]' : 'w-6 h-6 text-xs'} rounded-full flex items-center justify-center font-mono-nums font-bold shrink-0 ${
                card.inkable ? 'ring-2 ring-amber-300 bg-black/30 text-amber-200' : 'bg-black/25 text-white/90'
              }`}
              title={card.inkable ? 'Meltable (Can be melted into Signet Wax)' : 'Non-Meltable'}
            >
              {card.cost}
            </span>
            <span className="text-xs font-semibold truncate">{card.name}</span>
          </div>
          {countBadge !== undefined && countBadge > 0 && (
            <span className="text-[11px] font-mono-nums font-bold text-amber-200 shrink-0">
              ×{countBadge}
            </span>
          )}
        </div>

        {isEpic && (
          <div className="h-[3px] w-full shrink-0 bg-gradient-to-r from-amber-400 via-yellow-100 to-amber-500" />
        )}

        {/* Art Frame */}
        <div
          className={`relative w-full shrink-0 ${
            compact ? 'h-20' : 'aspect-[4/3]'
          } bg-stone-100 overflow-hidden border-b border-stone-200`}
        >
          {artSrc && !imgError ? (
            <img
              src={artSrc}
              alt={card.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover ${hasBespokeArt ? 'object-top' : 'object-center'}`}
            />
          ) : (
            <EmblemArt card={card} />
          )}

          {/* Subtle vignette for readability & House-background archetype distinction */}
          {!imgError && (
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
          )}

          {!hasBespokeArt && !imgError && card.archetype === 'canto' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="absolute inset-1 rounded-md border border-amber-200/75" />
              <div
                className={`${
                  compact ? 'w-8 h-8' : 'w-11 h-11'
                } rounded-full bg-white/88 border shadow-sm flex items-center justify-center`}
                style={{ borderColor: meta.accentHex }}
              >
                <ScrollText className={compact ? 'w-4 h-4' : 'w-5 h-5'} style={{ color: meta.accentHex }} />
              </div>
            </div>
          )}

          {!hasBespokeArt && !imgError && card.archetype === 'relic' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="absolute inset-1 rounded-md border border-amber-300/80 ring-1 ring-inset ring-black/15" />
              <div
                className={`${
                  compact ? 'w-8 h-8' : 'w-11 h-11'
                } rounded-full bg-white/88 border shadow-sm flex items-center justify-center`}
                style={{ borderColor: meta.accentHex }}
              >
                <KeyRound className={compact ? 'w-4 h-4' : 'w-5 h-5'} style={{ color: meta.accentHex }} />
              </div>
            </div>
          )}

          {isEpic && (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_48%,rgba(245,158,11,0.34)_100%)] ring-1 ring-inset ring-amber-300/75 pointer-events-none" />
              {!exerted && (
                <span className="absolute bottom-1 left-1.5 text-[9px] font-mono-nums font-bold tracking-wider uppercase text-amber-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] pointer-events-none">
                  Epic
                </span>
              )}
            </>
          )}

          {/* Tiny crisp House Signet crest stamped on the card frame */}
          <div
            className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 border shadow-xs flex items-center justify-center ${
              isEpic ? 'ring-1 ring-amber-300' : ''
            }`}
            style={{ borderColor: isEpic ? '#D97706' : meta.accentHex }}
            title={meta.name}
          >
            <HouseSymbol house={card.house} className="w-3.5 h-3.5" color={meta.accentHex} />
          </div>
          {/* Exerted / Sealed Shut banner */}
          {(sealedShut || exerted) && (
            <div
              className={`absolute inset-x-0 bottom-0 text-[10px] font-mono-nums text-center py-0.5 ${
                sealedShut ? 'bg-rose-950/90 text-rose-200' : 'bg-stone-900/80 text-amber-200'
              }`}
            >
              {sealedShut && exerted ? 'EXERTED · SEALED' : sealedShut ? 'SEALED SHUT' : 'EXERTED'}
            </div>
          )}
        </div>

        {/* Card Body */}
        <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5 bg-white min-h-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] text-stone-500 h-4">
              <span className="font-semibold truncate flex items-center gap-1 min-w-0" style={{ color: meta.accentHex }}>
                <HouseSymbol house={card.house} className="w-3 h-3 shrink-0" color={meta.accentHex} />
                <span className="truncate">{meta.name}</span>
              </span>
              <span className="truncate shrink-0">{card.rarity}</span>
            </div>
            {!compact ? (
              <p className="h-[46px] text-[11px] leading-[15px] text-stone-700 mt-1.5 line-clamp-3 overflow-hidden">
                {card.abilityText}
              </p>
            ) : (
              <p className="h-4 text-[10px] font-medium text-stone-600 truncate mt-0.5">
                {card.keywords.length > 0 ? card.keywords.join(' · ') : card.archetype === 'canto' ? 'Resonance Writ' : card.archetype === 'relic' ? 'Vault Relic' : 'Expedition Imprint'}
              </p>
            )}
          </div>

          {/* Bottom Stats Bar */}
          <div className="flex items-center justify-between pt-1 border-t border-stone-100 text-xs font-mono-nums font-bold min-h-[22px] shrink-0">
            {card.archetype === 'glimmer' ? (
              <div className="flex items-center gap-2">
                <span className={`flex items-center gap-0.5 ${isPowerBuffed ? 'text-amber-600' : 'text-rose-700'}`} title="Strength">
                  <Swords className="w-3.5 h-3.5" />
                  {currentStrength}
                </span>
                <span
                  className={`flex items-center gap-0.5 ${damage > 0 ? 'text-amber-600' : 'text-sky-700'}`}
                  title="Willpower"
                >
                  <Shield className="w-3.5 h-3.5" />
                  {currentWillpower}
                </span>
              </div>
            ) : (
              <span className="text-[10px] uppercase text-stone-600 font-semibold">
                {card.archetype === 'canto' ? 'writ' : card.archetype}
              </span>
            )}

            {card.loreValue > 0 && (
              <span className="flex items-center gap-0.5 text-amber-700" title="Clues per Quest">
                <Sparkles className="w-3.5 h-3.5" />
                {card.loreValue}
              </span>
            )}
          </div>
        </div>
      </button>

      {onInspect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspect();
          }}
          aria-label={`Inspect ${card.name}`}
          title={`Inspect ${card.name}`}
          className={`absolute ${
            compact ? 'top-9 left-1.5' : 'top-10 left-1.5'
          } z-10 w-6 h-6 rounded-full bg-white/90 hover:bg-white text-stone-700 hover:text-[#D1357A] border border-stone-200 shadow-xs flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer`}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
