import { START, budget, detect, problems, ruleTests, rules, thin, words } from './slo.mjs';
const $ = id => document.getElementById(id), FIELDS = ['name', 'target', 'days', 'rps', 'total', 'bad'], NUMBERS = ['target', 'days', 'rps'];
const given = new URLSearchParams(location.search); let tab = 'rules', slo;
for (const f of FIELDS) $(f).value = given.get(f) ?? START[f];
if (!$('days').value) $('days').value = START.days;
const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
function run() {
  slo = Object.fromEntries(FIELDS.map(f => [f, NUMBERS.includes(f) ? parseFloat($(f).value) : $(f).value.trim()]));
  const wrong = problems(slo); $('wrong').replaceChildren(...wrong.map(w => el('li', w))); $('result').hidden = !!wrong.length; $('says').hidden = !!wrong.length;
  if (wrong.length) return;
  const b = budget(slo); $('says').textContent = `That allows ${words(b.minutes)} of full outage in ${slo.days} days, or ${Math.round(b.requests).toLocaleString('en')} failed requests at your traffic.`;
  $('detect').replaceChildren(...[1, 0.5, 0.1, 0.05, 0.01, 0.005, 0.001].map(f => {
    const d = detect(slo, f), tr = document.createElement('tr'), ticket = Math.min(...d.alerts.filter(a => a.severity === 'ticket').map(a => a.after), Infinity), th = el('th', `${+(f * 100).toFixed(2)}%`); th.scope = 'row';
    tr.append(th, ...[d.first, ticket].map(m => el('td', isFinite(m) ? `after ${words(m)}` : 'not for this', isFinite(m) ? '' : 'never')), el('td', d.empty > slo.days * 1440 ? 'lasts the whole period' : `after ${words(d.empty)}`)); return tr;
  }));
  const t = thin(slo); $('thin').textContent = t && t.failures < 10 ? `Careful: at this traffic, ${Math.max(1, Math.ceil(t.failures))} failed ${Math.ceil(t.failures) <= 1 ? 'request' : 'requests'} within an hour can page someone. Combine small services, or choose a lower target.` : '';
  code();
  const u = new URL(location); for (const f of FIELDS) String(slo[f]) === String(START[f]) ? u.searchParams.delete(f) : u.searchParams.set(f, slo[f]); history.replaceState(null, '', u);
}
function code() { $('code').textContent = tab === 'rules' ? rules(slo) : ruleTests(slo); for (const t of ['rules', 'test']) { $(`t-${t}`).setAttribute('aria-selected', t === tab); $(`t-${t}`).tabIndex = t === tab ? 0 : -1; } }
for (const t of ['rules', 'test']) { $(`t-${t}`).onclick = () => { tab = t; code(); }; $(`t-${t}`).onkeydown = ev => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { tab = t === 'rules' ? 'test' : 'rules'; code(); $(`t-${tab}`).focus(); } }; }
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('code').textContent); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Select the text and copy it'; } setTimeout(() => { $('copy').textContent = 'Copy'; }, 2000); };
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('code').textContent], { type: 'text/yaml' })); a.download = tab === 'rules' ? 'rules.yaml' : 'rules-test.yaml'; a.click(); URL.revokeObjectURL(a.href); };
for (const f of FIELDS) $(f).addEventListener('input', run);
run();
