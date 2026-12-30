// The parts, the steps and the setup that arch.mjs shows
export default {
 "lead": "You say how reliable a service has to be. The page turns that into a budget, four alerts and a test, and Prometheus itself checks the result with every change to the code.",
 "parts": {
  "link": {
   "at": "1 1",
   "name": "The address",
   "what": "Your settings are in the address of the page. Share it, and others see the same numbers.",
   "code": {
    "file": "web/app.mjs",
    "line": 3,
    "lines": 1,
    "text": "const given = new URLSearchParams(location.search); let tab = 'rules', slo;"
   }
  },
  "delay": {
   "at": "3 1",
   "name": "How soon you know",
   "what": "Calculates when each alert would reach you, for a full outage and for a slow leak. So you can judge the alerts before you trust them.",
   "code": {
    "file": "src/slo.mjs",
    "line": 29,
    "lines": 5,
    "text": "export function detect(slo, failing) {\n  const b = budget(slo);\n  const alerts = b.alerts.map(a => ({ name: a.name, severity: a.severity, after: failing > a.threshold ? a.long * a.threshold / failing + parseDuration(a.wait) : Inf …\n  return { alerts, first: Math.min(...alerts.filter(a => a.severity === 'page').map(a => a.after)), any: Math.min(...alerts.map(a => a.after)), empty: slo.days * 144 …\n}"
   }
  },
  "you": {
   "at": "1 2",
   "name": "You",
   "what": "Choose a target, for example 99.9% over 30 days, and the queries that count your requests."
  },
  "budget": {
   "at": "2 2",
   "name": "Error budget",
   "what": "What may go wrong. With 99.9% over 30 days, that is about 43 minutes of full outage.",
   "code": {
    "file": "src/slo.mjs",
    "line": 23,
    "lines": 5,
    "text": "export function budget({ target, days, rps }) {\n  const ratio = tidy(1 - target / 100), minutes = days * 1440;\n  const alerts = ALERTS.map(a => { const burn = tidy(a.share * minutes / a.long); return { ...a, burn, threshold: tidy(burn * ratio) }; }).filter(a => a.burn >= 1 && …\n  return { ratio, minutes: minutes * ratio, requests: rps ? rps * minutes * 60 * ratio : null, alerts };\n}"
   }
  },
  "rules": {
   "at": "3 2",
   "name": "Alert rules",
   "what": "Each alert has a long window that decides and a short one that makes it stop soon after the trouble is over.",
   "code": {
    "file": "src/slo.mjs",
    "line": 4,
    "lines": 6,
    "text": "export const ALERTS = [\n  { name: 'Fast', severity: 'page', share: 0.02, long: 1 * HOUR, short: 5, wait: '2m' },\n  { name: 'Steady', severity: 'page', share: 0.05, long: 6 * HOUR, short: 30, wait: '15m' },\n  { name: 'Slow', severity: 'ticket', share: 0.10, long: 24 * HOUR, short: 120, wait: '1h' },\n  { name: 'Creeping', severity: 'ticket', share: 0.10, long: 72 * HOUR, short: 360, wait: '3h' },\n];"
   }
  },
  "prometheus": {
   "at": "4 2",
   "name": "Your Prometheus",
   "what": "Calculates the share of failed requests every 30 seconds, and compares it with the four limits.",
   "try": "promtool check rules rules.yaml",
   "where": "in your terminal"
  },
  "test": {
   "at": "3 3",
   "name": "Test for the rules",
   "what": "Made together with the rules: healthy traffic has to stay silent, and an outage has to wake somebody up.",
   "code": {
    "file": "src/slo.mjs",
    "line": 52,
    "lines": 1,
    "text": "const first = budget(slo).alerts[0], at = first.long;"
   },
   "try": "promtool test rules rules-test.yaml",
   "where": "in your terminal"
  },
  "ci": {
   "at": "4 3",
   "name": "Check with every change",
   "what": "GitHub Actions writes rules for five different targets, and lets Prometheus check and test all of them.",
   "code": {
    "file": ".github/workflows/ci.yml",
    "line": 23,
    "lines": 4,
    "text": "- name: Check the generated rules with Prometheus itself\n  run: |\n    npm run rules\n    docker run --rm -v \"$PWD/out:/out\" --entrypoint sh prom/prometheus:latest -c 'promtool check rules /out/rules-*.yaml && promtool test rules /out/test-*.yaml'"
   }
  }
 },
 "links": [
  "you budget",
  "link budget",
  "budget delay",
  "budget rules",
  "budget test",
  "rules prometheus",
  "test ci",
  "rules ci"
 ],
 "flows": [
  {
   "name": "Follow an outage",
   "steps": [
    {
     "path": "you budget",
     "say": "You promise 99.9%. One request in a thousand may fail."
    },
    {
     "path": "budget rules",
     "say": "The fast alert asks: is 2% of the whole budget gone within one hour? That is 14.4 times too fast.",
     "code": {
      "file": "src/slo.mjs",
      "line": 5,
      "lines": 1,
      "text": "{ name: 'Fast', severity: 'page', share: 0.02, long: 1 * HOUR, short: 5, wait: '2m' },"
     }
    },
    {
     "path": "rules prometheus",
     "say": "At night, half of all requests start to fail. Prometheus sees the share rise in both windows.",
     "code": {
      "file": "src/slo.mjs",
      "line": 46,
      "lines": 1,
      "text": "for (const a of b.alerts) lines.push(`      - alert: ErrorBudgetBurn${a.name}`, `        expr: ${q(`slo:error_ratio:rate${span(a.long)}${label} > ${a.threshold} and …"
     }
    },
    {
     "path": "prometheus rules",
     "say": "Both windows are over the limit for two minutes. Somebody is paged, less than four minutes after it began."
    },
    {
     "path": "rules prometheus",
     "say": "The problem is fixed. The short window is clean after five minutes, and the alert stops, although the long one still remembers."
    },
    {
     "path": "budget delay",
     "say": "A slow leak would not page anyone. It opens a ticket for the next working day."
    }
   ]
  }
 ],
 "setup": [
  {
   "has": "you link budget delay rules test",
   "say": "Fill in the name, the target and your two queries at the top of this page. Then download the rules and the test."
  },
  {
   "has": "test",
   "say": "Let Prometheus check them on your computer.",
   "run": "docker run --rm -v \"$PWD:/rules\" --entrypoint sh prom/prometheus -c 'promtool check rules /rules/rules.yaml && cd /rules && promtool test rules rules-test.yaml'"
  },
  {
   "has": "prometheus",
   "say": "Tell your Prometheus where the rules are, and let it read its settings again.",
   "run": "rule_files:\n  - rules.yaml"
  },
  {
   "has": "prometheus",
   "say": "In Alertmanager, send alerts with the label `severity: page` to a phone, and those with `severity: ticket` to your ticket system.",
   "run": "route:\n  receiver: tickets\n  routes:\n    - matchers: [severity=\"page\"]\n      receiver: phone"
  },
  {
   "has": "ci",
   "say": "Want to change how it calculates? Get the code. The same checks run on every change.",
   "run": "git clone https://github.com/githubajaydhage/slo-alert-builder\ncd slo-alert-builder\nnpm test\nnpm run rules"
  }
 ],
 "real": [
  "With little traffic, a single failed request can trip the fast alert. The page warns you when that is the case.",
  "Measure where the user is. A service can count no errors at all because nobody reaches it.",
  "Agree on what happens when the budget is empty, before it is. Otherwise it is only a number."
 ],
 "repo": "slo-alert-builder",
 "commit": "3d2d0481aaeb"
};
