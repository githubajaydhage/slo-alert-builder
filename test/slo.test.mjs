import test from 'node:test';
import assert from 'node:assert/strict';
import { START, budget, detect, problems, rules, ruleTests, span, thin, words } from '../src/slo.mjs';
const near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${a} is not ${b}`);

test('matches the numbers in the SRE Workbook for 99.9% over 30 days', () => {
  const b = budget(START);
  near(b.minutes, 43.2);
  assert.deepEqual(b.alerts.map(a => a.burn), [14.4, 6, 3, 1]);
  assert.deepEqual(b.alerts.map(a => a.threshold), [0.0144, 0.006, 0.003, 0.001]);
});
test('burn rates follow the period', () => { near(budget({ ...START, days: 28 }).alerts[0].burn, 13.44); near(budget({ ...START, days: 90 }).alerts[0].burn, 43.2); });
test('alerts that make no sense for a short period are left out', () => assert.deepEqual(budget({ ...START, days: 7 }).alerts.map(a => a.name), ['Fast', 'Steady']));
test('a full outage pages within minutes, long before the budget is gone', () => {
  const d = detect(START, 1);
  near(d.first, 60 * 0.0144 + 2); near(d.empty, 43.2); assert.ok(d.first < d.empty / 10);
});
test('a small leak opens a ticket and pages nobody', () => { const d = detect(START, 0.005); assert.equal(d.first, Infinity); assert.ok(isFinite(d.any)); assert.equal(detect(START, 0.0005).any, Infinity); });
test('little traffic is noticed', () => { assert.ok(thin({ ...START, rps: 0.01 }).failures < 1); assert.ok(thin(START).failures > 1000); });
test('bad settings are explained', () => {
  assert.deepEqual(problems(START), []);
  for (const wrong of [{ target: 100 }, { target: NaN }, { days: 3 }, { rps: 0 }, { name: 'a b' }, { total: 'sum(x)' }, { bad: '' }]) assert.equal(problems({ ...START, ...wrong }).length, 1, JSON.stringify(wrong));
});
test('the rules use every window once and have no placeholders left', () => {
  const text = rules(START), records = [...text.matchAll(/record: (\S+)/g)].map(m => m[1]);
  assert.equal(records.length, 7); assert.equal(new Set(records).size, 7); assert.equal((text.match(/- alert:/g) || []).length, 4); assert.ok(!text.includes('$window'));
  for (const [, used] of text.matchAll(/(slo:error_ratio:rate\w+)\{/g)) assert.ok(records.includes(used), used);
  assert.match(ruleTests(START), /a full outage pages/);
});
test('times read well', () => { assert.deepEqual([span(5), span(60), span(4320)], ['5m', '1h', '3d']); assert.deepEqual([words(0.5), words(1), words(43.2), words(120), words(2880), words(Infinity)], ['30 seconds', '1 minute', '43 minutes', '2 hours', '2 days', 'never']); });
