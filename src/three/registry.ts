import { CoinModel, BombModel, ChickModel, GemsModel, DiceModel, RocketModel, PlinkoModel, WheelModel, ReelsModel, ChipsModel, ZModel } from './models';
import {
  CardsModel, Cards5Model, Card1Model, RouletteModel, BallsModel, TowerModel, BalloonModel, CrateModel, DartboardModel, Dice3Model, CupsModel, DroneModel, FootballModel, CometModel, RpsModel, TicketModel,
} from './models2';

export const MODELS = {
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
export type ModelKind = keyof typeof MODELS;
