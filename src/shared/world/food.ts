import { isRouteMonster, type RouteMonster } from './hunt';

export const FOOD_ATLAS = '/assets/sprites/root-cafe-food.png';
export const STARTING_CREDITS = 25;
export const FOOD_REACH = 68;
export const RPG_MAX_HP = 52;
export const RPG_RECOVERY_HP = 12;
export const CAFE_VENDOR = { name: 'Barista du Root Café', sheet: 'pnj_salon', tag: 'pnj_barista' } as const;
export const FOOD = {
  cafe: { name: 'Café', cell: 0, price: 4, heal: 5 },
  the: { name: 'Thé', cell: 5, price: 4, heal: 7 },
  eau: { name: 'Eau', cell: 12, price: 2, heal: 6 },
  jus: { name: 'Jus d’orange', cell: 14, price: 5, heal: 10 },
  ramen: { name: 'Ramen', cell: 24, price: 9, heal: 28 },
  sandwich: { name: 'Sandwich', cell: 33, price: 6, heal: 18 },
  pomme: { name: 'Pomme', cell: 42, price: 3, heal: 12 },
  beignet: { name: 'Beignet', cell: 47, price: 5, heal: 14 },
} as const;

export type FoodId = keyof typeof FOOD;
export type FoodPoint = { id: string; x: number; y: number } &
  ({ kind: 'comptoir' } | { kind: 'ramassage'; item: FoodId } | { kind: 'monstre'; monster: RouteMonster });
export interface FoodInventory {
  credits: number;
  items: Partial<Record<FoodId, number>>;
  claimed: string[];
  /** Vie RPG persistante ; les anciens comptes sans champ démarrent à 52 PV. */
  hp?: number;
}

export function isFoodId(v: unknown): v is FoodId {
  return typeof v === 'string' && Object.hasOwn(FOOD, v);
}
export function foodPoint(type: string, x: number, y: number, props: Record<string, unknown>): FoodPoint | null {
  const id = props.foodId;
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,48}$/.test(id) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (type === 'route_monster' && isRouteMonster(props.monster)) return { kind: 'monstre', id, x, y, monster: props.monster };
  if (type === 'food_shop') return { kind: 'comptoir', id, x, y };
  const item = props.item;
  if (type === 'food_pickup' && isFoodId(item)) return { kind: 'ramassage', id, item, x, y };
  return null;
}
export function nearFood(a: { x: number; y: number }, b: FoodPoint): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= FOOD_REACH;
}
export function foodTile(item: FoodId): [number, number] {
  const cell = FOOD[item].cell;
  return [cell % 8, Math.floor(cell / 8)];
}
export function startFood(): FoodInventory {
  return { credits: STARTING_CREDITS, items: {}, claimed: [] };
}

export function resalePrice(id: FoodId): number { return Math.floor(FOOD[id].price / 2); }

export type FoodTradeAction = { kind: 'acheter' | 'vendre'; point: string; item: FoodId } | { kind: 'ramasser'; point: string };
export type FoodAction = FoodTradeAction | { kind: 'consommer'; item: FoodId };
export function rpgHp(state: FoodInventory): number {
  return typeof state.hp === 'number' && Number.isFinite(state.hp) ? Math.min(RPG_MAX_HP, Math.max(1, Math.round(state.hp))) : RPG_MAX_HP;
}
export function withRpgHp(state: FoodInventory, hp: number): FoodInventory {
  const { hp: _previous, ...rest } = state;
  const next = Math.min(RPG_MAX_HP, Math.max(1, Math.round(hp)));
  return next === RPG_MAX_HP ? rest : { ...rest, hp: next };
}
export function consumeFood(state: FoodInventory, item: FoodId): FoodInventory | string {
  if ((state.items[item] ?? 0) < 1) return 'Tu n’as pas cet objet.';
  const hp = rpgHp(state);
  if (hp >= RPG_MAX_HP) return 'Tes points de vie sont déjà au maximum.';
  const items = { ...state.items };
  if (items[item] === 1) delete items[item]; else items[item] = (items[item] ?? 1) - 1;
  return withRpgHp({ ...state, items }, hp + FOOD[item].heal);
}
export function applyFood(state: FoodInventory, point: FoodPoint, action: FoodTradeAction): FoodInventory | string {
  if (point.id !== action.point) return 'Objet introuvable.';
  if (action.kind === 'vendre') {
    if (point.kind !== 'comptoir') return 'Vends tes objets au comptoir.';
    const count = state.items[action.item] ?? 0;
    if (count < 1) return 'Tu n’as pas cet objet.';
    const items = { ...state.items };
    if (count === 1) delete items[action.item];
    else items[action.item] = count - 1;
    return { ...state, credits: state.credits + resalePrice(action.item), items };
  }
  let item: FoodId;
  let credits = state.credits;
  let claimed = state.claimed;
  if (action.kind === 'acheter' && point.kind === 'comptoir') {
    item = action.item;
    if (credits < FOOD[item].price) return 'Pas assez de crédits.';
    credits -= FOOD[item].price;
  } else if (action.kind === 'ramasser' && point.kind === 'ramassage') {
    item = point.item;
    if (claimed.includes(point.id)) return 'Tu as déjà ramassé cet objet.';
    claimed = [...claimed, point.id];
  } else {
    return 'Action impossible ici.';
  }
  const count = state.items[item] ?? 0;
  if (count >= 99) return 'Inventaire plein pour cet objet.';
  return { ...state, credits, claimed, items: { ...state.items, [item]: count + 1 } };
}
