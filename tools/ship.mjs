// ship.mjs - nothing leaves this machine until the exact commit has
// passed every check in a clean copy.
//
//   node tools/ship.mjs           check HEAD
//   node tools/ship.mjs --push    check HEAD, then push this branch
//
// Checking the working folder is not enough: it also holds files nobody
// has committed, so a commit that needs one passes here and fails for
// everybody else. This checks out the commit by itself, somewhere else,
// runs tools/gates.mjs there, and remembers the answer by content. The
// pre-push hook asks for that answer.
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Git sets these for a hook, and they would point the clean copy back here.
for (const k of ['GIT_DIR', 'GIT_INDEX_FILE', 'GIT_WORK_TREE', 'GIT_PREFIX']) delete process.env[k];
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim(); const root = git('rev-parse', '--show-toplevel'); const passed = join(resolve(git('rev-parse', '--git-common-dir')), 'checked');

export function check(sha) {
  const tree = git('rev-parse', `${sha}^{tree}`); const stamp = join(passed, tree); const short = sha.slice(0, 7); if (existsSync(stamp)) { console.log(`${short} has already passed.`); return true; }
  const at = mkdtempSync(join(tmpdir(), 'ship-')); const dir = join(at, 'copy'); git('worktree', 'add', '--detach', '--quiet', dir, sha); console.log(`Checking ${short} in a clean copy.`);
  try {
    if (existsSync(join(root, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules')); const extract = 'data/road-ahead/kit-extract.json'; if (existsSync(join(root, extract))) symlinkSync(join(root, extract), join(dir, extract));
    const r = spawnSync(process.execPath, ['tools/gates.mjs'], { cwd: dir, stdio: 'inherit' }); if (r.status !== 0) return false; mkdirSync(passed, { recursive: true }); writeFileSync(stamp, `${sha}\n`); return true;
  } finally { spawnSync('git', ['worktree', 'remove', '--force', dir]); rmSync(at, { recursive: true, force: true }); }
}

if (process.argv.includes('--hook')) {
  const zero = /^0+$/; const shas = [...new Set(readFileSync(0, 'utf8').split('\n').map((l) => l.split(' ')[1]).filter((s) => s && !zero.test(s)))];
  for (const s of shas) if (!check(s)) { console.error('\nNot pushed: that commit does not pass.'); process.exit(1); }
} else {
  const sha = git('rev-parse', 'HEAD'); const dirty = git('status', '--porcelain'); if (dirty) console.log(`${dirty.split('\n').length} files here are not in this commit, and are not part of the check.`);
  if (!check(sha)) process.exit(1);
  if (process.argv.includes('--push')) process.exit(spawnSync('git', ['push', '-u', 'origin', git('branch', '--show-current')], { stdio: 'inherit' }).status ?? 1);
}
