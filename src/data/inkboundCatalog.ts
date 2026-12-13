import type { CardDefinition, ClueVault, HouseId, HouseMeta, RelicItem } from '../types/game';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_vault_atlas_1797020931829.jpg';

export const HOUSE_CARD_BACKGROUNDS: Record<HouseId, string> = {
  solis: '/src/assets/images/house_bg_solis_1797183835896.jpg',
  lumen: '/src/assets/images/house_bg_lumen_1797183836403.jpg',
  verdant: '/src/assets/images/house_bg_verdant_1797183836640.jpg',
  crimson: '/src/assets/images/house_bg_crimson_1797183837011.jpg',
  umbra: '/src/assets/images/house_bg_umbra_1797183837122.jpg',
};

export function getCardArtImage(card: Pick<CardDefinition, 'house' | 'artImage'>): string {
  return card.artImage || HOUSE_CARD_BACKGROUNDS[card.house];
}

export const HOUSE_META: Record<HouseId, HouseMeta> = {
  solis: {
    id: 'solis',
    name: 'House Solis',
    title: 'Sun-Glyph Archivists',
    motto: 'Light reveals what the ages hid.',
    accentHex: '#D97706',
    softBg: 'bg-amber-50',
    badgeText: 'text-amber-800',
    borderClass: 'border-amber-300',
    pillBg: 'bg-amber-600',
    loreSummary:
      'Founded in the desert observatories of Heliopolis under a five-pointed sun crest, House Solis preserves golden astrolabes and sun-wards that mend wounded allies and unlock ancient locks.',
    playstyle: 'Protective Sentinels, Healing Writs & Wax Surge',
  },
  lumen: {
    id: 'lumen',
    name: 'House Lantern',
    title: 'Watchman Navigators',
    motto: 'One slit of light pierces any fog.',
    accentHex: '#64748B',
    softBg: 'bg-slate-100',
    badgeText: 'text-slate-800',
    borderClass: 'border-slate-300',
    pillBg: 'bg-slate-600',
    loreSummary:
      'Silver-badged watchmen and skyship cartographers who bear the shuttered diamond lantern, drawing extra pages from the Chronicle and evading ground-bound foes.',
    playstyle: 'Card Draw, Evasive Flyers & Clue Discovery',
  },
  verdant: {
    id: 'verdant',
    name: 'House Verdant',
    title: 'Canopy Beast-Binders',
    motto: 'Roots remember every footstep.',
    accentHex: '#059669',
    softBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    borderClass: 'border-emerald-300',
    pillBg: 'bg-emerald-600',
    loreSummary:
      'Naturalists of the emerald sanctuaries beneath the three-branched cypress crest who cultivate living wax-groves, summon forest guardians, and accelerate Clue discovery.',
    playstyle: 'Signet Wax Acceleration, Growth Buffs & Endurance',
  },
  crimson: {
    id: 'crimson',
    name: 'House Anvil',
    title: 'Forge Relic-Runners',
    motto: 'Strike true while the iron glows.',
    accentHex: '#A93226',
    softBg: 'bg-red-50',
    badgeText: 'text-red-900',
    borderClass: 'border-red-300',
    pillBg: 'bg-[#A93226]',
    loreSummary:
      'Stamped with the rusty-red horned anvil, these canyon smiths and grapple-runners strike first with Rush, challenge rival guardians, and forge Vault Relics mid-flight.',
    playstyle: 'Rush Challengers, Direct Strikes & Aggressive Tempo',
  },
  umbra: {
    id: 'umbra',
    name: 'House Cairn',
    title: 'Totem Stone-Keepers',
    motto: 'Read the balance between the stones.',
    accentHex: '#27272A',
    softBg: 'bg-zinc-100',
    badgeText: 'text-zinc-900',
    borderClass: 'border-zinc-400',
    pillBg: 'bg-zinc-800',
    loreSummary:
      'Stewards of the dark-grey balanced cairn who align lock-tumbler stones via Cipher-Shift, cast Resonance Writs at zero wax, and shield allies with Ward.',
    playstyle: 'Cipher-Shift Evolutions, Resonance Writs & Ward',
  },
};

export const DUNBAR_TIERS = [
  {
    key: 'inner' as const,
    ringNumber: 5,
    title: 'Inner Circle',
    subtitle: 'The Vault Vanguard',
    perk: '+25% Co-op Seal Speed & Shared Party Chest',
    colorHex: '#D97706',
  },
  {
    key: 'sympathy' as const,
    ringNumber: 15,
    title: 'Sympathy Group',
    subtitle: 'Cartographer Table',
    perk: 'Instant Deck Practice & Direct Trade Priority',
    colorHex: '#0284C7',
  },
  {
    key: 'affinity' as const,
    ringNumber: 50,
    title: 'Affinity Band',
    subtitle: 'Lodge Chapter',
    perk: 'Weekly Guild Clue Expeditions & Relic Pooling',
    colorHex: '#059669',
  },
  {
    key: 'clan' as const,
    ringNumber: 150,
    title: 'Dunbar Clan',
    subtitle: 'Grand Expedition (150 Cap)',
    perk: 'Maximum social cohesion cap — every explorer known by name',
    colorHex: '#6D28D9',
  },
];

export const CARD_CATALOG: CardDefinition[] = [
  // === HOUSE SOLIS (6) ===
  {
    id: 'solis_falconer',
    name: 'Aurelia, Sun Falconer',
    subtitle: 'Keeper of the First Lantern',
    house: 'solis',
    archetype: 'glimmer',
    cost: 4,
    inkable: true,
    strength: 3,
    willpower: 5,
    loreValue: 2,
    keywords: ['Ward', 'Clue-Lock'],
    abilityText: 'Ward. Clue-Lock: When questing, gain +1 Clue-Lock charge (3 = +2 Clues & Draw 1).',
    loreSnippet: 'Her falcon spots glinting brass vaults hidden beneath shifting desert dunes.',
    clueTag: 'Clue #01 · Heliopolis Spire',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_solis_1797020931006.jpg',
  },
  {
    id: 'solis_sentinel',
    name: 'Bastion Lion-Scribe',
    subtitle: 'Sandstone Gatekeeper',
    house: 'solis',
    archetype: 'glimmer',
    cost: 3,
    inkable: true,
    strength: 2,
    willpower: 5,
    loreValue: 1,
    keywords: ['Sentinel'],
    abilityText: 'Sentinel (Opponents must challenge this Imprint before other allies).',
    loreSnippet: 'Carved from sun-baked limestone, its roar awakens only when a riddle is spoken wrong.',
    clueTag: 'Clue #04 · Gate of Dawn',
    rarity: 'Common',
  },
  {
    id: 'solis_apprentice',
    name: 'Tariq, Dial Apprentice',
    subtitle: 'Young Chronometer',
    house: 'solis',
    archetype: 'glimmer',
    cost: 2,
    inkable: true,
    strength: 2,
    willpower: 3,
    loreValue: 1,
    keywords: ['Resonance'],
    abilityText: 'Resonance: Counts as Cost 4 when exerting to invoke a Writ.',
    loreSnippet: 'Every morning he polishes the twenty-five brass pins on the observatory dome.',
    clueTag: 'Clue #07 · Meridian Pin',
    rarity: 'Common',
  },
  {
    id: 'solis_paladin',
    name: 'Solaire, Vault Paladin',
    subtitle: 'Cipher-Shifted Champion',
    house: 'solis',
    archetype: 'glimmer',
    cost: 6,
    inkable: false,
    strength: 4,
    willpower: 6,
    loreValue: 3,
    keywords: ['Cipher-Shift', 'Sentinel'],
    shiftCost: 4,
    abilityText: 'Cipher-Shift 4 (Play onto a Solis Imprint for 4 Wax). Sentinel. Gains +1 Clue while 2+ Clue-Lock charges held.',
    loreSnippet: 'Armor etched with the golden cipher lets her stride safely through solar vault traps.',
    clueTag: 'Clue #11 · Solar Seal',
    rarity: 'Rare',
  },
  {
    id: 'solis_canto_dawn',
    name: 'Anthem of Dawnlight',
    subtitle: 'Solar Writ',
    house: 'solis',
    archetype: 'canto',
    cost: 3,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 0,
    keywords: ['Resonance'],
    cantoEffect: 'heal_3_draw_1',
    abilityText: 'Writ (A Cost 3+ Imprint may exert to invoke free). Restore 3 Willpower to all allies and Draw 1 card.',
    loreSnippet: 'Sung at first light to unlock the eastern terrace doors.',
    clueTag: 'Clue #15 · Dawn Verse',
    rarity: 'Uncommon',
  },
  {
    id: 'solis_relic_compass',
    name: 'Amber Sun-Compass',
    subtitle: 'Vault Relic',
    house: 'solis',
    archetype: 'relic',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 1,
    keywords: ['Clue-Lock'],
    abilityText: 'Relic: On play, gain +1 Clue-Lock charge and +1 Wax available this turn.',
    loreSnippet: 'Its needle ignores north and points unerringly toward the nearest unopened vault.',
    clueTag: 'Clue #19 · Sun Needle',
    rarity: 'Uncommon',
  },

  // === HOUSE LUMEN (6) ===
  {
    id: 'lumen_owl',
    name: 'Archimedes, Brass Owl',
    subtitle: 'Astrolabe Navigator',
    house: 'lumen',
    archetype: 'glimmer',
    cost: 4,
    inkable: true,
    strength: 3,
    willpower: 4,
    loreValue: 2,
    keywords: ['Evasive', 'Clue-Lock'],
    abilityText: 'Evasive (Only Evasive Imprints may challenge). Clue-Lock: Questing grants +1 Clue-Lock charge.',
    loreSnippet: 'Each tick of his copper heart calculates wind currents across the floating archipelagos.',
    clueTag: 'Clue #02 · Sky Astrolabe',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_lumen_1797020933643.jpg',
  },
  {
    id: 'lumen_courier',
    name: 'Pip, Zeppelin Courier',
    subtitle: 'Cloudline Scout',
    house: 'lumen',
    archetype: 'glimmer',
    cost: 1,
    inkable: true,
    strength: 1,
    willpower: 2,
    loreValue: 1,
    keywords: ['Evasive'],
    abilityText: 'Evasive. Nimble messenger of the Cerulean Fleet.',
    loreSnippet: 'Carries cipher tubes sealed in sapphire wax from guildhall to guildhall.',
    clueTag: 'Clue #05 · Cloud Post',
    rarity: 'Common',
  },
  {
    id: 'lumen_tinkerer',
    name: 'Mira, Gearwright',
    subtitle: 'Bridge Cartographer',
    house: 'lumen',
    archetype: 'glimmer',
    cost: 3,
    inkable: true,
    strength: 2,
    willpower: 4,
    loreValue: 1,
    keywords: ['Resonance'],
    abilityText: 'When played, draw 1 card if you have a Relic in play.',
    loreSnippet: 'She drafted the brass sky-bridges linking all five expedition islands.',
    clueTag: 'Clue #09 · Gear Blueprint',
    rarity: 'Uncommon',
  },
  {
    id: 'lumen_admiral',
    name: 'Captain Vespera',
    subtitle: 'Sky-Galleon Helmsman',
    house: 'lumen',
    archetype: 'glimmer',
    cost: 5,
    inkable: false,
    strength: 4,
    willpower: 5,
    loreValue: 2,
    keywords: ['Cipher-Shift', 'Evasive'],
    shiftCost: 3,
    abilityText: 'Cipher-Shift 3. Evasive. On play, exert target opposing Imprint.',
    loreSnippet: 'No storm cloud can hide an island vault from Vespera’s spyglass.',
    clueTag: 'Clue #14 · Star Chart',
    rarity: 'Rare',
  },
  {
    id: 'lumen_canto_chart',
    name: 'Ballad of Open Skies',
    subtitle: 'Navigator Writ',
    house: 'lumen',
    archetype: 'canto',
    cost: 3,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 0,
    keywords: ['Resonance'],
    cantoEffect: 'draw_2',
    abilityText: 'Writ (Cost 3+ Imprint invokes free). Draw 2 cards from your Chronicle.',
    loreSnippet: 'Airship crews hum these verses to keep compasses calibrated at high altitude.',
    clueTag: 'Clue #18 · Wind Hymn',
    rarity: 'Uncommon',
  },
  {
    id: 'lumen_relic_orrery',
    name: 'Pocket Cloud-Orrery',
    subtitle: 'Vault Relic',
    house: 'lumen',
    archetype: 'relic',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 1,
    keywords: ['Clue-Lock'],
    abilityText: 'Relic: On play, draw 1 card and gain +1 Clue-Lock charge.',
    loreSnippet: 'Spinning rings of miniature moons reveal hidden vault coordinates.',
    clueTag: 'Clue #22 · Brass Orrery',
    rarity: 'Rare',
  },

  // === HOUSE VERDANT (6) ===
  {
    id: 'verdant_stag',
    name: 'Sylvanis, Vine Stag',
    subtitle: 'Warden of Moss Vault',
    house: 'verdant',
    archetype: 'glimmer',
    cost: 5,
    inkable: true,
    strength: 4,
    willpower: 6,
    loreValue: 2,
    keywords: ['Ward', 'Sentinel'],
    abilityText: 'Ward. Sentinel. Blooming antlers shelter allied explorers.',
    loreSnippet: 'Flowers bloom along his antlers whenever a puzzle door opens peacefully.',
    clueTag: 'Clue #03 · Moss Threshold',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_verdant_1797020933812.jpg',
  },
  {
    id: 'verdant_sprout',
    name: 'Fern, Canopy Herbalist',
    subtitle: 'Ink-Seed Keeper',
    house: 'verdant',
    archetype: 'glimmer',
    cost: 2,
    inkable: true,
    strength: 1,
    willpower: 3,
    loreValue: 1,
    keywords: ['Clue-Lock'],
    abilityText: 'On play, gain +1 max Signet Wax capacity (Wax Surge).',
    loreSnippet: 'Distills luminous emerald wax from morning dew on ancient archive leaves.',
    clueTag: 'Clue #06 · Dew Flask',
    rarity: 'Common',
  },
  {
    id: 'verdant_badger',
    name: 'Bramble, Root Digger',
    subtitle: 'Burrow Pathfinder',
    house: 'verdant',
    archetype: 'glimmer',
    cost: 3,
    inkable: true,
    strength: 3,
    willpower: 4,
    loreValue: 1,
    keywords: ['Resonance'],
    abilityText: 'Sturdy explorer that thrives in prolonged vault expeditions.',
    loreSnippet: 'Knows every underground root tunnel beneath the twenty-five sanctuaries.',
    clueTag: 'Clue #10 · Root Tunnel',
    rarity: 'Common',
  },
  {
    id: 'verdant_dryad',
    name: 'Willow, Ancient Archivist',
    subtitle: 'Grove Elder',
    house: 'verdant',
    archetype: 'glimmer',
    cost: 6,
    inkable: false,
    strength: 3,
    willpower: 7,
    loreValue: 3,
    keywords: ['Cipher-Shift', 'Ward'],
    shiftCost: 4,
    abilityText: 'Cipher-Shift 4. Ward. Grants +1 Strength to all friendly Imprints on play.',
    loreSnippet: 'Her rings record three centuries of guild alliances.',
    clueTag: 'Clue #16 · Heartwood Ring',
    rarity: 'Rare',
  },
  {
    id: 'verdant_canto_bloom',
    name: 'Chorus of the Wildwood',
    subtitle: 'Botanical Writ',
    house: 'verdant',
    archetype: 'canto',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 0,
    keywords: ['Resonance'],
    cantoEffect: 'lore_surge_2',
    abilityText: 'Writ (Cost 2+ Imprint invokes free). Gain +2 Clues immediately and +1 Clue-Lock charge.',
    loreSnippet: 'Birds and wind join the refrain whenever a lost clue returns home.',
    clueTag: 'Clue #20 · Grove Refrain',
    rarity: 'Uncommon',
  },
  {
    id: 'verdant_relic_seed',
    name: 'Living Amber Acorn',
    subtitle: 'Vault Relic',
    house: 'verdant',
    archetype: 'relic',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 1,
    keywords: ['Clue-Lock'],
    abilityText: 'Relic: On play, gain +1 max Signet Wax and restore 2 Willpower to an ally.',
    loreSnippet: 'Warm to the touch, sprouting tiny golden leaves near hidden locks.',
    clueTag: 'Clue #24 · Seed Key',
    rarity: 'Uncommon',
  },

  // === HOUSE CRIMSON (6) ===
  {
    id: 'crimson_acrobat',
    name: 'Kael, Canyon Runner',
    subtitle: 'Grapple Daredevil',
    house: 'crimson',
    archetype: 'glimmer',
    cost: 3,
    inkable: true,
    strength: 4,
    willpower: 3,
    loreValue: 1,
    keywords: ['Rush', 'Clue-Lock'],
    abilityText: 'Rush (May challenge the same turn played). Clue-Lock: Challenging grants +1 Clue-Lock charge.',
    loreSnippet: 'Swings across red sandstone chasms before rival houses finish reading the map.',
    clueTag: 'Clue #08 · Ruby Arch',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_crimson_1797020932936.jpg',
  },
  {
    id: 'crimson_scout',
    name: 'Zara, Torch Sprinter',
    subtitle: 'Trailblazer',
    house: 'crimson',
    archetype: 'glimmer',
    cost: 1,
    inkable: true,
    strength: 2,
    willpower: 2,
    loreValue: 1,
    keywords: ['Rush'],
    abilityText: 'Rush. Fast opener for aggressive relic runs.',
    loreSnippet: 'First through every canyon doorway, chalking clues on stone walls.',
    clueTag: 'Clue #12 · Chalk Arrow',
    rarity: 'Common',
  },
  {
    id: 'crimson_smith',
    name: 'Garrick, Forge Raider',
    subtitle: 'Vault Breaker',
    house: 'crimson',
    archetype: 'glimmer',
    cost: 4,
    inkable: true,
    strength: 5,
    willpower: 4,
    loreValue: 1,
    keywords: ['Rush'],
    abilityText: 'Rush. Deals fierce challenge damage to exerted Guardians.',
    loreSnippet: 'His brass hammer rings out the exact pitch of ancient vault tumblers.',
    clueTag: 'Clue #17 · Hammer Pitch',
    rarity: 'Uncommon',
  },
  {
    id: 'crimson_captain',
    name: 'Captain Scarlett',
    subtitle: 'Red Gorge Legend',
    house: 'crimson',
    archetype: 'glimmer',
    cost: 5,
    inkable: false,
    strength: 5,
    willpower: 5,
    loreValue: 2,
    keywords: ['Cipher-Shift', 'Rush'],
    shiftCost: 3,
    abilityText: 'Cipher-Shift 3. Rush. On play, deal 2 damage to an opposing Imprint.',
    loreSnippet: 'Collected seven scroll tubes in a single midnight race.',
    clueTag: 'Clue #21 · Scroll Tube',
    rarity: 'Rare',
  },
  {
    id: 'crimson_canto_strike',
    name: 'Drumbeat of the Canyon',
    subtitle: 'Forge Writ',
    house: 'crimson',
    archetype: 'canto',
    cost: 3,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 0,
    keywords: ['Resonance'],
    cantoEffect: 'damage_3',
    abilityText: 'Writ (Cost 3+ Imprint invokes free). Deal 3 damage to target opposing Imprint.',
    loreSnippet: 'Echoes down the red cliffs to signal an expedition breakthrough.',
    clueTag: 'Clue #25 · Canyon Echo',
    rarity: 'Uncommon',
  },
  {
    id: 'crimson_relic_grapple',
    name: 'Brass Sky-Grapple',
    subtitle: 'Vault Relic',
    house: 'crimson',
    archetype: 'relic',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 1,
    keywords: ['Rush'],
    abilityText: 'Relic: On play, give all your Imprints +1 Strength this turn and gain +1 Clue-Lock charge.',
    loreSnippet: 'Forged to latch onto floating island moorings from half a mile away.',
    clueTag: 'Clue #22 · Grapple Hook',
    rarity: 'Common',
  },

  // === HOUSE UMBRA (6) ===
  {
    id: 'umbra_fox',
    name: 'Nyx, Starlight Fox',
    subtitle: 'Weaver of Constellations',
    house: 'umbra',
    archetype: 'glimmer',
    cost: 4,
    inkable: true,
    strength: 2,
    willpower: 4,
    loreValue: 3,
    keywords: ['Ward', 'Evasive', 'Clue-Lock'],
    abilityText: 'Ward. Evasive. Clue-Lock: Questing grants +1 Clue-Lock charge (3 = +2 Clues & Draw 1).',
    loreSnippet: 'Threads violet starlight between forgotten bookshelves to reveal invisible ink.',
    clueTag: 'Clue #13 · Star Thread',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_umbra_1797020932423.jpg',
  },
  {
    id: 'umbra_scribe',
    name: 'Lyra, Cipher Whisperer',
    subtitle: 'Moonlit Scholar',
    house: 'umbra',
    archetype: 'glimmer',
    cost: 2,
    inkable: true,
    strength: 2,
    willpower: 3,
    loreValue: 1,
    keywords: ['Ward'],
    abilityText: 'Ward (Opponents cannot target with Writs).',
    loreSnippet: 'Decodes mirror-writing using silver ink and candlelight.',
    clueTag: 'Clue #23 · Mirror Script',
    rarity: 'Common',
  },
  {
    id: 'umbra_moth',
    name: 'Lunaire Moth',
    subtitle: 'Velvet Lanternwing',
    house: 'umbra',
    archetype: 'glimmer',
    cost: 3,
    inkable: true,
    strength: 2,
    willpower: 3,
    loreValue: 2,
    keywords: ['Evasive'],
    abilityText: 'Evasive. High-Clue silent quester.',
    loreSnippet: 'Its wings shimmer with the map of the 25th Vault.',
    clueTag: 'Clue #19 · Velvet Wing',
    rarity: 'Uncommon',
  },
  {
    id: 'umbra_oracle',
    name: 'Astrid, Vault Oracle',
    subtitle: 'Mistress of Riddles',
    house: 'umbra',
    archetype: 'glimmer',
    cost: 5,
    inkable: false,
    strength: 3,
    willpower: 5,
    loreValue: 3,
    keywords: ['Cipher-Shift', 'Ward'],
    shiftCost: 3,
    abilityText: 'Cipher-Shift 3. Ward. On play, gain +2 Clues and exert an opposing Imprint.',
    loreSnippet: 'Knows the final cipher syllable spoken when the Vaults were sealed.',
    clueTag: 'Clue #24 · Oracle Sigil',
    rarity: 'Rare',
  },
  {
    id: 'umbra_canto_constellation',
    name: 'Nocturne of 25 Stars',
    subtitle: 'Starlight Writ',
    house: 'umbra',
    archetype: 'canto',
    cost: 3,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 0,
    keywords: ['Resonance'],
    cantoEffect: 'exert_enemy',
    abilityText: 'Writ (Cost 3+ Imprint invokes free). Exert target opposing Imprint and gain +1 Clue.',
    loreSnippet: 'Twenty-five notes suspend time for a heartbeat.',
    clueTag: 'Clue #23 · Star Note',
    rarity: 'Uncommon',
  },
  {
    id: 'umbra_relic_prism',
    name: 'Twilight Cipher Prism',
    subtitle: 'Vault Relic',
    house: 'umbra',
    archetype: 'relic',
    cost: 2,
    inkable: true,
    strength: 0,
    willpower: 0,
    loreValue: 1,
    keywords: ['Clue-Lock'],
    abilityText: 'Relic: On play, gain +1 Clue-Lock charge and +1 Clue.',
    loreSnippet: 'Splits moonbeams into five house colors to unlock hidden archive drawers.',
    clueTag: 'Clue #25 · Final Prism',
    rarity: 'Vault Epic',
    artImage: '/src/assets/images/card_art_prism_relic_1797183838696.jpg',
  },
];

export const RELIC_CATALOG: RelicItem[] = [
  {
    id: 'relic_sun_lens',
    name: 'Heliopolis Sun Lens',
    house: 'solis',
    rarity: 'Uncommon',
    description: 'Focuses noon sunlight onto invisible ink parchments.',
    loreOrigin: 'Vault #1 · Egypt Observatory',
  },
  {
    id: 'relic_brass_key',
    name: 'Clockwork Astrolabe Key',
    house: 'lumen',
    rarity: 'Rare',
    description: 'Synchronizes gear-locked doors across the Sky Archipelago.',
    loreOrigin: 'Vault #2 · Cloud Citadel',
  },
  {
    id: 'relic_moss_seal',
    name: 'Verdant Heartwood Seal',
    house: 'verdant',
    rarity: 'Uncommon',
    description: 'A living amber crest that blooms near hidden sanctuaries.',
    loreOrigin: 'Vault #3 · Emerald Canopy',
  },
  {
    id: 'relic_ruby_hook',
    name: 'Canyon Grapple Medallion',
    house: 'crimson',
    rarity: 'Common',
    description: 'Stamped proof of crossing the Red Arch Span.',
    loreOrigin: 'Vault #8 · Red Gorge',
  },
  {
    id: 'relic_star_prism',
    name: 'Starlight Cipher Prism',
    house: 'umbra',
    rarity: 'Vault Epic',
    description: 'Refracts constellation lines into spoken cipher words.',
    loreOrigin: 'Vault #13 · Twilight Library',
  },
  {
    id: 'relic_guild_compass',
    name: 'Dunbar Guild Compass',
    house: 'solis',
    rarity: 'Rare',
    description: 'Links the five inner-circle teammates to a single shared waypoint.',
    loreOrigin: 'Vault #21 · Grand Lodge',
  },
];

// Generate all 25 Clue Vaults for the globe-trotting expedition!
const REGIONS = [
  'Cairo & Nile Observatory',
  'Parisian Catacombs',
  'Kyoto Bamboo Archive',
  'Vienna Clockwork Opera',
  'Andean Cloud Fortress',
  'Venice Sunken Vault',
  'Reykjavik Aurora Spire',
  'Petra Rose Treasury',
  'London Meridian Crypt',
  'Marrakech Brass Souk',
  'Prague Astrolabe Tower',
  'Samarkand Azure Dome',
  'Alexandria Reef Library',
];

const HOUSES_LIST: HouseId[] = ['solis', 'lumen', 'verdant', 'crimson', 'umbra'];

export const EVEN_ARENA_VAULTS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const;
export const COOP_SEAL_VAULTS = [7, 15, 23] as const;
export const PHYSICAL_CARD_VAULTS = [3, 5, 11, 13, 19, 21] as const;

export function getNextSealedEvenVault(cluesFound: string[]): number | null {
  const found = new Set(cluesFound);
  for (const num of EVEN_ARENA_VAULTS) {
    if (!found.has(String(num))) return num;
  }
  return null;
}

const DIGITAL_RIDDLES: Record<
  number,
  { title: string; loreEntry: string; cipherPrompt: string; cipherHash: string }
> = {
  9: {
    title: 'Clue #09: Sky-Bridge Blueprint',
    loreEntry:
      'Archival Log #09 from London Meridian Crypt: Brass suspension cables connect all five floating expedition islands.',
    cipherPrompt: 'Riddle: Enter the first name of the House Lantern Gearwright who drafted the sky-bridges.',
    cipherHash: '35335e0f21518cdee5d4300c930d9edd55018b4e8b8f5b80aac2f1dffdfac6d9',
  },
  17: {
    title: 'Clue #17: Tumbler Resonance',
    loreEntry:
      'Archival Log #17 from Vienna Clockwork Opera: A single hammer strike rings the exact harmonic pitch of ancient vault tumblers.',
    cipherPrompt: 'Riddle: Enter the first name of the House Anvil Forge Raider.',
    cipherHash: '5f66704694938d7fae797d3f7d8cad6f59a321c7f64c4883f45ca7aa386e0dcd',
  },
  25: {
    title: 'Clue #25: The Final Signet Impression',
    loreEntry:
      'Archival Log #25 from Samarkand Azure Dome: Five houses, five symbols, and one molten medium press every seal into the final vault.',
    cipherPrompt: 'Riddle: Name the molten resource (costing 50 per Booster Pack) pressed beneath every Signet ring.',
    cipherHash: '182e4497597fd1be1fba9c30f5453be3a47356ebb5f58fa2cf02b9733e0423d9',
  },
};

const PHYSICAL_CARDS: Record<
  number,
  {
    title: string;
    loreEntry: string;
    cipherPrompt: string;
    cipherHash: string;
    physicalCard: {
      serial: string;
      cardTitle: string;
      visualBadge: string;
      puzzlePrompt: string;
      cipherClue: string;
    };
  }
> = {
  3: {
    title: 'Clue #03: Canopy Root Card',
    loreEntry:
      'Archival Log #03 from Kyoto Bamboo Archive: This vault opens only with the code stamped on physical Puzzle Card #03.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #03 (or open Sample Cards to inspect and print it).',
    cipherHash: 'e9030fa46e6424c1997b0c5e0ada4eec50bbed03caab3d4f2471f9c263d9849c',
    physicalCard: {
      serial: 'CARD #03 · VLT-LEAF',
      cardTitle: 'The Three-Branched Crest',
      visualBadge: '🌿 · 4 · 1 · 7',
      puzzlePrompt:
        'Printed Crest Diagram: Three glowing root rings labeled [4], [1], and [7] sit beneath the 3-letter tree of House Verdant.',
      cipherClue:
        'Combine the 3-letter sacred tree on the House Verdant crest (O-A-K) directly with the three ring numbers in order.',
    },
  },
  5: {
    title: 'Clue #05: Canyon Hammer Card',
    loreEntry:
      'Archival Log #05 from Andean Cloud Fortress: Forged into a collectible foil card distributed at canyon expedition outposts.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #05 (or open Sample Cards to inspect and print it).',
    cipherHash: '44d36124002184d96e1677c24099363ea5dc377807087ac22fb16c13ae3e48d8',
    physicalCard: {
      serial: 'CARD #05 · VLT-FORGE',
      cardTitle: 'Horned Anvil Stamp',
      visualBadge: '⚒ · VIII · II',
      puzzlePrompt:
        'Printed Forge Plate: "Strike true while the ____ glows." Stamped on the anvil horn are Roman numerals VIII and II.',
      cipherClue:
        'Take the 4-letter metal from House Anvil’s motto (I-R-O-N) followed by the two Roman numerals converted to digits (8 and 2).',
    },
  },
  11: {
    title: 'Clue #11: Zenith Sundial Card',
    loreEntry:
      'Archival Log #11 from Prague Astrolabe Tower: A pocket card etched with gold solar hours pointing to the eleventh vault.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #11 (or open Sample Cards to inspect and print it).',
    cipherHash: '9c5ec59f4c98897bd9015952dd98826c93f80b24be71de973ef25081952515cf',
    physicalCard: {
      serial: 'CARD #11 · VLT-ZENITH',
      cardTitle: 'Midnight Sun Dial',
      visualBadge: '✦ · III · VI',
      puzzlePrompt:
        'Printed Sundial Card: "Five points of a ____ shine brightest at hour [3] and hour [6]." Both hours are circled in gold.',
      cipherClue:
        'Join the 4-letter celestial word (S-T-A-R) with the two circled dial hours (3 and 6).',
    },
  },
  13: {
    title: 'Clue #13: Cairn Mirror Card',
    loreEntry:
      'Archival Log #13 from Alexandria Reef Library: Silver ink across three balanced stones reveals a six-character card key.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #13 (or open Sample Cards to inspect and print it).',
    cipherHash: '45d54775fafeb7978ab5fdfaea574c459ecf72a4284f00b6a9855016ce163981',
    physicalCard: {
      serial: 'CARD #13 · VLT-CAIRN',
      cardTitle: 'Twilight Cairn Stones',
      visualBadge: '🪨 · ⚄ · ⚃',
      puzzlePrompt:
        'Printed Mirror Card: "Through evening [M][I][S][T], count the five pips above four stacked stones."',
      cipherClue:
        'Enter the bracketed 4-letter word (M-I-S-T) followed immediately by the two dice pip values (5 and 4).',
    },
  },
  19: {
    title: 'Clue #19: Skyship Rigging Card',
    loreEntry:
      'Archival Log #19 from Reykjavik Aurora Spire: A navigator’s blueprint card marked with wind-foil altitude notches.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #19 (or open Sample Cards to inspect and print it).',
    cipherHash: '6694e6c3df81ecd2e07876898a52217d0c5950cf0f6be6d8e8269e01c60b2054',
    physicalCard: {
      serial: 'CARD #19 · VLT-SKY',
      cardTitle: 'Velvet Lanternwing Card',
      visualBadge: '✈ · ALT 7-3',
      puzzlePrompt:
        'Printed Blueprint Card: Capital letters circled along the sail spar spell W·I·N·G above altitude markers 7 and 3.',
      cipherClue:
        'Combine the four circled letters (W-I-N-G) with the two altitude digits (7 and 3).',
    },
  },
  21: {
    title: 'Clue #21: Grand Lodge Seal Card',
    loreEntry:
      'Archival Log #21 from London Meridian Crypt: A commemorative guild charter card stamped for 150-member expeditions.',
    cipherPrompt: 'Enter the code from your hard-copy Puzzle Card #21 (or open Sample Cards to inspect and print it).',
    cipherHash: '239f626fb7019a936888dca9173c1cc5e6560c2088d9070bec501b050832b3aa',
    physicalCard: {
      serial: 'CARD #21 · VLT-GUILD',
      cardTitle: 'Charter of Twenty-Five',
      visualBadge: '⚑ · XXV',
      puzzlePrompt:
        'Printed Charter Card: "Signet and ____ unlock all XXV Vaults." Two brass wax stamps frame the Roman numeral XXV.',
      cipherClue:
        'Pair the 4-letter companion word to Signet (S-E-A-L) with XXV in digits (25).',
    },
  },
};

const EVEN_ARENA_TITLES: Record<number, { title: string; loreEntry: string }> = {
  2: {
    title: 'Clue #02: Sun-Glyph Skirmish',
    loreEntry:
      'Archival Log #02 from Parisian Catacombs: Only an explorer who proves tactical mastery in the Card Arena breaks the second seal.',
  },
  4: {
    title: 'Clue #04: Brass Bridge Clash',
    loreEntry:
      'Archival Log #04 from Vienna Clockwork Opera: Rival archivists guard the fourth vault across two winning Card Arena rounds.',
  },
  6: {
    title: 'Clue #06: Emerald Canopy Duel',
    loreEntry:
      'Archival Log #06 from Venice Sunken Vault: Channel Signet Wax cleanly across a Best-of-3 series to claim the sixth Vault.',
  },
  8: {
    title: 'Clue #08: Ruby Gorge Gauntlet',
    loreEntry:
      'Archival Log #08 from Petra Rose Treasury: Outpace aggressive challengers to 20 Clues across two victories in three.',
  },
  10: {
    title: 'Clue #10: Meridian Trial',
    loreEntry:
      'Archival Log #10 from Marrakech Brass Souk: Ten vaults down—defeat a rival deck in a Best-of-3 set to open the tenth.',
  },
  12: {
    title: 'Clue #12: Starlight Match',
    loreEntry:
      'Archival Log #12 from Samarkand Azure Dome: Balance Ward defenders and Clue-Lock charges across a three-match duel.',
  },
  14: {
    title: 'Clue #14: Sky-Galleon Bout',
    loreEntry:
      'Archival Log #14 from Cairo & Nile Observatory: Soar past ground Sentinels with Evasive Imprints to win two of three matches.',
  },
  16: {
    title: 'Clue #16: Heartwood Challenge',
    loreEntry:
      'Archival Log #16 from Vienna Clockwork Opera: Prove deck consistency by claiming 2 out of 3 Arena victories.',
  },
  18: {
    title: 'Clue #18: Wind-Hymn Showdown',
    loreEntry:
      'Archival Log #18 from Venice Sunken Vault: Invoke Resonance Writs for zero Wax to sweep your Best-of-3 Arena series.',
  },
  20: {
    title: 'Clue #20: Grove Crown Series',
    loreEntry:
      'Archival Log #20 from Petra Rose Treasury: Twenty vaults mark veteran status—win two of three duels to break this lock.',
  },
  22: {
    title: 'Clue #22: Orrery Championship',
    loreEntry:
      'Archival Log #22 from Marrakech Brass Souk: One step from the summit; prevail in a Best-of-3 Arena series.',
  },
  24: {
    title: 'Clue #24: Oracle’s Final Duel',
    loreEntry:
      'Archival Log #24 from Samarkand Azure Dome: The final even vault yields only to a decisive Best-of-3 Arena triumph.',
  },
};

export const CLUE_VAULTS_25: ClueVault[] = Array.from({ length: 25 }, (_, index) => {
  const num = index + 1;
  const house = HOUSES_LIST[index % 5];
  const region = REGIONS[index % REGIONS.length];

  if (num === 1) {
    return {
      number: 1,
      title: 'Clue #01: The First Sun-Lantern',
      continent: 'Cairo & Nile Observatory',
      house: 'solis',
      cipherPrompt: 'Automatically awarded to every newly sworn Explorer.',
      cipherHash: '8f3d4d09d73c92522c24bb7aa9f22b09c74618df4396b6fc9dab6ab42cd7fe25',
      loreEntry:
        'Five centuries ago, five sibling archivists divided the Master Formula into 25 encrypted Clues scattered across continents.',
      rewardShards: 25,
      rewardCardId: 'solis_falconer',
      unlockMethod: 'starter',
    };
  }

  if (num === 7) {
    return {
      number: 7,
      title: 'Clue #07: The Astrolabe Alignment',
      continent: 'Vienna Clockwork Opera',
      house: 'lumen',
      cipherPrompt: 'Solve Co-op Seal Chamber 01 (Astrolabe Dial) together in Seal Chambers.',
      cipherHash: '46d27380af82d6d618e163346c67dd7bc617d40836551d082e0aa6582b8bc934',
      loreEntry:
        'When all four brass rings align to true zenith, the hidden map drawer beneath the opera stage springs open.',
      rewardShards: 40,
      rewardCardId: 'lumen_owl',
      unlockMethod: 'puzzle',
    };
  }

  if (num === 15) {
    return {
      number: 15,
      title: 'Clue #15: The Alchemical Conduit',
      continent: 'Kyoto Bamboo Archive',
      house: 'verdant',
      cipherPrompt: 'Solve Co-op Seal Chamber 02 (Conduit Grid) together in Seal Chambers.',
      cipherHash: 'cf57d497cf7621aa1e223be8e0370e12b7f6b494c513524493883f70ecff4784',
      loreEntry:
        'Liquid emerald wax flows through bamboo channels only when every explorer turns their stone tile in harmony.',
      rewardShards: 45,
      rewardCardId: 'verdant_stag',
      unlockMethod: 'puzzle',
    };
  }

  if (num === 23) {
    return {
      number: 23,
      title: 'Clue #23: The Chronicle Cryptogram',
      continent: 'Parisian Catacombs',
      house: 'umbra',
      cipherPrompt: 'Solve Co-op Seal Chamber 03 (Starlight Cryptogram) together in Seal Chambers.',
      cipherHash: '8f3d4d09d73c92522c24bb7aa9f22b09c74618df4396b6fc9dab6ab42cd7fe25',
      loreEntry:
        'Carved above the lantern niche: the first House name unlocked the door between starlight and sun.',
      rewardShards: 50,
      rewardCardId: 'umbra_fox',
      unlockMethod: 'puzzle',
    };
  }

  if (num % 2 === 0) {
    const arenaMeta = EVEN_ARENA_TITLES[num];
    return {
      number: num,
      title: arenaMeta.title,
      continent: region,
      house,
      cipherPrompt:
        'Win a Best-of-3 Card Arena series (2 out of 3 matches) to unlock even Vaults sequentially (#02 → #24).',
      cipherHash: 'bc5d67af738c041c07d9375c257ef2dbd5702c3fb9f9198d590a10a80591307d',
      loreEntry: arenaMeta.loreEntry,
      rewardShards: 30 + (num % 6) * 5,
      rewardCardId: CARD_CATALOG[index % CARD_CATALOG.length].id,
      unlockMethod: 'duel',
    };
  }

  const physical = PHYSICAL_CARDS[num];
  if (physical) {
    return {
      number: num,
      title: physical.title,
      continent: region,
      house,
      cipherPrompt: physical.cipherPrompt,
      cipherHash: physical.cipherHash,
      loreEntry: physical.loreEntry,
      rewardShards: 35,
      rewardCardId: CARD_CATALOG[index % CARD_CATALOG.length].id,
      unlockMethod: 'physical-card',
      physicalCard: physical.physicalCard,
    };
  }

  const riddle = DIGITAL_RIDDLES[num];
  return {
    number: num,
    title: riddle.title,
    continent: region,
    house,
    cipherPrompt: riddle.cipherPrompt,
    cipherHash: riddle.cipherHash,
    loreEntry: riddle.loreEntry,
    rewardShards: 25 + (num % 5) * 5,
    rewardCardId: CARD_CATALOG[index % CARD_CATALOG.length].id,
    unlockMethod: 'code',
  };
});

export const STARTER_CARD_COUNTS: Record<string, number> = {
  solis_falconer: 1,
  solis_sentinel: 2,
  solis_apprentice: 2,
  solis_canto_dawn: 1,
  solis_relic_compass: 1,
  lumen_owl: 1,
  lumen_courier: 2,
  lumen_tinkerer: 2,
  lumen_canto_chart: 1,
  verdant_stag: 1,
  verdant_sprout: 2,
  verdant_badger: 2,
  crimson_acrobat: 1,
  crimson_scout: 2,
  crimson_relic_grapple: 1,
  umbra_fox: 1,
  umbra_scribe: 2,
  umbra_moth: 1,
};

export const DEFAULT_STARTER_DECK: string[] = [
  'solis_falconer',
  'solis_sentinel',
  'solis_sentinel',
  'solis_apprentice',
  'solis_apprentice',
  'solis_canto_dawn',
  'solis_relic_compass',
  'lumen_owl',
  'lumen_courier',
  'lumen_courier',
  'lumen_tinkerer',
  'lumen_canto_chart',
  'verdant_stag',
  'verdant_sprout',
  'verdant_sprout',
  'crimson_acrobat',
  'crimson_scout',
  'crimson_relic_grapple',
  'umbra_fox',
  'umbra_scribe',
];

export const RIVAL_BOT_DECK: string[] = [
  'crimson_acrobat',
  'crimson_scout',
  'crimson_scout',
  'crimson_smith',
  'crimson_canto_strike',
  'crimson_relic_grapple',
  'lumen_owl',
  'lumen_courier',
  'lumen_tinkerer',
  'lumen_canto_chart',
  'umbra_fox',
  'umbra_scribe',
  'umbra_moth',
  'umbra_canto_constellation',
  'solis_sentinel',
  'solis_apprentice',
  'verdant_sprout',
  'verdant_badger',
  'verdant_canto_bloom',
  'umbra_relic_prism',
];
