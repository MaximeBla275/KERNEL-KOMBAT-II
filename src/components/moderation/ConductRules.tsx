import { t } from '../../shared/content/i18n';

const RULES = [0, 1, 2, 3, 4];

/** Règles de conduite (docs/MODERATION.md § 8), à l'inscription et dans le menu du monde. */
export function ConductRules() {
  return <div className="text-sm text-slate-200">
    <p className="font-semibold text-amber-200">{t('conduct.intro')}</p>
    <ol className="mt-2 list-decimal space-y-1 pl-5">
      {RULES.map((index) => <li key={index}>{t(`conduct.rules.${index}`)}</li>)}
    </ol>
  </div>;
}
