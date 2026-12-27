// Engine V2 — Declarative Card & Scenario DSL (`defineCard`, `defineScenario`, `CardRegistry`, `Effects`)

import { CardRegistryView } from './state';
import {
  AtomicIntent,
  CardCode,
  CardDefinition,
  EntityId,
  GameState,
  LastingDuration,
  ScenarioDefinition,
  SeatId,
  StatModification,
  ZoneId,
} from './types';

/** Identity helper providing full TypeScript strict type-inference & IntelliSense for card definitions. */
export function defineCard(definition: CardDefinition): CardDefinition {
  return definition;
}

/** Identity helper providing full TypeScript strict type-inference & IntelliSense for scenario definitions. */
export function defineScenario(definition: ScenarioDefinition): ScenarioDefinition {
  return definition;
}

/** Isolated, modular Registry of `CardDefinition`s and `ScenarioDefinition`s (zero global game state). */
export class CardRegistry implements CardRegistryView {
  private readonly cards = new Map<CardCode, CardDefinition>();
  private readonly scenarios = new Map<string, ScenarioDefinition>();

  public registerCard(card: CardDefinition): this {
    this.cards.set(card.code, card);
    return this;
  }

  public registerCards(cards: readonly CardDefinition[]): this {
    for (const c of cards) {
      this.cards.set(c.code, c);
    }
    return this;
  }

  public registerScenario(scenario: ScenarioDefinition): this {
    this.scenarios.set(scenario.code, scenario);
    return this;
  }

  public getCard(code: CardCode): CardDefinition | undefined {
    return this.cards.get(code);
  }

  public getScenario(code: string): ScenarioDefinition | undefined {
    return this.scenarios.get(code);
  }

  public get size(): number {
    return this.cards.size;
  }

  public listCodes(): CardCode[] {
    return [...this.cards.keys()];
  }
}

/** Concise declarative builders for `AtomicIntent`s used inside card & scenario scripts. */
export const Effects = {
  dealDamage(targetId: EntityId, amount: number, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'DEAL_DAMAGE', targetId, amount, origin };
  },
  healDamage(targetId: EntityId, amount: number, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'HEAL_DAMAGE', targetId, amount, origin };
  },
  placeProgress(targetId: EntityId, amount: number, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'PLACE_PROGRESS', targetId, amount, origin };
  },
  changeThreat(seat: SeatId, delta: number, origin: 'player' | 'encounter' = 'encounter'): AtomicIntent {
    return { type: 'CHANGE_THREAT', seat, delta, origin };
  },
  moveEntity(entityId: EntityId, to: ZoneId, origin: 'player' | 'encounter' | 'framework' = 'framework'): AtomicIntent {
    return { type: 'MOVE_ENTITY', entityId, to, origin };
  },
  attach(attachmentId: EntityId, hostId: EntityId, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'ATTACH_ENTITY', attachmentId, hostId, origin };
  },
  attachToDial(attachmentId: EntityId, seat: SeatId): AtomicIntent {
    return { type: 'ATTACH_TO_DIAL', attachmentId, seat, origin: 'player' };
  },
  ready(entityId: EntityId, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'READY_ENTITY', entityId, origin };
  },
  exhaust(entityId: EntityId, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'EXHAUST_ENTITY', entityId, origin };
  },
  addResources(entityId: EntityId, amount: number, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'ADD_RESOURCES', entityId, amount, origin };
  },
  drawCards(seat: SeatId, count: number, origin: 'player' | 'encounter' = 'player'): AtomicIntent {
    return { type: 'DRAW_CARDS', seat, count, origin };
  },
  engageEnemy(enemyId: EntityId, seat: SeatId, origin: 'player' | 'encounter' = 'encounter'): AtomicIntent {
    return { type: 'ENGAGE_ENEMY', enemyId, seat, origin };
  },
  commitToQuest(entityId: EntityId, seat: SeatId): AtomicIntent {
    return { type: 'COMMIT_CHARACTER', entityId, seat, origin: 'player' };
  },
  lastingEffect(
    label: string,
    duration: LastingDuration,
    modification: StatModification,
    targets: { readonly entityIds?: readonly EntityId[]; readonly seats?: readonly SeatId[] },
    sourceEntityId?: EntityId | null
  ): AtomicIntent {
    return {
      type: 'APPLY_LASTING_EFFECT',
      label,
      duration,
      targetEntityIds: targets.entityIds,
      targetSeats: targets.seats,
      modification,
      sourceEntityId: sourceEntityId ?? null,
      origin: 'framework',
    };
  },
  /**
   * Executes a resolution block while temporarily blanking the printed text box of `blankedIds`
   * (e.g. *The Company Divided* removing Ring-bearer & *The One Ring* without triggering instant defeat!).
   */
  withTemporaryTextBlanking(
    state: GameState,
    blankedIds: readonly EntityId[],
    innerIntents: readonly AtomicIntent[]
  ): AtomicIntent[] {
    const effectId = state.nextEffectId++;
    state.lastingEffects.push({
      id: effectId,
      sourceEntityId: null,
      sourceCode: null,
      label: 'Temporary Text Blanking (While Resolving)',
      duration: 'WhileResolving',
      targetEntityIds: [...blankedIds],
      modification: { blankPrintedText: true },
    });
    // Push cleanup frame below inner intents when enqueued, or return inner intents while active
    state.continuationStack.push({ kind: 'CLEAR_WHILE_RESOLVING', effectId });
    return [...innerIntents];
  },
} as const;
