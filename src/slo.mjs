// Error budgets and multi-window burn-rate alerts, as described in Google's SRE Workbook, chapter 5.
const HOUR = 60;
// Each alert fires when `share` of the whole budget is gone within `long`, and is still going within `short`
export const ALERTS = [
  { name: 'Fast', severity: 'page', share: 0.02, long: 1 * HOUR, short: 5, wait: '2m' },
  { name: 'Steady', severity: 'page', share: 0.05, long: 6 * HOUR, short: 30, wait: '15m' },
  { name: 'Slow', severity: 'ticket', share: 0.10, long: 24 * HOUR, short: 120, wait: '1h' },
  { name: 'Creeping', severity: 'ticket', share: 0.10, long: 72 * HOUR, short: 360, wait: '3h' },
];
export const span = m => m % 1440 === 0 ? `${m / 1440}d` : m % 60 === 0 ? `${m / 60}h` : `${m}m`;
export const words = m => { if (!isFinite(m)) return 'never'; if (m < 1) return `${Math.max(1, Math.round(m * 60))} seconds`; const [n, u] = m < 90 ? [m, 'minute'] : m < 2880 ? [m / 60, 'hour'] : [m / 1440, 'day']; const r = n < 10 ? Math.round(n * 10) / 10 : Math.round(n); return `${r} ${u}${r === 1 ? '' : 's'}`; };
const tidy = n => +n.toPrecision(6);

export function problems({ name, target, days, rps, total, bad }) {
  const out = [];
  if (!/^[a-z][a-z0-9_-]*$/i.test(name || '')) out.push('Give the service a name of letters, digits, - or _.');
  if (!(target >= 50 && target < 100)) out.push('The target must be at least 50% and below 100%. A target of 100% leaves no room for any change.');
  if (!(days >= 7 && days <= 90)) out.push('Choose a period between 7 and 90 days.');
  if (rps !== undefined && !(rps > 0)) out.push('Traffic must be more than zero.');
  for (const [k, q] of [['total', total], ['failed', bad]]) if (!q?.includes('[$window]')) out.push(`The query for ${k} requests must contain [$window].`);
  return out;
}
export function budget({ target, days, rps }) {
  const ratio = tidy(1 - target / 100), minutes = days * 1440;
  const alerts = ALERTS.map(a => { const burn = tidy(a.share * minutes / a.long); return { ...a, burn, threshold: tidy(burn * ratio) }; }).filter(a => a.burn >= 1 && a.long < minutes);
  return { ratio, minutes: minutes * ratio, requests: rps ? rps * minutes * 60 * ratio : null, alerts };
}
// Minutes until an alert fires when `failing` (0 to 1) of all requests start to fail. The windows start clean.
export function detect(slo, failing) {
  const b = budget(slo);
  const alerts = b.alerts.map(a => ({ name: a.name, severity: a.severity, after: failing > a.threshold ? a.long * a.threshold / failing + parseDuration(a.wait) : Infinity }));
  return { alerts, first: Math.min(...alerts.filter(a => a.severity === 'page').map(a => a.after)), any: Math.min(...alerts.map(a => a.after)), empty: slo.days * 1440 * b.ratio / failing };
}
const parseDuration = d => parseInt(d) * (d.endsWith('h') ? 60 : 1);
// With little traffic a single failed request can trip an alert. Returns the requests in the shortest paging window that matter.
export function thin(slo) { const b = budget(slo), a = b.alerts[0]; return a && slo.rps ? { requests: slo.rps * a.long * 60, failures: slo.rps * a.long * 60 * a.threshold } : null; }

const q = s => `'${s.replace(/'/g, "''")}'`;
export function rules(slo) {
  const { name, target } = slo, b = budget(slo), id = name.replace(/-/g, '_'), label = `{service="${name}"}`;
  const windows = [...new Set(b.alerts.flatMap(a => [a.short, a.long]))].sort((x, y) => x - y);
  const expr = w => `(${slo.bad.replaceAll('$window', span(w))}) / (${slo.total.replaceAll('$window', span(w))})`;
  const lines = [`# Made with https://githubajaydhage.github.io/slo-alert-builder/`, `# ${name}: ${target}% of requests succeed over ${slo.days} days`, 'groups:', `  - name: slo_${id}_ratios`, '    interval: 30s', '    rules:'];
  for (const w of windows) lines.push(`      - record: slo:error_ratio:rate${span(w)}`, `        expr: ${q(expr(w))}`, '        labels:', `          service: ${name}`);
  lines.push(`  - name: slo_${id}_alerts`, '    rules:');
  for (const a of b.alerts) lines.push(`      - alert: ErrorBudgetBurn${a.name}`, `        expr: ${q(`slo:error_ratio:rate${span(a.long)}${label} > ${a.threshold} and slo:error_ratio:rate${span(a.short)}${label} > ${a.threshold}`)}`, `        for: ${a.wait}`, '        labels:', `          severity: ${a.severity}`, `          service: ${name}`, '        annotations:',
    `          summary: ${q(`${name} is using its error budget ${a.burn} times too fast`)}`, `          description: ${q(`{{ $value | humanizePercentage }} of requests failed over the last ${span(a.long)}. At this pace the budget of ${slo.days} days is gone in ${words(slo.days * 1440 / a.burn)}.`)}`);
  return lines.join('\n') + '\n';
}
// A promtool unit test for the rules above: healthy traffic stays silent, an outage pages.
export function ruleTests(slo, file = 'rules.yaml', series = ['http_requests_total{job="api",code="200"}', 'http_requests_total{job="api",code="500"}']) {
  const first = budget(slo).alerts[0], at = first.long;
  return `rule_files: [${file}]\nevaluation_interval: 1m\ntests:\n  - name: healthy traffic is silent\n    interval: 1m\n    input_series:\n      - series: ${q(series[0])}\n        values: 0+6000x${at + 10}\n      - series: ${q(series[1])}\n        values: 0+0x${at + 10}\n    alert_rule_test:\n      - eval_time: ${at}m\n        alertname: ErrorBudgetBurn${first.name}\n        exp_alerts: []\n  - name: a full outage pages\n    interval: 1m\n    input_series:\n      - series: ${q(series[0])}\n        values: 0+0x${at + 10}\n      - series: ${q(series[1])}\n        values: 0+6000x${at + 10}\n    alert_rule_test:\n      - eval_time: ${at}m\n        alertname: ErrorBudgetBurn${first.name}\n        exp_alerts:\n          - exp_labels: { severity: ${first.severity}, service: ${slo.name} }\n            exp_annotations:\n              summary: ${q(`${slo.name} is using its error budget ${first.burn} times too fast`)}\n              description: ${q(`100% of requests failed over the last ${span(first.long)}. At this pace the budget of ${slo.days} days is gone in ${words(slo.days * 1440 / first.burn)}.`)}\n`;
}
export const START = { name: 'checkout', target: 99.9, days: 30, rps: 50, total: 'sum(rate(http_requests_total{job="api"}[$window]))', bad: 'sum(rate(http_requests_total{job="api",code=~"5.."}[$window]))' };
