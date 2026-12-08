import { CoinModel, BombModel, ChickModel, GemsModel, DiceModel, RocketModel, PlinkoModel, WheelModel, ReelsModel, ChipsModel, ZModel } from './models';
import {
  CardsModel, Cards5Model, Card1Model, RouletteModel, BallsModel, TowerModel, BalloonModel, CrateModel, DartboardModel, Dice3Model, CupsModel, DroneModel, FootballModel, CometModel, RpsModel, TicketModel,
} from './models2';

const BASE = {
  coinflip: CoinModel,
  mines: BombModel,
  crossing: ChickModel,
  diamonds: GemsModel,
  dice: DiceModel,
  limbo: RocketModel,
  plinko: PlinkoModel,
  wheel: WheelModel,
  slots: ReelsModel,
  chips: ChipsModel,
  z: ZModel,
  cards: CardsModel,
  cards5: Cards5Model,
  card1: Card1Model,
  roulette: RouletteModel,
  balls: BallsModel,
  tower: TowerModel,
  balloon: BalloonModel,
  crate: CrateModel,
  dartboard: DartboardModel,
  dice3: Dice3Model,
  cups: CupsModel,
  drone: DroneModel,
  football: FootballModel,
  comet: CometModel,
  rps: RpsModel,
  ticket: TicketModel,
} as const;

type ModelComponent = (typeof BASE)[keyof typeof BASE];

/** Models that live in their own files: src/three/models/<game-id>.tsx (default export, same props as the base models). */
const extraModules = import.meta.glob('./models/*.tsx', { eager: true }) as Record<string, { default: ModelComponent }>;
const EXTRA: Record<string, ModelComponent> = Object.fromEntries(
  Object.entries(extraModules).map(([file, m]) => [file.slice('./models/'.length, -'.tsx'.length), m.default]),
);

/** Until a game ships its own model it borrows the closest existing one. */
const FALLBACK: Record<string, keyof typeof BASE> = {
  threecard: 'cards', holdem: 'cards', war: 'card1', reddog: 'card1', andarbahar: 'cards', deuces: 'cards5',
  craps: 'dice3', moneywheel: 'wheel', luckyseven: 'dice', bingo: 'balls', dicepoker: 'dice3',
  oracle: 'card1', booster: 'cards5', glide: 'limbo', vault: 'tower', hoops: 'football', bowling: 'balls', deepcast: 'comet',
};

export type ModelKind = string;
export const MODELS: Record<string, ModelComponent> = { ...BASE, ...EXTRA };
export const modelFor = (kind: ModelKind): ModelComponent => MODELS[kind] ?? BASE[FALLBACK[kind] ?? 'chips'];
