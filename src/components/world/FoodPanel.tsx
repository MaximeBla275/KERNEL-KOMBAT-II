import { Coffee, Coins, PackageOpen, Sandwich } from 'lucide-react';
import { FOOD, FOOD_ATLAS, foodTile, type FoodId, type FoodInventory } from '../../shared/world/food';
import './FoodPanel.css';

const drinks = ['cafe', 'the', 'eau', 'jus'] as const;
const snacks = ['ramen', 'sandwich', 'pomme', 'beignet'] as const;
const shelves = [
  { title: 'Boissons', icon: Coffee, ids: drinks },
  { title: 'À grignoter', icon: Sandwich, ids: snacks },
];

function FoodIcon({ id }: { id: FoodId }) {
  const [col, row] = foodTile(id);
  return <span aria-hidden="true" className="food-icon" style={{
    backgroundImage: `url(${FOOD_ATLAS})`, backgroundSize: '800% 600%',
    backgroundPosition: `${100*col/7}% ${100*row/5}%`,
  }} />;
}

export function FoodPanel({ inventory, buy, pending = false, notice }: {
  inventory?: FoodInventory; buy?: (item: FoodId) => void; pending?: boolean; notice?: string;
}) {
  if (!inventory) return <p role="status" className="text-sm text-slate-300">{notice || 'Inventaire en cours de chargement…'}</p>;
  const stocked = [...drinks, ...snacks].some(id => inventory.items[id]);
  const FeaturedIcon = buy ? Coffee : PackageOpen;
  return <section aria-label={buy ? 'Produits du comptoir' : 'Nourriture et boissons'} className="food-panel">
    <header className="food-sign">
      <span className="food-stamp" aria-hidden="true"><FeaturedIcon size={22} /></span>
      <div>
        <p className="food-kicker">{buy ? 'Root Café · Campus' : 'Dans ton sac'}</p>
        <h3>{buy ? 'La carte du café' : 'Nourriture et boissons'}</h3>
      </div>
      <span className="food-credits"><Coins size={16} aria-hidden="true" /><strong>{inventory.credits}</strong> crédits</span>
    </header>
    {buy && <p role="status" className="food-notice">{pending ? 'Achat en cours…' : notice || 'Tes achats rejoignent ton inventaire.'}</p>}
    {!stocked && !buy && <div className="food-empty">
      <PackageOpen size={24} aria-hidden="true" />
      <div><strong>Ton sac est vide.</strong><p>Passe au comptoir du Root Café ou explore le Parc des Daemons.</p></div>
    </div>}
    {shelves.map(({title, icon: Icon, ids}) => {
      const visible = buy ? ids : ids.filter(id => inventory.items[id]);
      if (!visible.length) return null;
      return <div key={title} className="food-shelf">
        <h4><Icon size={15} aria-hidden="true" />{title}</h4>
        <ul className="food-grid">
          {visible.map(id => {
            const count = inventory.items[id] ?? 0;
            const canAfford = inventory.credits >= FOOD[id].price;
            return <li key={id} className="food-card">
              <div className="food-tray"><FoodIcon id={id} /></div>
              <strong className="food-name">{FOOD[id].name}</strong>
              {buy ? <>
                {count > 0 && <span className="food-owned">Dans ton sac : {count}</span>}
                <button type="button" className="food-buy"
                  aria-label={`Acheter ${FOOD[id].name} pour ${FOOD[id].price} crédits`}
                  disabled={pending || !canAfford} onClick={() => buy(id)}>
                  <Coins size={14} aria-hidden="true" /> {FOOD[id].price} crédits
                </button>
                {!canAfford && <small className="food-short">Solde insuffisant</small>}
              </> : <span className="food-count" aria-label={`Quantité : ${count}`}>×{count}</span>}
            </li>;
          })}
        </ul>
      </div>;
    })}
  </section>;
}
