import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, isFirebaseConfigured, OperationType } from '../lib/firebase';
import {
  CARD_CATALOG,
  CLUE_VAULTS_25,
  DEFAULT_STARTER_DECK,
  STARTER_CARD_COUNTS,
  getNextSealedEvenVault,
} from '../data/inkboundCatalog';
import type {
  ArenaSeriesState,
  ChatMessage,
  CoopPuzzleRoom,
  DirectTrade,
  DunbarRing,
  ExplorerPrivateAccount,
  ExplorerProfile,
  Friendship,
  Guild,
  GuildMember,
  HouseId,
  OnlinePresence,
  TradeListing,
} from '../types/game';
import { soundFx } from '../lib/soundFx';

interface DuelRoomSummary {
  roomId: string;
  hostUid: string;
  hostName: string;
  hostHouse: string;
  guestUid: string | null;
  guestName: string | null;
  status: 'waiting' | 'active' | 'finished';
  updatedAt: number;
}

interface GameSessionContextValue {
  authReady: boolean;
  user: User | null;
  profile: ExplorerProfile | null;
  privateAccount: ExplorerPrivateAccount | null;
  explorers: ExplorerProfile[];
  guilds: Guild[];
  currentGuild: Guild | null;
  guildMembers: GuildMember[];
  friendships: Friendship[];
  listings: TradeListing[];
  completedListingsToClaim: TradeListing[];
  directTrades: DirectTrade[];
  chatMessages: ChatMessage[];
  presence: OnlinePresence[];
  wsConnected: boolean;
  puzzleRooms: Record<string, CoopPuzzleRoom>;
  activePuzzleScope: string;
  duelRooms: DuelRoomSummary[];
  activeDuelPayload: { roomId: string; room: unknown } | null;
  unlockedClues: string[];
  arenaSeries: ArenaSeriesState;
  nextEvenVault: number | null;
  toastMessage: string | null;
  clearToast: () => void;
  notify: (msg: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateHouseAndName: (displayName: string, house: HouseId) => Promise<void>;
  unlockClue: (clueNumber: number) => Promise<boolean>;
  recordArenaMatchResult: (
    won: boolean
  ) => Promise<{ seriesEnded: boolean; seriesWon: boolean; unlockedVault: number | null }>;
  resetArenaSeries: () => void;
  openCardPack: () => Promise<string[]>;
  toggleDeckCard: (cardId: string, mode?: 'toggle' | 'add' | 'remove') => Promise<void>;
  resetStarterDeck: () => Promise<void>;
  createGuild: (name: string, house: HouseId, motto: string) => Promise<void>;
  joinGuild: (guild: Guild) => Promise<void>;
  leaveGuild: () => Promise<void>;
  assignMemberRing: (memberUid: string, newRing: DunbarRing) => Promise<void>;
  sendFriendRequest: (target: ExplorerProfile) => Promise<void>;
  respondFriendRequest: (friendship: Friendship, accept: boolean) => Promise<void>;
  createListing: (
    offerType: 'card' | 'relic',
    offerId: string,
    wantType: 'card' | 'relic',
    wantId: string
  ) => Promise<void>;
  fulfillListing: (listing: TradeListing) => Promise<void>;
  claimListingEscrow: (listing: TradeListing) => Promise<void>;
  cancelListing: (listing: TradeListing) => Promise<void>;
  proposeDirectTrade: (toUser: ExplorerProfile, offerCardId: string, requestCardId: string, note: string) => Promise<void>;
  respondDirectTrade: (trade: DirectTrade, accept: boolean) => Promise<void>;
  settleDirectTrade: (trade: DirectTrade) => Promise<void>;
  cancelDirectTrade: (trade: DirectTrade) => Promise<void>;
  reclaimDirectTrade: (trade: DirectTrade) => Promise<void>;
  sendChatMessage: (channel: 'global' | 'trade' | 'guild', text: string) => Promise<void>;
  sendWsMessage: (payload: Record<string, unknown>) => void;
  setActiveLocation: (location: string) => void;
}

const GameSessionContext = createContext<GameSessionContextValue | null>(null);

const INITIAL_LOCAL_PUZZLES: Record<string, CoopPuzzleRoom> = {
  'cipher-dial': {
    roomId: 'cipher-dial',
    scope: 'public',
    puzzleKey: 'cipher-dial',
    rings: [2, 5, 1, 6],
    gridAngles: [90, 180, 90, 0, 0, 90, 180, 90, 90, 0, 270, 90, 180, 90, 0, 90],
    cryptogramSlots: {},
    solved: false,
    lastActor: '',
    participants: [],
  },
  'alchemy-grid': {
    roomId: 'alchemy-grid',
    scope: 'public',
    puzzleKey: 'alchemy-grid',
    rings: [0, 0, 0, 0],
    gridAngles: [90, 180, 90, 0, 0, 90, 180, 90, 90, 0, 270, 90, 180, 90, 0, 90],
    cryptogramSlots: {},
    solved: false,
    lastActor: '',
    participants: [],
  },
  'chronicle-cryptogram': {
    roomId: 'chronicle-cryptogram',
    scope: 'public',
    puzzleKey: 'chronicle-cryptogram',
    rings: [0, 0, 0, 0],
    gridAngles: [90, 180, 90, 0, 0, 90, 180, 90, 90, 0, 270, 90, 180, 90, 0, 90],
    cryptogramSlots: { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' },
    solved: false,
    lastActor: '',
    participants: [],
  },
};

function getMessageTime(msg: ChatMessage): number {
  if (typeof msg.localTimestamp === 'number') return msg.localTimestamp;
  if (typeof msg.createdAt === 'number') return msg.createdAt;
  if (msg.createdAt && typeof msg.createdAt === 'object' && 'toMillis' in msg.createdAt) {
    const fn = (msg.createdAt as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(msg.createdAt);
  }
  return Date.now();
}

function mergeChatMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[],
  dropPredicate?: (m: ChatMessage) => boolean
): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  for (const m of existing) {
    if (dropPredicate && dropPredicate(m)) continue;
    map.set(m.id, m);
  }
  for (const m of incoming) {
    map.set(m.id, m);
  }
  return Array.from(map.values())
    .sort((a, b) => getMessageTime(a) - getMessageTime(b))
    .slice(-80);
}

export const GameSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ExplorerProfile | null>(null);
  const [privateAccount, setPrivateAccount] = useState<ExplorerPrivateAccount | null>(null);
  const [explorers, setExplorers] = useState<ExplorerProfile[]>([]);
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [listings, setListings] = useState<TradeListing[]>([]);
  const [completedListingsToClaim, setCompletedListingsToClaim] = useState<TradeListing[]>([]);
  const [directTrades, setDirectTrades] = useState<DirectTrade[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [presence, setPresence] = useState<OnlinePresence[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [puzzleRooms, setPuzzleRooms] = useState<Record<string, CoopPuzzleRoom>>(INITIAL_LOCAL_PUZZLES);
  const [activePuzzleScope, setActivePuzzleScope] = useState<string>('public');
  const [duelRooms, setDuelRooms] = useState<DuelRoomSummary[]>([]);
  const [activeDuelPayload, setActiveDuelPayload] = useState<{ roomId: string; room: unknown } | null>(null);
  const [previewCluesFound, setPreviewCluesFound] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('signet_preview_clues');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(String);
      }
    } catch {
      // ignore storage errors
    }
    return ['1'];
  });
  const [arenaSeries, setArenaSeries] = useState<ArenaSeriesState>({ wins: 0, losses: 0 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const locationRef = useRef<string>('Vault Atlas');
  const activeGuildIdRef = useRef<string>('');
  const activePuzzleScopeRef = useRef<string>('public');
  const arenaSeriesRef = useRef<ArenaSeriesState>(arenaSeries);
  const unlockedCluesRef = useRef<string[]>(['1']);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

  const unlockedClues = privateAccount?.cluesFound || previewCluesFound;
  const nextEvenVault = getNextSealedEvenVault(unlockedClues);

  useEffect(() => {
    unlockedCluesRef.current = unlockedClues;
  }, [unlockedClues]);

  useEffect(() => {
    arenaSeriesRef.current = arenaSeries;
  }, [arenaSeries]);

  useEffect(() => {
    const storageKey = `signet_arena_series_${user?.uid || 'guest'}`;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ArenaSeriesState>;
        const safeState: ArenaSeriesState = {
          wins: typeof parsed.wins === 'number' && parsed.wins >= 0 && parsed.wins < 2 ? parsed.wins : 0,
          losses: typeof parsed.losses === 'number' && parsed.losses >= 0 && parsed.losses < 2 ? parsed.losses : 0,
        };
        arenaSeriesRef.current = safeState;
        setArenaSeries(safeState);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const blank: ArenaSeriesState = { wins: 0, losses: 0 };
    arenaSeriesRef.current = blank;
    setArenaSeries(blank);
  }, [user?.uid]);

  const persistArenaSeries = useCallback(
    (next: ArenaSeriesState) => {
      arenaSeriesRef.current = next;
      setArenaSeries(next);
      try {
        window.localStorage.setItem(`signet_arena_series_${user?.uid || 'guest'}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    },
    [user?.uid]
  );

  const resetArenaSeries = useCallback(() => {
    persistArenaSeries({ wins: 0, losses: 0 });
  }, [persistArenaSeries]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const sendWsMessage = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const setActiveLocation = useCallback(
    (loc: string) => {
      locationRef.current = loc;
      if (profile) {
        sendWsMessage({
          type: 'presence:identify',
          uid: profile.uid,
          displayName: profile.displayName,
          house: profile.house,
          guildId: profile.guildId,
          location: loc,
        });
      }
    },
    [profile, sendWsMessage]
  );

  // WebSocket lifecycle with auto-reconnect
  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      if (!active) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as { type: string; [key: string]: unknown };
          if (data.type === 'sync:init') {
            if (Array.isArray(data.presence)) setPresence(data.presence as OnlinePresence[]);
            if (data.puzzles && activePuzzleScopeRef.current === 'public') {
              setPuzzleRooms(data.puzzles as Record<string, CoopPuzzleRoom>);
            }
            if (Array.isArray(data.duelRooms)) setDuelRooms(data.duelRooms as DuelRoomSummary[]);
          } else if (data.type === 'presence:update') {
            setPresence((data.presence as OnlinePresence[]) || []);
          } else if (data.type === 'puzzle:scope_sync' && data.puzzles) {
            const incomingScope = String(data.scope || 'public');
            activePuzzleScopeRef.current = incomingScope;
            setActivePuzzleScope(incomingScope);
            setPuzzleRooms(data.puzzles as Record<string, CoopPuzzleRoom>);
          } else if (data.type === 'puzzle:update' && data.room) {
            const r = data.room as CoopPuzzleRoom;
            const incomingScope = String(data.scope || r.scope || 'public');
            if (incomingScope === activePuzzleScopeRef.current) {
              setPuzzleRooms((prev) => ({ ...prev, [r.roomId]: r }));
            }
          } else if (data.type === 'duel:rooms') {
            setDuelRooms((data.duelRooms as DuelRoomSummary[]) || []);
          } else if (data.type === 'duel:joined' && data.room) {
            const roomObj = data.room as { roomId: string };
            setActiveDuelPayload({ roomId: roomObj.roomId, room: data.room });
          } else if (data.type === 'duel:state' && data.room) {
            setActiveDuelPayload({ roomId: String(data.roomId), room: data.room });
          } else if (data.type === 'trade:ping') {
            notify(String(data.summary || 'New trade update in the Bazaar'));
          } else if (data.type === 'chat:message' && data.message) {
            const incomingMsg = data.message as ChatMessage;
            if (incomingMsg.guildId && incomingMsg.guildId !== activeGuildIdRef.current) return;
            setChatMessages((prev) => mergeChatMessages(prev, [incomingMsg]));
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 2500);
      };
    }

    connect();
    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [notify]);

  // Identify via WebSocket whenever profile loads/changes
  useEffect(() => {
    if (wsConnected && profile) {
      sendWsMessage({
        type: 'presence:identify',
        uid: profile.uid,
        displayName: profile.displayName,
        house: profile.house,
        guildId: profile.guildId,
        location: locationRef.current,
      });
    }
  }, [wsConnected, profile, sendWsMessage]);

  // Firebase Auth listener & automatic profile bootstrap
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setProfile(null);
        setPrivateAccount(null);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const userSnap = await getDoc(userRef);
        const safeName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Explorer').slice(0, 40);

        if (!userSnap.exists()) {
          const newProfile: ExplorerProfile = {
            uid: fbUser.uid,
            displayName: safeName,
            house: 'solis',
            xp: 50,
            cluesFoundCount: 1,
            guildId: '',
            dunbarTier: 'none',
            searchable: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
        }

        const privRef = doc(db, 'users', fbUser.uid, 'private', 'account');
        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          const newPriv: ExplorerPrivateAccount = {
            uid: fbUser.uid,
            email: (fbUser.email || 'explorer@inkbound.local').slice(0, 120),
            inkShards: 120,
            cardCounts: { ...STARTER_CARD_COUNTS },
            relicCounts: { relic_sun_lens: 1, relic_brass_key: 1 },
            cluesFound: ['1'],
            solvedPuzzles: [],
            activeDeck: [...DEFAULT_STARTER_DECK],
            updatedAt: serverTimestamp(),
          };
          await setDoc(privRef, newPriv);
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Live Firestore subscriptions gated on authReady & user
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as ExplorerProfile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPriv = onSnapshot(
      doc(db, 'users', uid, 'private', 'account'),
      (snap) => {
        if (snap.exists()) setPrivateAccount(snap.data() as ExplorerPrivateAccount);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/account`)
    );

    const unsubExplorers = onSnapshot(
      query(collection(db, 'users'), where('searchable', '==', true), limit(30)),
      (snap) => {
        setExplorers(snap.docs.map((d) => d.data() as ExplorerProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubGuilds = onSnapshot(
      query(collection(db, 'guilds'), where('isPublic', '==', true), limit(25)),
      (snap) => {
        setGuilds(snap.docs.map((d) => d.data() as Guild));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'guilds')
    );

    const unsubFriends = onSnapshot(
      query(collection(db, 'friends'), where('participants', 'array-contains', uid), limit(40)),
      (snap) => {
        setFriendships(snap.docs.map((d) => d.data() as Friendship));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friends')
    );

    const unsubListings = onSnapshot(
      query(collection(db, 'listings'), where('status', '==', 'open'), limit(30)),
      (snap) => {
        setListings(snap.docs.map((d) => d.data() as TradeListing));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'listings')
    );

    const unsubClaimable = onSnapshot(
      query(
        collection(db, 'listings'),
        where('sellerId', '==', uid),
        where('status', '==', 'completed'),
        limit(20)
      ),
      (snap) => {
        setCompletedListingsToClaim(snap.docs.map((d) => d.data() as TradeListing));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'listings')
    );

    const unsubTrades = onSnapshot(
      query(collection(db, 'trades'), where('participants', 'array-contains', uid), limit(30)),
      (snap) => {
        setDirectTrades(snap.docs.map((d) => d.data() as DirectTrade));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'trades')
    );

    const unsubChat = onSnapshot(
      query(collection(db, 'chatMessages'), where('guildId', '==', ''), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as ChatMessage).reverse();
        setChatMessages((prev) => mergeChatMessages(prev, docs, (m) => m.guildId === ''));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chatMessages')
    );

    return () => {
      unsubProfile();
      unsubPriv();
      unsubExplorers();
      unsubGuilds();
      unsubFriends();
      unsubListings();
      unsubClaimable();
      unsubTrades();
      unsubChat();
    };
  }, [authReady, user]);

  // Guild members & guild chat subscription
  const activeGuildId = profile?.guildId || '';
  useEffect(() => {
    activeGuildIdRef.current = activeGuildId;
    if (!activeGuildId) {
      setChatMessages((prev) => prev.filter((m) => m.guildId === ''));
    }
  }, [activeGuildId]);

  useEffect(() => {
    if (!authReady || !user || !activeGuildId) {
      setGuildMembers([]);
      return;
    }

    const unsubMembers = onSnapshot(
      query(collection(db, 'guilds', activeGuildId, 'members'), limit(150)),
      (snap) => {
        setGuildMembers(snap.docs.map((d) => d.data() as GuildMember));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `guilds/${activeGuildId}/members`)
    );

    const unsubGuildChat = onSnapshot(
      query(
        collection(db, 'chatMessages'),
        where('guildId', '==', activeGuildId),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        const docs = snap.docs.map((d) => d.data() as ChatMessage).reverse();
        setChatMessages((prev) => mergeChatMessages(prev, docs, (m) => m.guildId !== '' && m.guildId !== activeGuildId));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chatMessages')
    );

    return () => {
      unsubMembers();
      unsubGuildChat();
    };
  }, [authReady, user, activeGuildId]);

  const currentGuild = guilds.find((g) => g.id === activeGuildId) || null;

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured) {
      notify('Add your Firebase API key in firebase-applet-config.json to enable cloud sign-in.');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Welcome to Five Signets! Your Explorer Ledger is synced.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const signOutUser = async () => {
    await fbSignOut(auth);
    notify('Signed out safely.');
  };

  const updateHouseAndName = async (displayName: string, house: HouseId) => {
    if (!user || !profile) return;
    const cleanName = displayName.trim().slice(0, 40);
    if (!cleanName) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        house,
        updatedAt: serverTimestamp(),
      });
      notify(`Updated profile to ${cleanName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const unlockClue = useCallback(
    async (clueNumber: number): Promise<boolean> => {
      const clue = CLUE_VAULTS_25.find((c) => c.number === clueNumber);
      if (!clue) return false;
      const clueKey = String(clueNumber);

      if (!user || !profile || !privateAccount) {
        if (unlockedCluesRef.current.includes(clueKey)) {
          notify(`Clue #${clueNumber} is already unlocked in preview mode.`);
          return true;
        }
        const nextPreview = Array.from(new Set([...unlockedCluesRef.current, clueKey])).slice(0, 25);
        unlockedCluesRef.current = nextPreview;
        setPreviewCluesFound(nextPreview);
        try {
          window.localStorage.setItem('signet_preview_clues', JSON.stringify(nextPreview));
        } catch {
          // ignore storage errors
        }
        soundFx.playVaultUnlock();
        notify(`Unlocked Clue #${clueNumber} in preview mode! Sign in to save permanently.`);
        return true;
      }

      if (privateAccount.cluesFound.includes(clueKey)) {
        notify(`Clue #${clueNumber} is already in your Vault Ledger.`);
        return true;
      }

    const privRef = doc(db, 'users', user.uid, 'private', 'account');
    const profRef = doc(db, 'users', user.uid);

    try {
      const outcome = await runTransaction(db, async (tx) => {
        const [privSnap, profSnap] = await Promise.all([tx.get(privRef), tx.get(profRef)]);
        if (!privSnap.exists() || !profSnap.exists()) {
          return { ok: false as const, already: false };
        }
        const privData = privSnap.data() as ExplorerPrivateAccount;
        const profData = profSnap.data() as ExplorerProfile;

        if (privData.cluesFound.includes(clueKey)) {
          return { ok: false as const, already: true };
        }

        const nextClues = [...privData.cluesFound, clueKey].slice(0, 25);
        const nextCards = { ...privData.cardCounts };
        if (clue.rewardCardId) {
          nextCards[clue.rewardCardId] = (nextCards[clue.rewardCardId] || 0) + 1;
        }

        tx.update(privRef, {
          cluesFound: nextClues,
          inkShards: privData.inkShards + clue.rewardShards,
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        tx.update(profRef, {
          cluesFoundCount: nextClues.length,
          xp: profData.xp + 75,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!outcome.ok) {
        if (outcome.already) notify(`Clue #${clueNumber} is already in your Vault Ledger.`);
        return outcome.already;
      }

      soundFx.playVaultUnlock();
      notify(`Unlocked Clue #${clueNumber}! +${clue.rewardShards} Wax`);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      return false;
    }
  },
  [user, profile, privateAccount, notify]
  );

  const recordArenaMatchResult = useCallback(
    async (won: boolean): Promise<{ seriesEnded: boolean; seriesWon: boolean; unlockedVault: number | null }> => {
      const current = arenaSeriesRef.current;
      const next: ArenaSeriesState = won
        ? { wins: current.wins + 1, losses: current.losses }
        : { wins: current.wins, losses: current.losses + 1 };

      if (next.wins >= 2) {
        const targetVault = getNextSealedEvenVault(unlockedCluesRef.current);
        if (targetVault !== null) {
          await unlockClue(targetVault);
        }
        persistArenaSeries({ wins: 0, losses: 0 });
        return { seriesEnded: true, seriesWon: true, unlockedVault: targetVault };
      }

      if (next.losses >= 2) {
        persistArenaSeries({ wins: 0, losses: 0 });
        return { seriesEnded: true, seriesWon: false, unlockedVault: null };
      }

      persistArenaSeries(next);
      return { seriesEnded: false, seriesWon: false, unlockedVault: null };
    },
    [persistArenaSeries, unlockClue]
  );

  const openCardPack = async (): Promise<string[]> => {
    if (!user || !privateAccount) {
      notify('Sign in to open Booster Packs and keep new cards.');
      return [];
    }
    if (privateAccount.inkShards < 50) {
      notify('Need 50 Wax to open a Vault Pack.');
      return [];
    }

    const drawn: string[] = [];
    for (let i = 0; i < 3; i++) {
      const pick = CARD_CATALOG[Math.floor(Math.random() * CARD_CATALOG.length)];
      drawn.push(pick.id);
    }

    const privRef = doc(db, 'users', user.uid, 'private', 'account');
    try {
      const result = await runTransaction(db, async (tx) => {
        const privSnap = await tx.get(privRef);
        if (!privSnap.exists()) return { ok: false as const, reason: 'Account record not found.' };
        const privData = privSnap.data() as ExplorerPrivateAccount;
        if (privData.inkShards < 50) {
          return { ok: false as const, reason: 'Need 50 Wax to open a Vault Pack.' };
        }
        const nextCards = { ...privData.cardCounts };
        for (const cardId of drawn) {
          nextCards[cardId] = (nextCards[cardId] || 0) + 1;
        }
        tx.update(privRef, {
          inkShards: privData.inkShards - 50,
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return [];
      }

      soundFx.playVaultUnlock();
      notify('Opened a 3-Card Vault Pack!');
      return drawn;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/account`);
    }
  };

  const toggleDeckCard = async (cardId: string, mode: 'toggle' | 'add' | 'remove' = 'toggle') => {
    if (!user || !privateAccount) return;
    const deck = [...privateAccount.activeDeck];
    const currentInDeck = deck.filter((id) => id === cardId).length;
    const owned = privateAccount.cardCounts[cardId] || 0;

    let nextDeck: string[] | null = null;
    if (mode === 'add') {
      if (currentInDeck < owned && deck.length < 24 && currentInDeck < 3) {
        nextDeck = [...deck, cardId];
      } else if (deck.length >= 24) {
        notify('Deck is at the maximum 24-card limit.');
        return;
      } else {
        notify('You have reached the copy limit (max 3 or total owned) for this card.');
        return;
      }
    } else if (mode === 'remove') {
      const idx = deck.lastIndexOf(cardId);
      if (idx === -1) return;
      nextDeck = deck.filter((_, i) => i !== idx);
    } else {
      if (currentInDeck < owned && deck.length < 24 && currentInDeck < 3) {
        nextDeck = [...deck, cardId];
      } else {
        const idx = deck.lastIndexOf(cardId);
        if (idx === -1) return;
        nextDeck = deck.filter((_, i) => i !== idx);
      }
    }

    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        activeDeck: nextDeck,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/account`);
    }
  };

  const resetStarterDeck = async () => {
    if (!user || !privateAccount) {
      notify('Sign in to customize and save your Chronicle Deck.');
      return;
    }
    const usedCounts: Record<string, number> = {};
    const nextDeck: string[] = [];

    for (const cardId of DEFAULT_STARTER_DECK) {
      const owned = privateAccount.cardCounts[cardId] || 0;
      const used = usedCounts[cardId] || 0;
      if (used < owned && used < 3 && nextDeck.length < 20) {
        nextDeck.push(cardId);
        usedCounts[cardId] = used + 1;
      }
    }

    if (nextDeck.length < 20) {
      for (const [cardId, owned] of Object.entries(privateAccount.cardCounts)) {
        while (nextDeck.length < 20 && (usedCounts[cardId] || 0) < owned && (usedCounts[cardId] || 0) < 3) {
          nextDeck.push(cardId);
          usedCounts[cardId] = (usedCounts[cardId] || 0) + 1;
        }
        if (nextDeck.length >= 20) break;
      }
    }

    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        activeDeck: nextDeck,
        updatedAt: serverTimestamp(),
      });
      notify(`Deck reset to ${nextDeck.length} Starter Chronicle cards.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/account`);
    }
  };

  const createGuild = async (name: string, house: HouseId, motto: string) => {
    if (!user || !profile) {
      notify('Sign in first to found a Dunbar Guild.');
      return;
    }
    if (profile.guildId) {
      notify('Leave your current guild before founding a new one.');
      return;
    }

    const cleanName = name.trim().slice(0, 48);
    if (cleanName.length < 2) {
      notify('Guild name must be at least 2 characters.');
      return;
    }

    const guildId = `guild_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const guildRef = doc(db, 'guilds', guildId);
    const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
    const userRef = doc(db, 'users', user.uid);

    try {
      const result = await runTransaction(db, async (tx) => {
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists()) return { ok: false as const, reason: 'Profile not found.' };
        const userData = userSnap.data() as ExplorerProfile;
        if (userData.guildId) {
          return { ok: false as const, reason: 'Leave your current guild before founding a new one.' };
        }

        tx.set(guildRef, {
          id: guildId,
          name: cleanName,
          house,
          motto: motto.trim().slice(0, 140),
          leaderId: user.uid,
          memberCount: 1,
          maxMembers: 150,
          innerCount: 1,
          sympathyCount: 0,
          affinityCount: 0,
          clanCount: 0,
          cluesSolved: 0,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(memberRef, {
          uid: user.uid,
          displayName: userData.displayName,
          house: userData.house,
          role: 'leader',
          dunbarRing: 'inner',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.update(userRef, {
          guildId,
          dunbarTier: 'inner',
          updatedAt: serverTimestamp(),
        });

        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playVaultUnlock();
      notify(`Founded "${cleanName}" with 150-member Dunbar Charter!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `guilds/${guildId}`);
    }
  };

  const joinGuild = async (guild: Guild) => {
    if (!user || !profile) {
      notify('Sign in first to join a Dunbar Guild.');
      return;
    }
    if (profile.guildId) {
      notify('You are already in a guild. Leave it first to join another.');
      return;
    }

    const guildRef = doc(db, 'guilds', guild.id);
    const memberRef = doc(db, 'guilds', guild.id, 'members', user.uid);
    const userRef = doc(db, 'users', user.uid);

    try {
      const result = await runTransaction(db, async (tx) => {
        const [guildSnap, userSnap] = await Promise.all([tx.get(guildRef), tx.get(userRef)]);
        if (!guildSnap.exists() || !userSnap.exists()) {
          return { ok: false as const, reason: 'Guild or explorer profile no longer exists.' };
        }
        const freshGuild = guildSnap.data() as Guild;
        const freshUser = userSnap.data() as ExplorerProfile;

        if (freshUser.guildId) {
          return { ok: false as const, reason: 'You are already in a guild. Leave it first to join another.' };
        }
        if (freshGuild.memberCount >= 150) {
          return { ok: false as const, reason: 'This guild has reached Dunbar’s maximum limit of 150 members.' };
        }

        let targetRing: DunbarRing = 'clan';
        const nextCounts = {
          innerCount: freshGuild.innerCount,
          sympathyCount: freshGuild.sympathyCount,
          affinityCount: freshGuild.affinityCount,
          clanCount: freshGuild.clanCount,
        };

        if (freshGuild.sympathyCount < 15) {
          targetRing = 'sympathy';
          nextCounts.sympathyCount += 1;
        } else if (freshGuild.affinityCount < 50) {
          targetRing = 'affinity';
          nextCounts.affinityCount += 1;
        } else {
          targetRing = 'clan';
          nextCounts.clanCount += 1;
        }

        tx.set(memberRef, {
          uid: user.uid,
          displayName: freshUser.displayName,
          house: freshUser.house,
          role: 'member',
          dunbarRing: targetRing,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.update(guildRef, {
          memberCount: freshGuild.memberCount + 1,
          ...nextCounts,
          updatedAt: serverTimestamp(),
        });

        tx.update(userRef, {
          guildId: freshGuild.id,
          dunbarTier: targetRing,
          updatedAt: serverTimestamp(),
        });

        return { ok: true as const, guildName: freshGuild.name, targetRing };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playQuestLore();
      notify(`Joined ${result.guildName} in the ${result.targetRing} Dunbar circle!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guilds/${guild.id}`);
    }
  };

  const leaveGuild = async () => {
    if (!user || !profile || !currentGuild) return;
    const guildId = currentGuild.id;
    const guildRef = doc(db, 'guilds', guildId);
    const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
    const userRef = doc(db, 'users', user.uid);

    try {
      const result = await runTransaction(db, async (tx) => {
        const [guildSnap, memberSnap, userSnap] = await Promise.all([
          tx.get(guildRef),
          tx.get(memberRef),
          tx.get(userRef),
        ]);
        if (!guildSnap.exists() || !userSnap.exists()) {
          return { ok: false as const, reason: 'Guild record not found.' };
        }
        const freshGuild = guildSnap.data() as Guild;

        if (freshGuild.leaderId === user.uid && freshGuild.memberCount > 1) {
          return { ok: false as const, reason: 'Guild Leaders must remain while other members are active.' };
        }

        const ring = memberSnap.exists() ? (memberSnap.data() as GuildMember).dunbarRing : 'clan';
        const ringKey =
          ring === 'inner'
            ? 'innerCount'
            : ring === 'sympathy'
            ? 'sympathyCount'
            : ring === 'affinity'
            ? 'affinityCount'
            : 'clanCount';

        if (memberSnap.exists()) {
          tx.delete(memberRef);
        }

        if (freshGuild.memberCount > 1) {
          tx.update(guildRef, {
            memberCount: Math.max(1, freshGuild.memberCount - 1),
            [ringKey]: Math.max(0, freshGuild[ringKey] - 1),
            updatedAt: serverTimestamp(),
          });
        } else if (freshGuild.leaderId === user.uid) {
          tx.update(guildRef, {
            isPublic: false,
            updatedAt: serverTimestamp(),
          });
        }

        tx.update(userRef, {
          guildId: '',
          dunbarTier: 'none',
          updatedAt: serverTimestamp(),
        });

        return { ok: true as const, guildName: freshGuild.name };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      notify(`Left ${result.guildName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `guilds/${guildId}/members/${user.uid}`);
    }
  };

  const assignMemberRing = async (memberUid: string, newRing: DunbarRing) => {
    if (!user || !currentGuild || currentGuild.leaderId !== user.uid) return;
    const guildId = currentGuild.id;
    const guildRef = doc(db, 'guilds', guildId);
    const memberRef = doc(db, 'guilds', guildId, 'members', memberUid);

    const ringCaps: Record<DunbarRing, number> = {
      inner: 5,
      sympathy: 15,
      affinity: 50,
      clan: 150,
    };

    const countFieldMap: Record<DunbarRing, 'innerCount' | 'sympathyCount' | 'affinityCount' | 'clanCount'> = {
      inner: 'innerCount',
      sympathy: 'sympathyCount',
      affinity: 'affinityCount',
      clan: 'clanCount',
    };

    try {
      const result = await runTransaction(db, async (tx) => {
        const [guildSnap, memberSnap] = await Promise.all([tx.get(guildRef), tx.get(memberRef)]);
        if (!guildSnap.exists() || !memberSnap.exists()) {
          return { ok: false as const, reason: 'Guild member no longer exists.' };
        }
        const freshGuild = guildSnap.data() as Guild;
        const freshMember = memberSnap.data() as GuildMember;

        if (freshGuild.leaderId !== user.uid) {
          return { ok: false as const, reason: 'Only the Guild Leader can reassign Dunbar rings.' };
        }
        if (freshMember.dunbarRing === newRing) {
          return { ok: false as const, reason: `${freshMember.displayName} is already in the ${newRing} circle.` };
        }

        const destField = countFieldMap[newRing];
        const srcField = countFieldMap[freshMember.dunbarRing];
        if (freshGuild[destField] >= ringCaps[newRing]) {
          return { ok: false as const, reason: `${newRing} ring is at Dunbar capacity (${ringCaps[newRing]}).` };
        }

        tx.update(memberRef, {
          dunbarRing: newRing,
          updatedAt: serverTimestamp(),
        });
        tx.update(guildRef, {
          [srcField]: Math.max(0, freshGuild[srcField] - 1),
          [destField]: freshGuild[destField] + 1,
          updatedAt: serverTimestamp(),
        });

        return { ok: true as const, displayName: freshMember.displayName };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      notify(`Moved ${result.displayName} to Dunbar ${newRing} circle.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guilds/${guildId}/members/${memberUid}`);
    }
  };

  const sendFriendRequest = async (target: ExplorerProfile) => {
    if (!user || !profile) {
      notify('Sign in to add friends.');
      return;
    }
    if (target.uid === user.uid) return;
    const existing = friendships.find((f) => f.participants.includes(target.uid));
    if (existing) {
      notify(`Friendship status with ${target.displayName}: ${existing.status}.`);
      return;
    }

    const fid = `fr_${[user.uid, target.uid].sort().join('_').slice(0, 90)}`;
    try {
      await setDoc(doc(db, 'friends', fid), {
        id: fid,
        requesterId: user.uid,
        requesterName: profile.displayName,
        recipientId: target.uid,
        recipientName: target.displayName,
        participants: [user.uid, target.uid],
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify(`Friend request sent to ${target.displayName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `friends/${fid}`);
    }
  };

  const respondFriendRequest = async (friendship: Friendship, accept: boolean) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'friends', friendship.id), {
        status: accept ? 'accepted' : 'declined',
        updatedAt: serverTimestamp(),
      });
      notify(accept ? `You and ${friendship.requesterName} are now Friends!` : 'Request declined.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `friends/${friendship.id}`);
    }
  };

  const createListing = async (
    offerType: 'card' | 'relic',
    offerId: string,
    wantType: 'card' | 'relic',
    wantId: string
  ) => {
    if (!user || !profile || !privateAccount) {
      notify('Sign in to post a trade listing.');
      return;
    }

    const mapKey = offerType === 'card' ? 'cardCounts' : 'relicCounts';
    const listingId = `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const privRef = doc(db, 'users', user.uid, 'private', 'account');
    const listingRef = doc(db, 'listings', listingId);

    try {
      const result = await runTransaction(db, async (tx) => {
        const privSnap = await tx.get(privRef);
        if (!privSnap.exists()) return { ok: false as const, reason: 'Account record not found.' };
        const privData = privSnap.data() as ExplorerPrivateAccount;
        const currentOwned = privData[mapKey][offerId] || 0;
        if (currentOwned < 1) {
          return { ok: false as const, reason: 'You do not own a spare of that item to list.' };
        }

        const nextCounts = { ...privData[mapKey] };
        if (currentOwned <= 1) delete nextCounts[offerId];
        else nextCounts[offerId] = currentOwned - 1;

        tx.update(privRef, {
          [mapKey]: nextCounts,
          updatedAt: serverTimestamp(),
        });
        tx.set(listingRef, {
          id: listingId,
          sellerId: user.uid,
          sellerName: profile.displayName,
          offerItemType: offerType,
          offerItemId: offerId,
          offerQty: 1,
          wantItemType: wantType,
          wantItemId: wantId,
          wantQty: 1,
          status: 'open',
          buyerId: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      sendWsMessage({ type: 'trade:notify', summary: `${profile.displayName} posted a new Bazaar trade!` });
      notify('Listed item in the Trade Bazaar!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `listings/${listingId}`);
    }
  };

  const fulfillListing = async (listing: TradeListing) => {
    if (!user || !privateAccount) {
      notify('Sign in to trade in the Bazaar.');
      return;
    }

    const listingRef = doc(db, 'listings', listing.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [listingSnap, privSnap] = await Promise.all([tx.get(listingRef), tx.get(privRef)]);
        if (!listingSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Listing or account no longer exists.' };
        }
        const freshListing = listingSnap.data() as TradeListing;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshListing.status !== 'open') {
          return { ok: false as const, reason: 'This listing has already been claimed or cancelled.' };
        }
        if (freshListing.sellerId === user.uid) {
          return { ok: false as const, reason: 'You cannot fulfill your own listing.' };
        }

        const wantMapKey = freshListing.wantItemType === 'card' ? 'cardCounts' : 'relicCounts';
        const offerMapKey = freshListing.offerItemType === 'card' ? 'cardCounts' : 'relicCounts';

        const ownedWant = privData[wantMapKey][freshListing.wantItemId] || 0;
        if (ownedWant < freshListing.wantQty) {
          return { ok: false as const, reason: 'You lack the requested item for this trade.' };
        }

        const nextCards = { ...privData.cardCounts };
        const nextRelics = { ...privData.relicCounts };

        const deductTarget = wantMapKey === 'cardCounts' ? nextCards : nextRelics;
        if (ownedWant - freshListing.wantQty <= 0) delete deductTarget[freshListing.wantItemId];
        else deductTarget[freshListing.wantItemId] = ownedWant - freshListing.wantQty;

        const addTarget = offerMapKey === 'cardCounts' ? nextCards : nextRelics;
        addTarget[freshListing.offerItemId] = (addTarget[freshListing.offerItemId] || 0) + freshListing.offerQty;

        tx.update(listingRef, {
          status: 'completed',
          buyerId: user.uid,
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          cardCounts: nextCards,
          relicCounts: nextRelics,
          updatedAt: serverTimestamp(),
        });

        return { ok: true as const, sellerName: freshListing.sellerName };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playVaultUnlock();
      sendWsMessage({ type: 'trade:notify', summary: `Trade completed with ${result.sellerName}!` });
      notify('Trade completed! Item added to your Codex.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const claimListingEscrow = async (listing: TradeListing) => {
    if (!user || !privateAccount || listing.sellerId !== user.uid) return;
    const listingRef = doc(db, 'listings', listing.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [listingSnap, privSnap] = await Promise.all([tx.get(listingRef), tx.get(privRef)]);
        if (!listingSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Listing or account not found.' };
        }
        const freshListing = listingSnap.data() as TradeListing;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshListing.sellerId !== user.uid || freshListing.status !== 'completed') {
          return { ok: false as const, reason: 'This escrow reward was already claimed.' };
        }

        const wantMapKey = freshListing.wantItemType === 'card' ? 'cardCounts' : 'relicCounts';
        const nextMap = { ...privData[wantMapKey] };
        nextMap[freshListing.wantItemId] = (nextMap[freshListing.wantItemId] || 0) + freshListing.wantQty;

        tx.update(listingRef, {
          status: 'claimed',
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          [wantMapKey]: nextMap,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playQuestLore();
      notify('Claimed traded item from Escrow!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const cancelListing = async (listing: TradeListing) => {
    if (!user || !privateAccount || listing.sellerId !== user.uid) return;
    const listingRef = doc(db, 'listings', listing.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [listingSnap, privSnap] = await Promise.all([tx.get(listingRef), tx.get(privRef)]);
        if (!listingSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Listing or account not found.' };
        }
        const freshListing = listingSnap.data() as TradeListing;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshListing.sellerId !== user.uid || freshListing.status !== 'open') {
          return { ok: false as const, reason: 'Listing is no longer open to cancel.' };
        }

        const offerMapKey = freshListing.offerItemType === 'card' ? 'cardCounts' : 'relicCounts';
        const nextMap = { ...privData[offerMapKey] };
        nextMap[freshListing.offerItemId] = (nextMap[freshListing.offerItemId] || 0) + freshListing.offerQty;

        tx.update(listingRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          [offerMapKey]: nextMap,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      notify('Listing cancelled and item returned.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const proposeDirectTrade = async (
    toUser: ExplorerProfile,
    offerCardId: string,
    requestCardId: string,
    note: string
  ) => {
    if (!user || !profile || !privateAccount) return;
    if (toUser.uid === user.uid) {
      notify('Choose another Explorer for a direct trade.');
      return;
    }

    const tradeId = `trd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const privRef = doc(db, 'users', user.uid, 'private', 'account');
    const tradeRef = doc(db, 'trades', tradeId);

    try {
      const result = await runTransaction(db, async (tx) => {
        const privSnap = await tx.get(privRef);
        if (!privSnap.exists()) return { ok: false as const, reason: 'Account record not found.' };
        const privData = privSnap.data() as ExplorerPrivateAccount;
        const owned = privData.cardCounts[offerCardId] || 0;
        if (owned < 1) {
          return { ok: false as const, reason: 'You need at least 1 copy of the offered card.' };
        }

        const nextCards = { ...privData.cardCounts };
        if (owned <= 1) delete nextCards[offerCardId];
        else nextCards[offerCardId] = owned - 1;

        tx.update(privRef, {
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        tx.set(tradeRef, {
          id: tradeId,
          fromId: user.uid,
          fromName: profile.displayName,
          toId: toUser.uid,
          toName: toUser.displayName,
          participants: [user.uid, toUser.uid],
          offerCardId,
          requestCardId,
          note: note.trim().slice(0, 160),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      sendWsMessage({ type: 'trade:notify', summary: `${profile.displayName} sent a trade offer to ${toUser.displayName}` });
      notify(`Direct trade sent to ${toUser.displayName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trades/${tradeId}`);
    }
  };

  const respondDirectTrade = async (trade: DirectTrade, accept: boolean) => {
    if (!user || !privateAccount || trade.toId !== user.uid) return;
    const tradeRef = doc(db, 'trades', trade.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const tradeSnap = await tx.get(tradeRef);
        if (!tradeSnap.exists()) return { ok: false as const, reason: 'Trade offer not found.' };
        const freshTrade = tradeSnap.data() as DirectTrade;

        if (freshTrade.toId !== user.uid || freshTrade.status !== 'pending') {
          return { ok: false as const, reason: 'This trade offer is no longer pending.' };
        }

        if (accept) {
          const privSnap = await tx.get(privRef);
          if (!privSnap.exists()) return { ok: false as const, reason: 'Account record not found.' };
          const privData = privSnap.data() as ExplorerPrivateAccount;
          const ownedReq = privData.cardCounts[freshTrade.requestCardId] || 0;
          if (ownedReq < 1) {
            return { ok: false as const, reason: 'You do not own the requested card to accept this trade.' };
          }
          const nextCards = { ...privData.cardCounts };
          if (ownedReq <= 1) delete nextCards[freshTrade.requestCardId];
          else nextCards[freshTrade.requestCardId] = ownedReq - 1;
          nextCards[freshTrade.offerCardId] = (nextCards[freshTrade.offerCardId] || 0) + 1;

          tx.update(tradeRef, {
            status: 'accepted',
            updatedAt: serverTimestamp(),
          });
          tx.update(privRef, {
            cardCounts: nextCards,
            updatedAt: serverTimestamp(),
          });
          return { ok: true as const, accepted: true };
        }

        tx.update(tradeRef, {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const, accepted: false };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      if (result.accepted) {
        soundFx.playVaultUnlock();
        notify('Direct trade accepted! Card added to your Codex.');
      } else {
        notify('Trade offer declined. The sender can reclaim their offered card.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
    }
  };

  const settleDirectTrade = async (trade: DirectTrade) => {
    if (!user || !privateAccount || trade.fromId !== user.uid || trade.status !== 'accepted') return;
    const tradeRef = doc(db, 'trades', trade.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [tradeSnap, privSnap] = await Promise.all([tx.get(tradeRef), tx.get(privRef)]);
        if (!tradeSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Trade or account record not found.' };
        }
        const freshTrade = tradeSnap.data() as DirectTrade;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshTrade.fromId !== user.uid || freshTrade.status !== 'accepted') {
          return { ok: false as const, reason: 'This trade reward was already claimed.' };
        }

        const nextCards = { ...privData.cardCounts };
        nextCards[freshTrade.requestCardId] = (nextCards[freshTrade.requestCardId] || 0) + 1;

        tx.update(tradeRef, {
          status: 'settled',
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playQuestLore();
      notify('Claimed card from accepted trade!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
    }
  };

  const cancelDirectTrade = async (trade: DirectTrade) => {
    if (!user || !privateAccount || trade.fromId !== user.uid || trade.status !== 'pending') return;
    const tradeRef = doc(db, 'trades', trade.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [tradeSnap, privSnap] = await Promise.all([tx.get(tradeRef), tx.get(privRef)]);
        if (!tradeSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Trade or account record not found.' };
        }
        const freshTrade = tradeSnap.data() as DirectTrade;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshTrade.fromId !== user.uid || freshTrade.status !== 'pending') {
          return { ok: false as const, reason: 'Offer is no longer pending.' };
        }

        const nextCards = { ...privData.cardCounts };
        nextCards[freshTrade.offerCardId] = (nextCards[freshTrade.offerCardId] || 0) + 1;

        tx.update(tradeRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      notify('Direct trade cancelled and offered card returned.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
    }
  };

  const reclaimDirectTrade = async (trade: DirectTrade) => {
    if (!user || !privateAccount || trade.fromId !== user.uid || trade.status !== 'declined') return;
    const tradeRef = doc(db, 'trades', trade.id);
    const privRef = doc(db, 'users', user.uid, 'private', 'account');

    try {
      const result = await runTransaction(db, async (tx) => {
        const [tradeSnap, privSnap] = await Promise.all([tx.get(tradeRef), tx.get(privRef)]);
        if (!tradeSnap.exists() || !privSnap.exists()) {
          return { ok: false as const, reason: 'Trade or account record not found.' };
        }
        const freshTrade = tradeSnap.data() as DirectTrade;
        const privData = privSnap.data() as ExplorerPrivateAccount;

        if (freshTrade.fromId !== user.uid || freshTrade.status !== 'declined') {
          return { ok: false as const, reason: 'Offered card was already reclaimed.' };
        }

        const nextCards = { ...privData.cardCounts };
        nextCards[freshTrade.offerCardId] = (nextCards[freshTrade.offerCardId] || 0) + 1;

        tx.update(tradeRef, {
          status: 'reclaimed',
          updatedAt: serverTimestamp(),
        });
        tx.update(privRef, {
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        return { ok: true as const };
      });

      if (!result.ok) {
        notify(result.reason);
        return;
      }

      soundFx.playQuestLore();
      notify('Declined trade card reclaimed to your Codex!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
    }
  };

  const sendChatMessage = async (channel: 'global' | 'trade' | 'guild', text: string) => {
    const clean = text.trim().slice(0, 280);
    if (!clean) return;
    const guildId = channel === 'guild' ? activeGuildId : '';
    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    if (!user || !profile) {
      // Allow live WebSocket echo for quick demo feel if guest, or prompt sign-in
      notify('Sign in with Google to send persistent chat messages.');
      return;
    }

    if (channel === 'guild' && !guildId) {
      notify('Join a Dunbar Guild first to use Guild Hall chat.');
      return;
    }

    const docData = {
      id: msgId,
      channel: channel === 'guild' ? `guild_${guildId}` : channel,
      guildId,
      senderId: user.uid,
      senderName: profile.displayName,
      senderHouse: profile.house,
      text: clean,
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'chatMessages', msgId), docData);
      const now = Date.now();
      sendWsMessage({
        type: 'chat:send',
        message: {
          ...docData,
          createdAt: now,
          localTimestamp: now,
        },
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `chatMessages/${msgId}`);
    }
  };

  return (
    <GameSessionContext.Provider
      value={{
        authReady,
        user,
        profile,
        privateAccount,
        explorers,
        guilds,
        currentGuild,
        guildMembers,
        friendships,
        listings,
        completedListingsToClaim,
        directTrades,
        chatMessages,
        presence,
        wsConnected,
        puzzleRooms,
        activePuzzleScope,
        duelRooms,
        activeDuelPayload,
        unlockedClues,
        arenaSeries,
        nextEvenVault,
        toastMessage,
        clearToast,
        notify,
        signInWithGoogle,
        signOutUser,
        updateHouseAndName,
        unlockClue,
        recordArenaMatchResult,
        resetArenaSeries,
        openCardPack,
        toggleDeckCard,
        resetStarterDeck,
        createGuild,
        joinGuild,
        leaveGuild,
        assignMemberRing,
        sendFriendRequest,
        respondFriendRequest,
        createListing,
        fulfillListing,
        claimListingEscrow,
        cancelListing,
        proposeDirectTrade,
        respondDirectTrade,
        settleDirectTrade,
        cancelDirectTrade,
        reclaimDirectTrade,
        sendChatMessage,
        sendWsMessage,
        setActiveLocation,
      }}
    >
      {children}
    </GameSessionContext.Provider>
  );
};

export function useGameSession() {
  const ctx = useContext(GameSessionContext);
  if (!ctx) throw new Error('useGameSession must be used inside GameSessionProvider');
  return ctx;
}
