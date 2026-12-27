// check-docs.mjs - the instructions say only what is true.
//
// Claude follows these files, so one that names a file, a command, a
// skill or a database function that is not there sends it the wrong way.
// This fails on any of those, on a file grown past what gets read, and
// on a sentence from a rule that has been retired.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const wrong = []; const say = (f, t) => wrong.push(`${f}: ${t}`); const read = (f) => readFileSync(f, 'utf8');
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.md'], { encoding: 'utf8' }).trim().split('\n').filter((f) => existsSync(f) && !/vendor\/|^data\/|^docs\/research\//.test(f));
const LONGEST = { 'CLAUDE.md': 150, 'docs/STATE.md': 40, 'README.md': 60, 'app/README.md': 120 };
const RETIRED = [/no interactive front end/i, /no button that changes/i, /numbers only \(/i, /OVERHAUL-PLAN|DECISIONS\.md|RENOVATION-SYSTEM|MARKETPLACE\.md|ASSESS_PROPERTY|CALIBRATION\.md|WORKING_STYLE|FRONTEND\.md/, /assets\/(js|css)/, /\b(all |the )?(seven|eight|nine) gates\b/i];
const scripts = JSON.parse(read('package.json')).scripts; const skills = readdirSync('.claude/skills');
const sql = readdirSync('supabase/schema').map((f) => read(join('supabase/schema', f))).join('\n'); const made = new Set([...sql.matchAll(/create (?:or replace )?(?:function|view|table(?: if not exists)?|materialized view)\s+(?:public\.)?(\w+)/gi)].map((m) => m[1]));
const ROOTS = /^(app|hub|tools|tests|supabase|data|docs|\.claude|\.github|\.githooks)\//;

for (const f of files) {
  const text = read(f); const lines = text.split('\n').length - 1; const skill = f.match(/^\.claude\/skills\/([\w-]+)\/SKILL\.md$/)?.[1];
  const most = LONGEST[f] ?? (skill ? 150 : f.startsWith('.claude/rules/') ? 60 : null); if (most && lines > most) say(f, `${lines} lines; ${most} is the most that gets read properly`);
  for (const r of RETIRED) { const m = text.match(r); if (m) say(f, `still says "${m[0]}"`); }
  if (/\p{Extended_Pictographic}/u.test(text)) say(f, 'has an emoji');
  if (skill) { const head = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? ''; const name = head.match(/^name: (.+)$/m)?.[1]; const about = head.match(/^description: (.+)$/m)?.[1] ?? ''; if (name !== skill) say(f, `its name is ${name}`); if (about.length < 60 || about.length > 1024) say(f, `its description is ${about.length} characters`); }
  if (f.startsWith('.claude/rules/')) for (const [, g] of text.matchAll(/^ {2}- "([^"]+)"$/gm)) { const base = g.split('*')[0].replace(/[^/]*$/, ''); if (base && !existsSync(base)) say(f, `applies to ${g}, which is not there`); }
  for (const [, code] of text.matchAll(/`([^`\n]+)`/g)) {
    const path = code.trim().replace(/[.,;:]$/, '');
    if (/^[\w./-]+$/.test(path) && ROOTS.test(path) && !/[<>*]|\.\.\./.test(path)) { if (!existsSync(path) && !existsSync(join(dirname(f), path)) && !/^data\/(carried|road-ahead)\//.test(path)) say(f, `names ${path}, which is not there`); }
    else if (skill && /^references\//.test(path) && !existsSync(join('.claude/skills', skill, path)) && !skills.some((s) => existsSync(join('.claude/skills', s, path)))) say(f, `names ${path}, which is not there`);
    const npm = path.match(/^npm run ([\w:-]+)/)?.[1]; if (npm && !scripts[npm]) say(f, `names npm run ${npm}, which is not there`);
    const tool = code.match(/^node (tools\/[\w-]+\.mjs|hub\/\w+\.js)/)?.[1]; if (tool && !existsSync(tool)) say(f, `names ${tool}, which is not there`);
    const fn = code.match(/^(?:select )?((?:brain|mp|ra|home|house|road_ahead|v|property|stock|shopping|review|cost|mark|run|new|make|set|finalise|purge|recompute|bootstrap|auth|active|whats|work|knowledge|price|listing|market|savings)_\w+)(?:\(|$)/)?.[1];
    if (fn && !made.has(fn) && code.includes('(') ) say(f, `names ${fn}(), which the schema does not have`);
  }
  for (const [, name] of text.matchAll(/the `([\w-]+)`\s+skill/g)) if (!skills.includes(name)) say(f, `names the ${name} skill, which is not there`);
}
for (const s of skills) if (!existsSync(join('.claude/skills', s, 'SKILL.md'))) say(`.claude/skills/${s}`, 'has no SKILL.md');
if (!existsSync('docs/STATE.md')) say('docs/STATE.md', 'is missing');
if (wrong.length) { for (const w of wrong) console.log(`  !!  ${w}`); console.log(`\n${wrong.length} wrong in ${files.length} documents`); process.exit(1); }
console.log(`${files.length} documents, and everything they name is there`);
