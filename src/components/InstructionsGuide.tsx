import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Swords,
  Puzzle,
  ArrowLeftRight,
  Users,
  Sparkles,
  Droplets,
  KeyRound,
  Shield,
  Music,
  ChevronRight,
} from 'lucide-react';
import { HOUSE_META, DUNBAR_TIERS } from '../data/inkboundCatalog';
import type { HouseId } from '../types/game';
import { HouseSymbol } from './HouseSymbol';

interface InstructionsGuideProps {
  onNavigate: (section: 'atlas' | 'arena' | 'puzzles' | 'trade' | 'guilds') => void;
}

type GuideTopic = 'overview' | 'atlas' | 'arena' | 'puzzles' | 'trade' | 'guilds';

export const InstructionsGuide: React.FC<InstructionsGuideProps> = ({ onNavigate }) => {
  const [topic, setTopic] = useState<GuideTopic>('overview');

  const topics: Array<{ id: GuideTopic; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'How It All Fits Together', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'atlas', label: '01. Vault Atlas & 25 Clues', icon: <Compass className="w-4 h-4" /> },
    { id: 'arena', label: '02. Card Arena & Signet Rules', icon: <Swords className="w-4 h-4" /> },
    { id: 'puzzles', label: '03. Co-op Seal Chambers', icon: <Puzzle className="w-4 h-4" /> },
    { id: 'trade', label: '04. Trade Bazaar', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'guilds', label: '05. Dunbar Guilds & Chat', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <section className="space-y-6">
      {/* Header Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-gradient-to-br from-white via-amber-50/40 to-pink-50/50 border border-emerald-900/15 rounded-2xl overflow-hidden shadow-md shadow-emerald-950/10">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-emerald-800">
              Explorer Field Manual · Complete Rules &amp; Component Guide
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900">
              How to Play Signet &amp; Seal: 25 Vaults
            </h1>
            <p className="text-sm text-stone-700 leading-relaxed">
              Learn how the 25-Vault treasure hunt, Signet card duels, real-time co-op puzzles, relic trading, and
              Dunbar-capped guilds connect into one shared adventure. This playable framework demonstrates how online,
              multiplayer digital play can combine with real-world collectibles and puzzle hunts, providing numerous
              access points for integrating brand promotions while maximizing referral, engagement, and retention.
            </p>
            <p className="text-xs text-stone-600">
              For questions and development, contact me at{' '}
              <a
                href="https://github.com/VincentKovar"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#B82867] hover:text-[#9D1D58] underline underline-offset-2"
              >
                https://github.com/VincentKovar
              </a>
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-emerald-900/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {topics.map((item) => {
                const active = topic === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTopic(item.id)}
                    className={`px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#D1357A] text-white border-[#D1357A] shadow-xs'
                        : 'bg-white/85 text-stone-700 border-emerald-900/10 hover:bg-pink-50 hover:text-[#9D1D58] hover:border-pink-200'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate('arena')}
                className="px-4 py-2.5 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                Jump Into Card Arena
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] bg-stone-100">
          <img
            src="/assets/aistudio/Gemini_Generated_Image_5bae3f0a.jpeg"
            alt="House Verdant oak signet ring resting on sunlit ruins"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Broadened Full-Width Rules Box */}
      <div className="bg-white/95 border border-emerald-900/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-md shadow-emerald-950/10">
          {topic === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-stone-900">The Core Adventure Loop</h2>
                <p className="text-sm text-stone-600 mt-1 leading-relaxed">
                  You can jump straight into Solo Card Duels or Co-op Puzzles right away. Signing in with Google saves
                  your 25-Clue ledger, card Codex, relics, friendships, trades, and guild membership to the cloud.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-amber-50/75 border border-amber-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono-nums font-bold text-amber-800">Step 1 · Explore &amp; Collect</div>
                  <h3 className="text-base font-bold text-stone-900">Crack the 25 Clue Vaults</h3>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Every Clue Vault awards Wax and bonus cards. Break the seals on hidden clues through starter
                    logs, seal chambers, card victories, and secret cipher keys.
                  </p>
                </div>

                <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono-nums font-bold text-sky-800">Step 2 · Duel &amp; Solve</div>
                  <h3 className="text-base font-bold text-stone-900">Race to 20 Clues &amp; Solve Co-op</h3>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Bring a custom 20-card deck forged from the five Signet Houses—Solis, Lantern, Verdant, Anvil, and
                    Cairn—into the Card Arena, or team up in real-time WebSocket Seal Chambers to crack sealed vaults
                    together.
                  </p>
                </div>

                <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono-nums font-bold text-emerald-800">Step 3 · Craft &amp; Trade</div>
                  <h3 className="text-base font-bold text-stone-900">Expand Your Codex</h3>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Spend 50 Wax on 3-card Booster Packs in the Vault Atlas, then swap spare Imprints and Relics
                    with other explorers in the Trade Bazaar.
                  </p>
                </div>

                <div className="bg-violet-50/75 border border-violet-200 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-mono-nums font-bold text-violet-800">Step 4 · Team Up</div>
                  <h3 className="text-base font-bold text-stone-900">Join a Dunbar Guild</h3>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Build lasting friendships using Dunbar’s 5 / 15 / 50 / 150 social circles, chat live in the bottom
                    social dock, and coordinate expeditions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {topic === 'atlas' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">Vault Atlas, Houses &amp; 25 Clues</h2>
                  <p className="text-xs text-stone-500">Collectible treasure hunt · Five Signet Houses · Booster Packs</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('atlas')}
                  className="px-3.5 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Vault Atlas
                </button>
              </div>

              <div className="space-y-3 text-sm text-stone-700 leading-relaxed">
                <p>
                  <strong>1. Unlocking Clues #01–#25:</strong> Click any numbered vault tile (`#01` to `#25`) to read
                  its expedition log and unlock rule. Clue #01 unlocks automatically; Clues #02–#04 unlock by cracking
                  the Co-op Seal Chambers; Clue #05 unlocks by winning a Signet Card Arena duel; and Clues #06–#25 unlock
                  by entering their Cipher Key in the Vault Inspector.
                </p>
                <p>
                  <strong>2. Booster Packs &amp; Relics:</strong> Every unlocked clue grants Wax. Melt{' '}
                  <strong>50 Wax</strong> in the Vault Atlas to open a 3-Card Booster Pack and grow your deck.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="text-xs font-bold text-stone-900">The Five Signet Houses</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(HOUSE_META) as HouseId[]).map((h) => {
                    const meta = HOUSE_META[h];
                    return (
                      <div key={h} className={`border rounded-xl p-3.5 ${meta.softBg} ${meta.borderClass}`}>
                        <div className="text-sm font-bold flex items-center gap-1.5" style={{ color: meta.accentHex }}>
                          <HouseSymbol house={h} className="w-4 h-4 shrink-0" color={meta.accentHex} />
                          <span>{meta.name} · {meta.title}</span>
                        </div>
                        <p className="text-xs text-stone-700 mt-1">{meta.playstyle}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {topic === 'arena' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">Card Arena &amp; Signet Rules</h2>
                  <p className="text-xs text-stone-500">First player to 20 Clues wins · Solo Bot or Live Multiplayer</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('arena')}
                  className="px-3.5 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Card Arena
                </button>
              </div>

              <div className="space-y-3 text-sm text-stone-700 leading-relaxed">
                <p>
                  <strong>Turn Structure:</strong> At the start of your turn, all your exerted Imprints ready upright,
                  your Signet Wax refills to maximum, and you draw 1 card. Click <strong>End Turn</strong> when finished.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-sky-50/75 border border-sky-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-bold text-sky-800 flex items-center gap-1.5">
                    <Droplets className="w-4 h-4" />
                    Signet Wax Resource (1 per Turn)
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Cards with a <strong>golden ring</strong> around their cost are Meltable. Click{' '}
                    <strong>Melt a Card</strong> and pick one from your hand to permanently increase your Max Wax by +1.
                  </p>
                </div>

                <div className="bg-amber-50/75 border border-amber-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Questing vs. Challenging
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    Imprints set for 1 turn after being played. Once ready, click an Imprint on your board to{' '}
                    <strong>Quest</strong> for Clue pips toward 20, or <strong>Challenge</strong> an opponent’s exerted
                    Imprint.
                  </p>
                </div>

                <div className="bg-violet-50/75 border border-violet-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-bold text-violet-800 flex items-center gap-1.5">
                    <Music className="w-4 h-4" />
                    Cipher-Shift &amp; Resonance Writs
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    <strong>Cipher-Shift</strong> Imprints play onto an existing same-House Imprint at reduced cost and
                    are ready immediately. <strong>Writs</strong> can be invoked for 0 Wax by exerting a ready Imprint of
                    equal or higher cost.
                  </p>
                </div>

                <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    Clue-Lock, Sentinel, Ward &amp; Evasive
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    <strong>Clue-Lock</strong> adds Clue-Lock charges—3 charges trigger <strong>+2 Bonus Clues &amp; Draw 1</strong>.
                    Sentinels block challenges first; Ward blocks enemy Writs; Evasive requires Evasive challengers.
                  </p>
                </div>
              </div>

              <div className="bg-pink-50/60 border border-pink-200 rounded-xl p-4 text-xs text-stone-700 leading-relaxed">
                <strong>Multiplayer &amp; Deck Builder:</strong> Switch to the <strong>Multiplayer Tables</strong> sub-tab
                to host or join a live WebSocket match, or open <strong>Deck Builder</strong> to tailor your 20–24 card
                deck (up to 3 copies of any owned card).
              </div>
            </div>
          )}

          {topic === 'puzzles' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">Co-op Seal Chambers</h2>
                  <p className="text-xs text-stone-500">Live WebSocket synchronization across all players in a room</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('puzzles')}
                  className="px-3.5 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Seal Chambers
                </button>
              </div>

              <div className="space-y-3 text-sm text-stone-700 leading-relaxed">
                <p>
                  Every rotation or letter placed in a Seal Chamber broadcasts instantly to all connected Explorers
                  currently inside that chamber. Cracking a chamber unlocks its Vault Clue and awards Wax &amp;
                  a House Champion card!
                </p>
                <div className="space-y-2.5">
                  <div className="border border-stone-200 rounded-xl p-3.5">
                    <div className="text-sm font-bold text-stone-900">01. The Astrolabe Cipher Dial (Clue #02)</div>
                    <p className="text-xs text-stone-600 mt-1">
                      Use the clockwise and counter-clockwise controls to align all 4 brass rings to the target
                      constellation indices shown beside each ring.
                    </p>
                  </div>
                  <div className="border border-stone-200 rounded-xl p-3.5">
                    <div className="text-sm font-bold text-stone-900">02. The Alchemical Wax Conduit (Clue #03)</div>
                    <p className="text-xs text-stone-600 mt-1">
                      Click any pipe tile on the 4×4 board to rotate it 90°. Connected tiles glow emerald when liquid wax
                      flows from the Top-Left Source. Reach the Bottom-Right exit to crack the seal!
                    </p>
                  </div>
                  <div className="border border-stone-200 rounded-xl p-3.5">
                    <div className="text-sm font-bold text-stone-900">03. The 25th Chronicle Cryptogram (Clue #04)</div>
                    <p className="text-xs text-stone-600 mt-1">
                      Read the five glyph clues together with teammates and type the matching 5-letter House passphrase
                      into the carved slots.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {topic === 'trade' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">Virtual Item &amp; Card Trade Bazaar</h2>
                  <p className="text-xs text-stone-500">Escrow-protected public listings &amp; direct player swaps</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('trade')}
                  className="px-3.5 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Trade Bazaar
                </button>
              </div>

              <div className="space-y-3 text-sm text-stone-700 leading-relaxed">
                <p>
                  <strong>Open Bazaar Listings:</strong> Select a spare Imprint, Writ, or Relic from your Codex to
                  offer, pick the item you want in return, and post it. Your offered item is held safely in escrow while
                  listed.
                </p>
                <p>
                  <strong>Fulfilling &amp; Claiming Escrow:</strong> When another Explorer clicks{' '}
                  <strong>Accept &amp; Swap Now</strong> on your listing, they immediately receive your offered item, and
                  a green <strong>Claim Item</strong> banner appears at the top of your Bazaar tab so you can collect
                  your new card or relic.
                </p>
                <p>
                  <strong>Direct Explorer Trades:</strong> Switch to the <strong>Direct Offers</strong> sub-tab to send
                  a targeted 1-for-1 card proposal with a personal note to any specific Explorer.
                </p>
              </div>
            </div>
          )}

          {topic === 'guilds' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">Dunbar Guilds, Friends &amp; Live Chat</h2>
                  <p className="text-xs text-stone-500">Human-scale social circles capped at 150 members</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('guilds')}
                  className="px-3.5 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Guilds
                </button>
              </div>

              <p className="text-sm text-stone-700 leading-relaxed">
                Instead of anonymous mega-clans, every Five Signets Guild is modeled on Robin Dunbar’s cognitive social
                layers—capping total membership at <strong>150 explorers</strong> so every teammate stays meaningful.
                Guild Leaders can promote and organize members across the four rings:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DUNBAR_TIERS.map((tier) => (
                  <div key={tier.key} className="border border-stone-200 rounded-xl p-3.5 space-y-1">
                    <div className="text-xs font-mono-nums font-bold" style={{ color: tier.colorHex }}>
                      Ring Cap: {tier.ringNumber} · {tier.title}
                    </div>
                    <div className="text-xs font-semibold text-stone-900">{tier.subtitle}</div>
                    <p className="text-xs text-stone-600">{tier.perk}</p>
                  </div>
                ))}
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-xs text-stone-700 leading-relaxed flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Friends &amp; Live Chat:</strong> Add fellow Explorers from the Directory at the bottom of the
                  Guilds tab, then open the <strong>Friends &amp; Chat</strong> button in the bottom-right corner at any
                  time to accept friend requests or chat live in Global Plaza, Trade Bazaar, or your private Guild Hall.
                </span>
              </div>
            </div>
          )}
      </div>
    </section>
  );
};
