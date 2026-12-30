import type { Allergen } from '../api/types';

/** Display order and labels for Health Canada's priority food allergens. */
export const ALLERGEN_LABELS: Record<Allergen, string> = {
  MILK: 'Milk',
  EGGS: 'Eggs',
  PEANUTS: 'Peanuts',
  TREE_NUTS: 'Tree nuts',
  SOY: 'Soy',
  WHEAT: 'Wheat & triticale',
  FISH: 'Fish',
  SHELLFISH: 'Crustaceans & molluscs',
  SESAME: 'Sesame',
  MUSTARD: 'Mustard',
  SULPHITES: 'Sulphites',
};

export const ALLERGENS = Object.keys(ALLERGEN_LABELS) as Allergen[];

export function summarizeAllergens(allergens: Allergen[]): string {
  if (allergens.length === 0) return 'No allergens';
  return ALLERGENS.filter((a) => allergens.includes(a))
    .map((a) => ALLERGEN_LABELS[a])
    .join(', ');
}
