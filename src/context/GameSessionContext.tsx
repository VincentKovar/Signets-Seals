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
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, isFirebaseConfigured, OperationType } from '../lib/firebase';
import {
  CARD_CATALOG,
  CLUE_VAULTS_25,
  DEFAULT_STARTER_DECK,
  STARTER_CARD_COUNTS,
} from '../data/inkboundCatalog';
import type {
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
  duelRooms: DuelRoomSummary[];
  activeDuelPayload: { roomId: string; room: unknown } | null;
  toastMessage: string | null;
  clearToast: () => void;
  notify: (msg: string) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateHouseAndName: (displayName: string, house: HouseId) => Promise<void>;
  unlockClue: (clueNumber: number) => Promise<boolean>;
  openCardPack: () => Promise<string[]>;
  toggleDeckCard: (cardId: string) => Promise<void>;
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
  sendChatMessage: (channel: 'global' | 'trade' | 'guild', text: string) => Promise<void>;
  sendWsMessage: (payload: Record<string, unknown>) => void;
  setActiveLocation: (location: string) => void;
}

const GameSessionContext = createContext<GameSessionContextValue | null>(null);

const INITIAL_LOCAL_PUZZLES: Record<string, CoopPuzzleRoom> = {
  'cipher-dial': {
    roomId: 'cipher-dial',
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
    puzzleKey: 'chronicle-cryptogram',
    rings: [0, 0, 0, 0],
    gridAngles: [90, 180, 90, 0, 0, 90, 180, 90, 90, 0, 270, 90, 180, 90, 0, 90],
    cryptogramSlots: { '☉': 'S', '☽': '?', '✦': '?', '❖': '?', '⚑': '?' },
    solved: false,
    lastActor: '',
    participants: [],
  },
};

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
  const [duelRooms, setDuelRooms] = useState<DuelRoomSummary[]>([]);
  const [activeDuelPayload, setActiveDuelPayload] = useState<{ roomId: string; room: unknown } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const locationRef = useRef<string>('Vault Atlas');

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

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
            if (data.puzzles) setPuzzleRooms(data.puzzles as Record<string, CoopPuzzleRoom>);
            if (Array.isArray(data.duelRooms)) setDuelRooms(data.duelRooms as DuelRoomSummary[]);
          } else if (data.type === 'presence:update') {
            setPresence((data.presence as OnlinePresence[]) || []);
          } else if (data.type === 'puzzle:update' && data.room) {
            const r = data.room as CoopPuzzleRoom;
            setPuzzleRooms((prev) => ({ ...prev, [r.roomId]: r }));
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
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === incomingMsg.id)) return prev;
              return [...prev, incomingMsg].slice(-60);
            });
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
        setChatMessages((prev) => {
          const guildOnly = prev.filter((m) => m.guildId !== '');
          return [...docs, ...guildOnly];
        });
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
        setChatMessages((prev) => {
          const nonGuild = prev.filter((m) => m.guildId !== activeGuildId);
          return [...nonGuild, ...docs];
        });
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

  const unlockClue = async (clueNumber: number): Promise<boolean> => {
    const clue = CLUE_VAULTS_25.find((c) => c.number === clueNumber);
    if (!clue) return false;
    if (!user || !profile || !privateAccount) {
      notify(`Clue #${clueNumber} deciphered in preview mode! Sign in to save permanently.`);
      return true;
    }

    const clueKey = String(clueNumber);
    if (privateAccount.cluesFound.includes(clueKey)) {
      notify(`Clue #${clueNumber} is already in your Vault Ledger.`);
      return true;
    }

    const nextClues = [...privateAccount.cluesFound, clueKey].slice(0, 25);
    const nextCards = { ...privateAccount.cardCounts };
    if (clue.rewardCardId) {
      nextCards[clue.rewardCardId] = (nextCards[clue.rewardCardId] || 0) + 1;
    }

    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        cluesFound: nextClues,
        inkShards: privateAccount.inkShards + clue.rewardShards,
        cardCounts: nextCards,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid), {
        cluesFoundCount: nextClues.length,
        xp: profile.xp + 75,
        updatedAt: serverTimestamp(),
      });
      soundFx.playVaultUnlock();
      notify(`Unlocked Clue #${clueNumber}! +${clue.rewardShards} Wax`);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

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
    const nextCards = { ...privateAccount.cardCounts };
    for (let i = 0; i < 3; i++) {
      const pick = CARD_CATALOG[Math.floor(Math.random() * CARD_CATALOG.length)];
      drawn.push(pick.id);
      nextCards[pick.id] = (nextCards[pick.id] || 0) + 1;
    }

    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        inkShards: privateAccount.inkShards - 50,
        cardCounts: nextCards,
        updatedAt: serverTimestamp(),
      });
      soundFx.playVaultUnlock();
      notify('Opened a 3-Card Vault Pack!');
      return drawn;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/account`);
    }
  };

  const toggleDeckCard = async (cardId: string) => {
    if (!user || !privateAccount) return;
    const deck = [...privateAccount.activeDeck];
    const currentInDeck = deck.filter((id) => id === cardId).length;
    const owned = privateAccount.cardCounts[cardId] || 0;

    let nextDeck: string[];
    if (currentInDeck < owned && deck.length < 24 && currentInDeck < 3) {
      nextDeck = [...deck, cardId];
    } else {
      const idx = deck.lastIndexOf(cardId);
      if (idx === -1) return;
      nextDeck = deck.filter((_, i) => i !== idx);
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

  const createGuild = async (name: string, house: HouseId, motto: string) => {
    if (!user || !profile) {
      notify('Sign in first to found a Dunbar Guild.');
      return;
    }
    if (profile.guildId) {
      notify('Leave your current guild before founding a new one.');
      return;
    }

    const guildId = `guild_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'guilds', guildId), {
        id: guildId,
        name: name.trim().slice(0, 48),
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

      await setDoc(doc(db, 'guilds', guildId, 'members', user.uid), {
        uid: user.uid,
        displayName: profile.displayName,
        house: profile.house,
        role: 'leader',
        dunbarRing: 'inner',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', user.uid), {
        guildId,
        dunbarTier: 'inner',
        updatedAt: serverTimestamp(),
      });

      soundFx.playVaultUnlock();
      notify(`Founded "${name.trim()}" with 150-member Dunbar Charter!`);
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
    if (guild.memberCount >= 150) {
      notify('This guild has reached Dunbar’s maximum limit of 150 members.');
      return;
    }

    // Place new joiner into lowest available Dunbar ring: sympathy (15), affinity (50), or clan (150)
    let targetRing: DunbarRing = 'clan';
    const nextCounts = {
      innerCount: guild.innerCount,
      sympathyCount: guild.sympathyCount,
      affinityCount: guild.affinityCount,
      clanCount: guild.clanCount,
    };

    if (guild.sympathyCount < 15) {
      targetRing = 'sympathy';
      nextCounts.sympathyCount += 1;
    } else if (guild.affinityCount < 50) {
      targetRing = 'affinity';
      nextCounts.affinityCount += 1;
    } else {
      targetRing = 'clan';
      nextCounts.clanCount += 1;
    }

    try {
      await setDoc(doc(db, 'guilds', guild.id, 'members', user.uid), {
        uid: user.uid,
        displayName: profile.displayName,
        house: profile.house,
        role: 'member',
        dunbarRing: targetRing,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'guilds', guild.id), {
        memberCount: guild.memberCount + 1,
        ...nextCounts,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', user.uid), {
        guildId: guild.id,
        dunbarTier: targetRing,
        updatedAt: serverTimestamp(),
      });

      soundFx.playQuestLore();
      notify(`Joined ${guild.name} in the ${targetRing} Dunbar circle!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guilds/${guild.id}`);
    }
  };

  const leaveGuild = async () => {
    if (!user || !profile || !currentGuild) return;
    if (currentGuild.leaderId === user.uid && currentGuild.memberCount > 1) {
      notify('Guild Leaders must remain while other members are active.');
      return;
    }

    const myMember = guildMembers.find((m) => m.uid === user.uid);
    const ringKey =
      myMember?.dunbarRing === 'inner'
        ? 'innerCount'
        : myMember?.dunbarRing === 'sympathy'
        ? 'sympathyCount'
        : myMember?.dunbarRing === 'affinity'
        ? 'affinityCount'
        : 'clanCount';

    try {
      await deleteDoc(doc(db, 'guilds', currentGuild.id, 'members', user.uid));
      if (currentGuild.memberCount > 1) {
        await updateDoc(doc(db, 'guilds', currentGuild.id), {
          memberCount: Math.max(1, currentGuild.memberCount - 1),
          [ringKey]: Math.max(0, currentGuild[ringKey] - 1),
          updatedAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'users', user.uid), {
        guildId: '',
        dunbarTier: 'none',
        updatedAt: serverTimestamp(),
      });
      notify(`Left ${currentGuild.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `guilds/${currentGuild.id}/members/${user.uid}`);
    }
  };

  const assignMemberRing = async (memberUid: string, newRing: DunbarRing) => {
    if (!user || !currentGuild || currentGuild.leaderId !== user.uid) return;
    const targetMember = guildMembers.find((m) => m.uid === memberUid);
    if (!targetMember || targetMember.dunbarRing === newRing) return;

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

    const destField = countFieldMap[newRing];
    const srcField = countFieldMap[targetMember.dunbarRing];
    if (currentGuild[destField] >= ringCaps[newRing]) {
      notify(`${newRing} ring is at Dunbar capacity (${ringCaps[newRing]}).`);
      return;
    }

    try {
      await updateDoc(doc(db, 'guilds', currentGuild.id, 'members', memberUid), {
        dunbarRing: newRing,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'guilds', currentGuild.id), {
        [srcField]: Math.max(0, currentGuild[srcField] - 1),
        [destField]: currentGuild[destField] + 1,
        updatedAt: serverTimestamp(),
      });
      notify(`Moved ${targetMember.displayName} to Dunbar ${newRing} circle.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guilds/${currentGuild.id}/members/${memberUid}`);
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
    const currentOwned = privateAccount[mapKey][offerId] || 0;
    if (currentOwned < 1) {
      notify('You do not own a spare of that item to list.');
      return;
    }

    const nextCounts = { ...privateAccount[mapKey] };
    if (currentOwned <= 1) delete nextCounts[offerId];
    else nextCounts[offerId] = currentOwned - 1;

    const listingId = `lst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        [mapKey]: nextCounts,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'listings', listingId), {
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
    const wantMapKey = listing.wantItemType === 'card' ? 'cardCounts' : 'relicCounts';
    const offerMapKey = listing.offerItemType === 'card' ? 'cardCounts' : 'relicCounts';

    const ownedWant = privateAccount[wantMapKey][listing.wantItemId] || 0;
    if (ownedWant < listing.wantQty) {
      notify('You lack the requested item for this trade.');
      return;
    }

    const nextCards = { ...privateAccount.cardCounts };
    const nextRelics = { ...privateAccount.relicCounts };

    const deductTarget = wantMapKey === 'cardCounts' ? nextCards : nextRelics;
    if (ownedWant - listing.wantQty <= 0) delete deductTarget[listing.wantItemId];
    else deductTarget[listing.wantItemId] = ownedWant - listing.wantQty;

    const addTarget = offerMapKey === 'cardCounts' ? nextCards : nextRelics;
    addTarget[listing.offerItemId] = (addTarget[listing.offerItemId] || 0) + listing.offerQty;

    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'completed',
        buyerId: user.uid,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        cardCounts: nextCards,
        relicCounts: nextRelics,
        updatedAt: serverTimestamp(),
      });
      soundFx.playVaultUnlock();
      sendWsMessage({ type: 'trade:notify', summary: `Trade completed with ${listing.sellerName}!` });
      notify('Trade completed! Item added to your Codex.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const claimListingEscrow = async (listing: TradeListing) => {
    if (!user || !privateAccount || listing.sellerId !== user.uid) return;
    const wantMapKey = listing.wantItemType === 'card' ? 'cardCounts' : 'relicCounts';
    const nextMap = { ...privateAccount[wantMapKey] };
    nextMap[listing.wantItemId] = (nextMap[listing.wantItemId] || 0) + listing.wantQty;

    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'claimed',
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        [wantMapKey]: nextMap,
        updatedAt: serverTimestamp(),
      });
      soundFx.playQuestLore();
      notify('Claimed traded item from Escrow!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    }
  };

  const cancelListing = async (listing: TradeListing) => {
    if (!user || !privateAccount || listing.sellerId !== user.uid) return;
    const offerMapKey = listing.offerItemType === 'card' ? 'cardCounts' : 'relicCounts';
    const nextMap = { ...privateAccount[offerMapKey] };
    nextMap[listing.offerItemId] = (nextMap[listing.offerItemId] || 0) + listing.offerQty;

    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        [offerMapKey]: nextMap,
        updatedAt: serverTimestamp(),
      });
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
    if ((privateAccount.cardCounts[offerCardId] || 0) < 1) {
      notify('You need at least 1 copy of the offered card.');
      return;
    }

    const nextCards = { ...privateAccount.cardCounts };
    if (nextCards[offerCardId] <= 1) delete nextCards[offerCardId];
    else nextCards[offerCardId] -= 1;

    const tradeId = `trd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        cardCounts: nextCards,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'trades', tradeId), {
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
      sendWsMessage({ type: 'trade:notify', summary: `${profile.displayName} sent a trade offer to ${toUser.displayName}` });
      notify(`Direct trade sent to ${toUser.displayName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `trades/${tradeId}`);
    }
  };

  const respondDirectTrade = async (trade: DirectTrade, accept: boolean) => {
    if (!user || !privateAccount || trade.toId !== user.uid) return;
    if (accept) {
      const ownedReq = privateAccount.cardCounts[trade.requestCardId] || 0;
      if (ownedReq < 1) {
        notify('You do not own the requested card to accept this trade.');
        return;
      }
      const nextCards = { ...privateAccount.cardCounts };
      if (ownedReq <= 1) delete nextCards[trade.requestCardId];
      else nextCards[trade.requestCardId] = ownedReq - 1;
      nextCards[trade.offerCardId] = (nextCards[trade.offerCardId] || 0) + 1;

      try {
        await updateDoc(doc(db, 'trades', trade.id), {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
          cardCounts: nextCards,
          updatedAt: serverTimestamp(),
        });
        soundFx.playVaultUnlock();
        notify('Direct trade accepted! Card added to your Codex.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
      }
    } else {
      try {
        await updateDoc(doc(db, 'trades', trade.id), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
        notify('Trade offer declined.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
      }
    }
  };

  const settleDirectTrade = async (trade: DirectTrade) => {
    if (!user || !privateAccount || trade.fromId !== user.uid || trade.status !== 'accepted') return;
    const nextCards = { ...privateAccount.cardCounts };
    nextCards[trade.requestCardId] = (nextCards[trade.requestCardId] || 0) + 1;
    try {
      await updateDoc(doc(db, 'trades', trade.id), {
        status: 'settled',
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', user.uid, 'private', 'account'), {
        cardCounts: nextCards,
        updatedAt: serverTimestamp(),
      });
      soundFx.playQuestLore();
      notify('Claimed card from accepted trade!');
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
      sendWsMessage({
        type: 'chat:send',
        message: { ...docData, localTimestamp: Date.now() },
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
        duelRooms,
        activeDuelPayload,
        toastMessage,
        clearToast,
        notify,
        signInWithGoogle,
        signOutUser,
        updateHouseAndName,
        unlockClue,
        openCardPack,
        toggleDeckCard,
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
