// تجربة مؤقتة: أسطر من المصحف بخط الصفحة وبحلول مختلفة للخانة ١٤، لتُصوَّر في WebKit
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const q = JSON.parse(readFileSync('public/data/qcf4.json', 'utf8'));
const INK = '#2b2622';
const V = { A: 'transparent', B: 'rgb(43 38 34 / 0.01)', C: '#f5eddc', D: null, E: 'rgb(43 38 34 / 0)' };
const TEXT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 15];
for (const [p, lines] of [[3, [5, 6, 9, 10]], [42, [0, 1, 13, 12]]]) {
  cpSync(`public/fonts/qcf4/p${p}.woff2`, `${out}/p${p}.woff2`);
  const css = Object.entries(V).map(([n, c]) => `@font-palette-values --${n} { font-family: F; override-colors: ${[...TEXT.map((i) => `${i} ${INK}`), '10 #7a5510', '11 #8a6010', '12 #ddcfae', ...(c ? [`14 ${c}`] : [])].join(', ')}; }\n.${n} { font-palette: --${n}; }`).join('\n');
  const body = Object.keys(V).map((n) => `<b>${n}</b><div class="${n}">${lines.map((i) => `<div class="l">${q.pages[p - 1][i].k.map(([, g]) => `<span>${g}</span>`).join('')}</div>`).join('')}</div>`).join('');
  writeFileSync(`${out}/t${p}.html`, `<!doctype html><html dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>@font-face{font-family:F;src:url(p${p}.woff2);font-display:block}${css}
body{margin:0;background:#f5eddc;color:${INK};width:400px}.l{font:22px/34px F;display:flex;height:34px;white-space:nowrap}.l span{display:flex;flex:2 1 auto;position:relative;justify-content:center}b{font:10px/10px sans-serif;display:block;height:10px;color:#c00}</style><body>${body}</body></html>`);
}
