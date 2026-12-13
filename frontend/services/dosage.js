/**
 * Prescribed-dose validation: the browser copy of backend/app/core/dosage.py. Change both.
 * The dose is text and is saved exactly as typed; it never drives pharmacy quantities.
 */
const DOSE_UNITS = new Set(
  `tablet tablets tab tabs capsule capsules cap caps ml millilitre millilitres milliliter milliliters l
  g gm gms gram grams mg mcg µg microgram micrograms iu unit units u drop drops gtt puff puffs spray sprays
  sachet sachets tsp teaspoon teaspoons tbsp tablespoon tablespoons amp amps ampoule ampoules vial vials
  injection injections inj application applications patch patches suppository suppositories pessary pessaries
  scoop scoops lozenge lozenges respule respules nebule nebules fingertip fingertips cm %`.split(/\s+/)
);

const GLYPHS = '½¼¾⅓⅔⅛';
const AMOUNT = `(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\s?[${GLYPHS}]|\\d+(?:\\.\\d+)?|\\.\\d+)`;
const DOSE = new RegExp(`^(${AMOUNT})(?:\\s*(?:-|–|to\\b)\\s*(${AMOUNT}))?\\s*(.*)$`, 'i');
const HAS_AMOUNT = new RegExp(`[0-9${GLYPHS}]`);
const UNIT = /^(%|[A-Za-zµ]+)/;

function isPositive(amount) {
  if ([...GLYPHS].some((g) => amount.includes(g))) return true;
  if (amount.includes('/')) {
    const parts = amount.split(/\s+/);
    const [numerator, denominator] = parts[parts.length - 1].split('/').map(Number);
    return denominator > 0 && (numerator > 0 || (parts.length > 1 && Number(parts[0]) > 0));
  }
  return Number(amount) > 0;
}

/** Why `value` is not an acceptable dose, or null when it is. */
export function dosageError(value) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  if (!text) return null;
  if (text[0] === '-' || text[0] === '−') return 'a dose cannot be negative';
  if (!HAS_AMOUNT.test(text)) return null;
  const match = text.match(DOSE);
  if (!match) return 'start with the amount, e.g. 0.5 tablet or 5 ml';
  const [, first, second, rest] = match;
  if (!isPositive(first) || (second && !isPositive(second))) return 'the amount must be more than zero';
  if (rest) {
    const unit = rest.match(UNIT);
    if (!unit) return 'that amount is not a valid number';
    if (!DOSE_UNITS.has(unit[1].toLowerCase())) return `'${unit[1]}' is not a supported dosage unit`;
  }
  return null;
}
