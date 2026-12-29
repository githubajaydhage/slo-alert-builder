// npm run rules: writes rules and their promtool tests for several targets to out/, so CI can check them with Prometheus itself
import { mkdirSync, writeFileSync } from 'node:fs';
import { START, ruleTests, rules } from '../src/slo.mjs';
mkdirSync('out', { recursive: true });
for (const [target, days] of [[99, 30], [99.9, 30], [99.95, 28], [99.99, 90], [95, 7]]) {
  const slo = { ...START, target, days }, file = `rules-${target}-${days}d.yaml`;
  writeFileSync(`out/${file}`, rules(slo)); writeFileSync(`out/test-${target}-${days}d.yaml`, ruleTests(slo, file));
}
console.log('Wrote out/');
