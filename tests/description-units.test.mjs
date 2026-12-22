import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const window = { App: {} };
runInNewContext(readFileSync(new URL('../js/units.js', import.meta.url), 'utf8'), { window });
const units = window.App.Units;
const present = (text, system = 'metric', context = text) => units.descriptionTokens(text, context).map((part) => typeof part === 'string' ? part : units.descriptionValue(part, system)).join('');

test('medidas descritivas usam as equivalências práticas e os quadrados de D&D', () => {
  for (const [original, metric, imperial] of [
    ['30 feet', '9 m (6)', '30 pés (6)'],
    ['20/60 feet', '6/18 m (4/12)', '20/60 pés (4/12)'],
    ['7 feet', '2,1 m (1,4)', '7 pés (1,4)'],
    ['10 pounds', '5 kg', '10 lb'],
    ['2 mph', '3 km/h', '2 mph'],
    ['1 pint', '500 ml', '1 pinta'],
    ['½ fluid ounce', '15 ml', '0,5 onças fluidas'],
    ['64 cubic feet', '1,7 m³', '64 pés³'],
    ['1,000 square feet', '90 m²', '1.000 pés²'],
    ['2–4 feet', '0,6–1,2 m (0,4–0,8)', '2–4 pés (0,4–0,8)'],
    ['1 1/2 gallons', '6 L', '1,5 galões'],
    ['2 gallons per minute', '8 L/min', '2 galões/min'],
    ['10-foot-radius', '3 m (2)-radius', '10 pés (2)-radius'],
  ]) {
    assert.equal(present(original), metric, original);
    assert.equal(present(original, 'imperial'), imperial, original);
  }
});

test('medidas ambíguas, dados de jogo e textos já convertidos são reconhecidos com contexto', () => {
  for (const literal of ['1 in 6 chance', '2d6+3', '9 m', '30 pés', '4 ounces', '1 hour', '100 GP', '2 tons']) assert.equal(present(literal), literal);
  assert.equal(present('4 ounces', 'metric', 'Basic Poison'), '120 ml');
  assert.equal(present('4 ounces', 'metric', 'weight of liquid'), '0,1 kg');
  assert.equal(present('30 ft. The effect ends.'), '9 m (6). The effect ends.');
  const heading = units.descriptionHeading('Distance (feet)');
  assert.equal(units.descriptionValue(units.descriptionCell('30', heading), 'metric'), '9 m (6)');
  for (const header of ['Bonus within 30 feet', 'd100', 'Cargo (tons)']) assert.equal(units.descriptionHeading(header), null);
  assert.equal(units.descriptionCell('2d6+3', heading), null);
});
