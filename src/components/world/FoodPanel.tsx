import { FOOD, FOOD_ATLAS, foodTile, type FoodId, type FoodInventory } from '../../shared/world/food';
import { hudButton } from './WorldHud';

const items = Object.keys(FOOD) as FoodId[];

function FoodIcon({ id }: { id: FoodId }) {
  const [col, row] = foodTile(id);
  return <span aria-hidden="true" className="block h-12 w-12 shrink-0 [image-rendering:pixelated]" style={{
    backgroundImage: `url(${FOOD_ATLAS})`, backgroundSize: '800% 600%',
    backgroundPosition: `${100*col/7}% ${100*row/5}%`,
  }} />;
}

export function FoodPanel({ inventory, buy, pending = false }: {
  inventory?: FoodInventory; buy?: (item: FoodId) => void; pending?: boolean;
}) {
  if (!inventory) return <p className="text-sm text-slate-400">Inventaire en cours de chargement…</p>;
  const visible = buy ? items : items.filter(k => inventory.items[k]);
  return <section aria-label={buy ? 'Produits du comptoir' : 'Nourriture et boissons'} className="space-y-3">
    <h3 className="font-semibold text-amber-200">{buy ? 'Au menu' : 'Nourriture et boissons'}</h3>
    <p className="text-sm text-amber-100">{inventory.credits} crédits du jeu</p>
    {!visible.length && <p className="text-sm text-slate-400">Rien à manger pour l’instant. Passe au comptoir du Root Café ou explore le Parc des Daemons.</p>}
    <ul className="grid gap-2 sm:grid-cols-2">
      {visible.map(id => <li key={id} className="flex items-center gap-2 rounded border border-slate-700 bg-slate-950/60 p-2 text-sm">
        <FoodIcon id={id} />
        <span className="flex-1">{FOOD[id].name}{!buy && <span className="ml-1 text-slate-300">×{inventory.items[id]}</span>}</span>
        {buy && <button type="button" className={hudButton + ' disabled:opacity-50'}
          aria-label={`Acheter ${FOOD[id].name} pour ${FOOD[id].price} crédits`}
          disabled={pending || inventory.credits < FOOD[id].price} onClick={() => buy(id)}>{FOOD[id].price} crédits</button>}
      </li>)}
    </ul>
  </section>;
}
