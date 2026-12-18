export const FOOD_ATLAS = '/assets/sprites/root-cafe-food.png';
export const STARTING_CREDITS = 25;
export const FOOD_REACH = 68;
export const DELIVERY_REWARD = 6;
export const DELIVERY_PICKUP = 'parc-colis-cafe';
export const DELIVERY_COUNTER = 'cafe-comptoir';
type DeliveryProgress = 'cherche' | 'rapporte' | 'terminee';
const utcDay = (now: number) => Math.floor(now / 86_400_000);
export const CAFE_VENDOR = { name: 'Barista du Root Café', sheet: 'pnj_salon', tag: 'pnj_barista' } as const;
export const FOOD = {
  cafe: { name: 'Café', cell: 0, price: 4 },
  the: { name: 'Thé', cell: 5, price: 4 },
  eau: { name: 'Eau', cell: 12, price: 2 },
  jus: { name: 'Jus d’orange', cell: 14, price: 5 },
  ramen: { name: 'Ramen', cell: 24, price: 9 },
  sandwich: { name: 'Sandwich', cell: 33, price: 6 },
  pomme: { name: 'Pomme', cell: 42, price: 3 },
  beignet: { name: 'Beignet', cell: 47, price: 5 },
} as const;

export type FoodId = keyof typeof FOOD;
export type FoodPoint = { id: string; x: number; y: number } &
  ({ kind: 'comptoir' | 'colis' } | { kind: 'ramassage'; item: FoodId });
export interface FoodInventory {
  credits: number;
  items: Partial<Record<FoodId, number>>;
  claimed: string[];
  delivery?: { day: number; stage: DeliveryProgress };
}

export function isFoodId(v: unknown): v is FoodId {
  return typeof v === 'string' && Object.hasOwn(FOOD, v);
}
export function foodPoint(type: string, x: number, y: number, props: Record<string, unknown>): FoodPoint | null {
  const id = props.foodId;
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,48}$/.test(id) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (type === 'food_delivery' && id === DELIVERY_PICKUP) return { kind: 'colis', id, x, y };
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

export type DeliveryAction = 'accepter-livraison' | 'prendre-colis' | 'rendre-colis';
export type FoodAction = { kind: 'acheter' | 'vendre'; point: string; item: FoodId } | { kind: 'ramasser' | DeliveryAction; point: string };

export function deliveryStage(state: FoodInventory | undefined, now: number): DeliveryProgress | 'disponible' {
  return state?.delivery && state.delivery.day >= utcDay(now) ? state.delivery.stage : 'disponible';
}

export function applyFood(state: FoodInventory, point: FoodPoint, action: FoodAction, now: number): FoodInventory | string {
  if (point.id !== action.point) return 'Objet introuvable.';
  if (action.kind === 'accepter-livraison' || action.kind === 'prendre-colis' || action.kind === 'rendre-colis') {
    const stage = deliveryStage(state, now);
    const day = utcDay(now);
    const counter = point.kind === 'comptoir' && point.id === DELIVERY_COUNTER;
    if (action.kind === 'accepter-livraison' && counter && stage === 'disponible') {
      return { ...state, delivery: { day, stage: 'cherche' } };
    }
    if (action.kind === 'prendre-colis' && point.kind === 'colis' && point.id === DELIVERY_PICKUP && stage === 'cherche') {
      return { ...state, delivery: { day, stage: 'rapporte' } };
    }
    if (action.kind === 'rendre-colis' && counter && stage === 'rapporte') {
      return { ...state, credits: state.credits + DELIVERY_REWARD, delivery: { day, stage: 'terminee' } };
    }
    return 'Cette étape de livraison n’est pas disponible.';
  }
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
