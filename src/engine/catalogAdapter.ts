import rawCardsJson from './cards.json';
import type { CardDefinition } from './types';

export const DATA_DRIVEN_CARDS: CardDefinition[] = rawCardsJson as CardDefinition[];

export const ENGINE_CARD_CATALOG: Record<string, CardDefinition> = Object.fromEntries(
  DATA_DRIVEN_CARDS.map((card) => [card.id, card])
);

export function getEngineCardDef(id: string): CardDefinition | undefined {
  return ENGINE_CARD_CATALOG[id];
}
