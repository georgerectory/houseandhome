// reach.mjs - which of the app's files anything uses, by following every
// import from the front page, the hub and the tools. The rest is dead.
//   node tools/reach.mjs        list what nothing uses
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
/** Every file reached from `start`, following static and dynamic imports,
 *  stylesheets and fonts. */
export function reach(start) {
  const seen = new Set(); const todo = [...start];
  while (todo.length) {
    const f = normalize(todo.pop()); if (seen.has(f) || !existsSync(f)) continue; seen.add(f); if (!/\.(m?js|css|html)$/.test(f)) continue; const s = readFileSync(f, 'utf8'); const near = (p) => todo.push(join(dirname(f), p));
    for (const m of s.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) near(m[1]); for (const m of s.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) if (!/^(data|https?|#)/.test(m[1])) near(m[1]); for (const m of s.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|svg|png|webmanifest))"/g)) near(m[1]);
    if (/new URL\(['"](\.[^'"$]+\.js)['"], import\.meta\.url\)/.test(s)) for (const m of s.matchAll(/new URL\(['"](\.[^'"$]+)['"], import\.meta\.url\)/g)) near(m[1]);
    // A library fetched only when it is wanted, named one file at a time.
    const from = /const file = \(name\) => new URL\(`(\.[^`$]+)\$\{name\}`, import\.meta\.url\)/.exec(s); if (from) for (const m of s.matchAll(/\bfile\('([^']+)'\)/g)) near(from[1] + m[1]);
    // Modules are opened by name, and bring their own stylesheet.
    if (f.endsWith('shell/registry.js') || f.endsWith('shell/frame.js')) for (const d of readdirSync('app/modules')) todo.push(join('app/modules', d, 'view.js')); for (const m of s.matchAll(/styles\(import\.meta\.url(?:, '([^']+)')?\)/g)) near(m[1] ?? 'style.css');
  }
  return seen;
}
/** The app's files that neither the page, the hub nor a tool opens. */
export function leftOver() { const used = reach(['index.html', 'hub/index.js', ...readdirSync('tools').filter((f) => f.endsWith('.mjs')).map((f) => join('tools', f))]); return { used, left: walk('app').filter((f) => !used.has(f) && !/LICENSE|README/.test(f)) }; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { used, left } = leftOver(); console.log(left.length ? `Nothing uses:\n  ${left.join('\n  ')}` : `All ${used.size} files are used.`); }
