/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { MessageSquare, LogOut, UserCheck, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionProvider, useGameSession } from './context/GameSessionContext';
import { VaultAtlas } from './components/VaultAtlas';
import { CardArena } from './components/CardArena';
import { CoopPuzzles } from './components/CoopPuzzles';
import { TradeBazaar } from './components/TradeBazaar';
import { GuildsHub } from './components/GuildsHub';
import { SocialDrawer } from './components/SocialDrawer';
import { InstructionsGuide } from './components/InstructionsGuide';
import { HouseSymbol } from './components/HouseSymbol';
import { HOUSE_META } from './data/inkboundCatalog';
import type { HouseId } from './types/game';

type NavSection = 'atlas' | 'arena' | 'puzzles' | 'trade' | 'guilds' | 'guide';

const InkboundShell: React.FC = () => {
  const {
    user,
    profile,
    signInWithGoogle,
    signOutUser,
    updateHouseAndName,
    toastMessage,
    clearToast,
    setActiveLocation,
    presence,
  } = useGameSession();

  const [section, setSection] = useState<NavSection>('atlas');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editHouse, setEditHouse] = useState<HouseId>('solis');

  useEffect(() => {
    const labels: Record<NavSection, string> = {
      atlas: 'Vault Atlas',
      arena: 'Card Arena',
      puzzles: 'Co-op Seal Chambers',
      trade: 'Trade Bazaar',
      guilds: 'Dunbar Guilds',
      guide: 'How to Play',
    };
    setActiveLocation(labels[section]);
  }, [section, setActiveLocation]);

  const openProfileModal = () => {
    if (profile) {
      setEditName(profile.displayName);
      setEditHouse(profile.house);
      setProfileModalOpen(true);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateHouseAndName(editName, editHouse);
    setProfileModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#5DBE5B] via-[#4BA453] to-[#3C8E4B] text-[#1E2430] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-emerald-900/15 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setSection('atlas')}
            className="font-display text-xl font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Five Signets
          </button>

          {/* Zone 2: Concise Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-700">
            <button
              type="button"
              onClick={() => setSection('atlas')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'atlas' ? 'text-stone-950 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Vault Atlas
            </button>
            <button
              type="button"
              onClick={() => setSection('arena')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'arena' ? 'text-stone-900 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Card Arena
            </button>
            <button
              type="button"
              onClick={() => setSection('puzzles')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'puzzles' ? 'text-stone-900 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Seal Chambers
            </button>
            <button
              type="button"
              onClick={() => setSection('trade')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'trade' ? 'text-stone-900 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Trade
            </button>
            <button
              type="button"
              onClick={() => setSection('guilds')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'guilds' ? 'text-stone-900 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Guilds
            </button>
            <button
              type="button"
              onClick={() => setSection('guide')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === 'guide' ? 'text-stone-900 font-semibold underline underline-offset-8 decoration-[#D1357A] decoration-2' : 'hover:text-stone-950'
              }`}
            >
              Instructions
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {user && profile ? (
              <button
                type="button"
                onClick={openProfileModal}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#D1357A] hover:bg-[#B82867] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-pink-100" />
                {profile.displayName}
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#D1357A] hover:bg-[#B82867] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden flex items-center gap-2 overflow-x-auto px-4 pb-2.5 text-xs font-medium text-stone-600">
          {(
            [
              ['atlas', 'Vault Atlas'],
              ['arena', 'Card Arena'],
              ['puzzles', 'Seal Chambers'],
              ['trade', 'Trade'],
              ['guilds', 'Guilds'],
              ['guide', 'Instructions'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`px-3 py-1 rounded-md whitespace-nowrap shrink-0 ${
                section === key ? 'bg-[#D1357A] text-white' : 'bg-emerald-50 text-emerald-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 pb-24">
        {section === 'atlas' && (
          <VaultAtlas
            onNavigatePlay={() => setSection('arena')}
            onNavigatePuzzles={() => setSection('puzzles')}
          />
        )}
        {section === 'arena' && <CardArena />}
        {section === 'puzzles' && <CoopPuzzles />}
        {section === 'trade' && <TradeBazaar />}
        {section === 'guilds' && <GuildsHub />}
        {section === 'guide' && <InstructionsGuide onNavigate={(target) => setSection(target)} />}
      </main>

      {/* Footer */}
      <footer className="border-t border-emerald-900/15 bg-white/90 backdrop-blur-xs py-5 px-6 text-xs text-emerald-950/80">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>Signet &amp; Seal: 25 Vaults · Family-Friendly Signet Card Game &amp; Treasure Hunt</span>
          <span>Dunbar Guild Architecture (5 / 15 / 50 / 150)</span>
        </div>
      </footer>

      {/* Floating Social Comms Dock */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="fixed bottom-5 right-5 z-30 px-4 py-2.5 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-xl shadow-lg flex items-center gap-2 transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <MessageSquare className="w-4 h-4 text-pink-100" />
        <span>Friends &amp; Chat ({presence.length})</span>
      </button>

      <SocialDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Explorer Profile Modal */}
      {profileModalOpen && profile && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Explorer Ledger</h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Explorer Name</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Allegiance House</label>
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-lg border ${HOUSE_META[editHouse].softBg} ${HOUSE_META[editHouse].borderClass}`}>
                    <HouseSymbol
                      house={editHouse}
                      className="w-5 h-5"
                      color={HOUSE_META[editHouse].accentHex}
                    />
                  </div>
                  <select
                    value={editHouse}
                    onChange={(e) => setEditHouse(e.target.value as HouseId)}
                    className="flex-1 px-3 py-2 text-sm border border-stone-300 rounded-lg bg-white"
                  >
                    {(Object.keys(HOUSE_META) as HouseId[]).map((h) => (
                      <option key={h} value={h}>
                        {HOUSE_META[h].name} — {HOUSE_META[h].title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalOpen(false);
                    signOutUser();
                  }}
                  className="px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-lg flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#D1357A] hover:bg-[#B82867] text-white text-xs font-semibold rounded-lg"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 left-5 z-50 max-w-sm bg-stone-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-3">
          <span>{toastMessage}</span>
          <button type="button" onClick={clearToast} className="text-stone-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <GameSessionProvider>
        <InkboundShell />
      </GameSessionProvider>
    </ErrorBoundary>
  );
}
