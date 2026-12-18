import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Coffee, Coins, PackageOpen, Sandwich } from 'lucide-react';
import { CAFE_VENDOR, FOOD, FOOD_ATLAS, foodTile, resalePrice, type FoodId, type FoodInventory } from '../../shared/world/food';
import { FoodDelivery } from './FoodDelivery';
import type { DeliveryAction } from '../../shared/world/food';
import './FoodPanel.css';

const drinks = ['cafe', 'the', 'eau', 'jus'] as const;
const snacks = ['ramen', 'sandwich', 'pomme', 'beignet'] as const;
const shelves = [
  { title: 'Boissons', icon: Coffee, ids: drinks },
  { title: 'À grignoter', icon: Sandwich, ids: snacks },
];
type Trade = 'acheter' | 'vendre';

function FoodIcon({ id }: { id: FoodId }) {
  const [col, row] = foodTile(id);
  return <span aria-hidden="true" className="food-icon" style={{
    backgroundImage: `url(${FOOD_ATLAS})`, backgroundSize: '800% 600%',
    backgroundPosition: `${100*col/7}% ${100*row/5}%`,
  }} />;
}

export function FoodPanel({ inventory, trade, deliver, pending = false, notice }: {
  inventory?: FoodInventory; trade?: (kind: Trade, item: FoodId) => void; deliver?: (kind: DeliveryAction) => void; pending?: boolean; notice?: string;
}) {
  const [mode, setMode] = useState<Trade | 'livraison'>('acheter');
  const [recentSale, setRecentSale] = useState<FoodId>();
  if (!inventory) return <p role="status" className="text-sm text-slate-300">{notice || 'Inventaire en cours de chargement…'}</p>;
  const isDelivery = mode === 'livraison' && !!deliver;
  const stocked = [...drinks, ...snacks].some(id => inventory.items[id]);
  const buying = !!trade && mode === 'acheter';
  const FeaturedIcon = trade ? Coffee : PackageOpen;
  return <section aria-label={trade ? 'Produits du comptoir' : 'Nourriture et boissons'} className="food-panel">
    <header className="food-sign">
      <span className="food-stamp" aria-hidden="true"><FeaturedIcon size={22} /></span>
      <div>
        <p className="food-kicker">{trade ? CAFE_VENDOR.name : 'Dans ton sac'}</p>
        <h3>{trade ? 'La carte du café' : 'Nourriture et boissons'}</h3>
      </div>
      <span className="food-credits"><Coins size={16} aria-hidden="true" /><strong>{inventory.credits}</strong> crédits</span>
    </header>
    {trade && <>
      <div className="food-trade" role="group" aria-label="Échanges avec le barista">
        <button type="button" aria-pressed={mode === 'acheter'} onClick={() => setMode('acheter')}>
          <ArrowDownLeft size={17} aria-hidden="true" /> Acheter
        </button>
        <button type="button" aria-pressed={mode === 'vendre'} onClick={() => setMode('vendre')}>
          <ArrowUpRight size={17} aria-hidden="true" /> Vendre
        </button>
        {deliver && <button type="button" aria-pressed={isDelivery} onClick={() => setMode('livraison')}>
          <PackageOpen size={17} aria-hidden="true" /> Livraison
        </button>}
      </div>
      {!isDelivery && <p className="food-hint">{buying ? 'L’achat va directement dans ton sac.' : 'Le barista reprend tes objets à moitié prix, arrondi à l’inférieur.'}</p>}
      <p role="status" className="food-notice">{pending ? 'Échange en cours…' : notice || ''}</p>
    </>}
    {(isDelivery || !trade) && <FoodDelivery inventory={inventory} act={isDelivery ? deliver : undefined} pending={pending} />}
    {!isDelivery && !stocked && !buying && <div className="food-empty">
      <PackageOpen size={24} aria-hidden="true" />
      <div><strong>{trade ? 'Rien à vendre.' : 'Ton sac est vide.'}</strong><p>{trade
        ? 'Ramasse des objets au Parc ou au Parvis, puis rapporte-les ici.'
        : 'Passe au comptoir du Root Café ou explore le Parc des Daemons.'}</p></div>
    </div>}
    {!isDelivery && shelves.map(({title, icon: Icon, ids}) => {
      // En vente, on garde les cases visibles et inactives après le dernier objet
      // d’une pile : le focus clavier ne disparaît pas après un échange.
      const visible = buying ? ids : ids.filter(id => inventory.items[id] || (trade && recentSale === id));
      if (!visible.length) return null;
      return <div key={title} className="food-shelf">
        <h4><Icon size={15} aria-hidden="true" />{title}</h4>
        <ul className="food-grid">
          {visible.map(id => {
            const count = inventory.items[id] ?? 0;
            const price = buying ? FOOD[id].price : resalePrice(id);
            const blocked = buying ? count >= 99 ? 'Sac plein' : inventory.credits < price ? 'Solde insuffisant' : null : !count ? 'Absent du sac' : null;
            const credits = price === 1 ? '1 crédit' : `${price} crédits`;
            return <li key={id} className="food-card">
              <div className="food-tray"><FoodIcon id={id} /></div>
              <strong className="food-name">{FOOD[id].name}</strong>
              {count > 0 && <span className="food-count" aria-label={`Quantité : ${count}`}>×{count}</span>}
              {trade && <>
                <button type="button" className={'food-buy' + (buying ? '' : ' food-sell')}
                  aria-label={`${buying ? 'Acheter' : 'Vendre'} ${FOOD[id].name} pour ${credits}`}
                  aria-disabled={pending || !!blocked} onClick={() => {
                    if (pending || blocked || mode === 'livraison') return;
                    if (mode === 'vendre') setRecentSale(id);
                    trade(mode, id);
                  }}>
                  <Coins size={14} aria-hidden="true" /> {buying ? '' : '+'}{credits}
                </button>
                {blocked && <small className="food-short">{blocked}</small>}
              </>}
            </li>;
          })}
        </ul>
      </div>;
    })}
  </section>;
}
