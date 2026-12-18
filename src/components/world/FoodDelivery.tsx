import { Check, Coins, MapPin, Package, Store } from 'lucide-react';
import { DELIVERY_REWARD, deliveryStage, type DeliveryAction, type FoodInventory } from '../../shared/world/food';

export function FoodDelivery({ inventory, act, pending = false }: {
  inventory: FoodInventory; act?: (kind: DeliveryAction) => void; pending?: boolean;
}) {
  const stage = deliveryStage(inventory, Date.now());
  if (!act && (stage === 'disponible' || stage === 'terminee')) return null;
  const steps = [
    { icon: Store, label: 'Accepte au Root Café' },
    { icon: MapPin, label: 'Récupère le colis dans l’allée nord du Parc' },
    { icon: Package, label: 'Rapporte-le au barista' },
  ];
  const current = stage === 'disponible' ? 0 : stage === 'cherche' ? 1 : stage === 'rapporte' ? 2 : 3;
  return <section className="food-mission" aria-label="Livraison du jour">
    <header>
      <Package size={19} aria-hidden="true" />
      <h4>Livraison du jour</h4>
      <span className="food-credits"><Coins size={15} aria-hidden="true" /> +{DELIVERY_REWARD} crédits</span>
    </header>
    <ol>{steps.map(({ icon: Icon, label }, i) => <li key={label} aria-current={i === current ? 'step' : undefined}>
      {i < current ? <Check size={17} aria-label="Fait" /> : <Icon size={17} aria-hidden="true" />}{label}
    </li>)}</ol>
    {act && stage === 'disponible' && <button type="button" className="food-buy" aria-disabled={pending}
      onClick={() => { if (!pending) act('accepter-livraison'); }}>Accepter la livraison</button>}
    {act && stage === 'rapporte' && <button type="button" className="food-buy" aria-disabled={pending}
      onClick={() => { if (!pending) act('rendre-colis'); }}>Remettre le colis</button>}
    {stage === 'terminee' && <p className="food-hint">Livraison terminée. Une nouvelle mission sera disponible au prochain jour UTC.</p>}
  </section>;
}
