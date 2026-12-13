export type HouseId = 'solis' | 'lumen' | 'verdant' | 'crimson' | 'umbra';

export type CardArchetype = 'glimmer' | 'canto' | 'relic';

export type CardRarity = 'Common' | 'Uncommon' | 'Rare' | 'Vault Epic';

export type KeywordAbility =
  | 'Rush'
  | 'Ward'
  | 'Evasive'
  | 'Sentinel'
  | 'Cipher-Shift'
  | 'Resonance'
  | 'Clue-Lock';

export type DunbarTier = 'none' | 'inner' | 'sympathy' | 'affinity' | 'clan';
export type DunbarRing = 'inner' | 'sympathy' | 'affinity' | 'clan';

export interface HouseMeta {
  id: HouseId;
  name: string;
  title: string;
  motto: string;
  accentHex: string;
  softBg: string;
  badgeText: string;
  borderClass: string;
  pillBg: string;
  loreSummary: string;
  playstyle: string;
}

export interface CardDefinition {
  id: string;
  name: string;
  subtitle: string;
  house: HouseId;
  archetype: CardArchetype;
  cost: number;
  inkable: boolean;
  strength: number;
  willpower: number;
  loreValue: number;
  keywords: KeywordAbility[];
  abilityText: string;
  loreSnippet: string;
  clueTag: string;
  rarity: CardRarity;
  artImage?: string;
  shiftCost?: number;
  cantoEffect?: 'draw_2' | 'lore_surge_2' | 'heal_3_draw_1' | 'damage_3' | 'exert_enemy';
}

export interface PhysicalPuzzleCardMeta {
  serial: string;
  cardTitle: string;
  visualBadge: string;
  puzzlePrompt: string;
  cipherClue: string;
}

export interface ClueVault {
  number: number;
  title: string;
  continent: string;
  house: HouseId;
  cipherPrompt: string;
  cipherHash: string;
  cipherCode?: string;
  loreEntry: string;
  rewardShards: number;
  rewardCardId?: string;
  unlockMethod: 'code' | 'puzzle' | 'duel' | 'starter' | 'physical-card';
  physicalCard?: PhysicalPuzzleCardMeta;
}

export interface RelicItem {
  id: string;
  name: string;
  house: HouseId;
  rarity: CardRarity;
  description: string;
  loreOrigin: string;
}

export interface ExplorerProfile {
  uid: string;
  displayName: string;
  house: HouseId;
  xp: number;
  cluesFoundCount: number;
  guildId: string;
  dunbarTier: DunbarTier;
  searchable: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ExplorerPrivateAccount {
  uid: string;
  email: string;
  inkShards: number;
  cardCounts: Record<string, number>;
  relicCounts: Record<string, number>;
  cluesFound: string[];
  solvedPuzzles: string[];
  activeDeck: string[];
  updatedAt: unknown;
}

export interface Guild {
  id: string;
  name: string;
  house: HouseId;
  motto: string;
  leaderId: string;
  memberCount: number;
  maxMembers: number;
  innerCount: number;
  sympathyCount: number;
  affinityCount: number;
  clanCount: number;
  cluesSolved: number;
  isPublic: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface GuildMember {
  uid: string;
  displayName: string;
  house: HouseId;
  role: 'leader' | 'officer' | 'member';
  dunbarRing: DunbarRing;
  joinedAt: unknown;
  updatedAt: unknown;
}

export interface Friendship {
  id: string;
  requesterId: string;
  requesterName: string;
  recipientId: string;
  recipientName: string;
  participants: string[];
  status: 'pending' | 'accepted' | 'declined';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface TradeListing {
  id: string;
  sellerId: string;
  sellerName: string;
  offerItemType: 'card' | 'relic';
  offerItemId: string;
  offerQty: number;
  wantItemType: 'card' | 'relic';
  wantItemId: string;
  wantQty: number;
  status: 'open' | 'completed' | 'claimed' | 'cancelled';
  buyerId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DirectTrade {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  participants: string[];
  offerCardId: string;
  requestCardId: string;
  note: string;
  status: 'pending' | 'accepted' | 'settled' | 'declined' | 'cancelled' | 'reclaimed';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ChatMessage {
  id: string;
  channel: string;
  guildId: string;
  senderId: string;
  senderName: string;
  senderHouse: HouseId;
  text: string;
  createdAt: unknown;
  localTimestamp?: number;
}

export interface OnlinePresence {
  uid: string;
  displayName: string;
  house: HouseId;
  guildId: string;
  location: string;
}

export interface CoopPuzzleRoom {
  roomId: string;
  scope?: string;
  puzzleKey: 'cipher-dial' | 'alchemy-grid' | 'chronicle-cryptogram';
  rings: number[];
  gridAngles: number[];
  cryptogramSlots: Record<string, string>;
  solved: boolean;
  lastActor: string;
  participants: Array<{ uid: string; displayName: string; house: HouseId }>;
}

export interface BoardGlimmer {
  instanceId: string;
  cardId: string;
  exerted: boolean;
  dry: boolean;
  damage: number;
  strengthBonus: number;
  warded: boolean;
}

export interface DuelPlayerState {
  uid: string;
  name: string;
  house: HouseId;
  lore: number;
  clueShards: number;
  inkMax: number;
  inkAvailable: number;
  inkedThisTurn: boolean;
  deck: string[];
  hand: string[];
  board: BoardGlimmer[];
  relicsInPlay: string[];
  discard: string[];
}

export interface DuelMatchState {
  matchId: string;
  mode: 'bot' | 'multiplayer';
  turnNumber: number;
  activeSeat: 'p1' | 'p2';
  winnerSeat: 'p1' | 'p2' | null;
  p1: DuelPlayerState;
  p2: DuelPlayerState;
  logs: Array<{ id: string; text: string; house?: HouseId }>;
}

export interface ArenaSeriesState {
  wins: number;
  losses: number;
}
