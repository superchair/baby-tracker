import type { Allergen, SolidsDetails } from '../api/types';
import { ALLERGENS, ALLERGEN_LABELS } from '../utils/allergens';

/** Description and allergen inputs, shared by the logging and edit forms. */
export function SolidsFields({
  value,
  onChange,
}: {
  value: SolidsDetails;
  onChange: (value: SolidsDetails) => void;
}) {
  function toggle(allergen: Allergen) {
    const allergens = value.allergens.includes(allergen)
      ? value.allergens.filter((a) => a !== allergen)
      : [...value.allergens, allergen];
    onChange({ ...value, allergens });
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm text-slate-600">
        What was it?
        <input
          type="text"
          maxLength={200}
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder="e.g. Oatmeal with banana"
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base"
        />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm text-slate-600">Allergens it contained</legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((allergen) => {
            const selected = value.allergens.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(allergen)}
                className={`rounded-full px-3 py-2 text-sm font-medium ${
                  selected ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {ALLERGEN_LABELS[allergen]}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
