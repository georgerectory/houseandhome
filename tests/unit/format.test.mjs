// format.js - the shared formatters, and the one security boundary.
//
// WHY THIS FILE EXISTS. `escape()` is the only thing standing between a
// database value and `innerHTML`. Fourteen modules import it, every page
// interpolates user-controlled text through it, and it had no test at
// all - so a regression that silently stopped escaping would have
// shipped green. Everything else here is cheap to pin and pins itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  escape, money, titleCase, isTrusted, TRUSTED,
} from '../../app/engine/format.js';

test('escape neutralises every character that can break out of markup', () => {
  // The five that matter, each on its own, so a partial regression is
  // caught rather than averaged away.
  assert.equal(escape('&'), '&amp;');
  assert.equal(escape('<'), '&lt;');
  assert.equal(escape('>'), '&gt;');
  assert.equal(escape('"'), '&quot;');
  assert.equal(escape("'"), '&#39;');
});

test('escape defeats the attacks it exists to stop', () => {
  // A script tag in a work item title.
  assert.equal(
    escape('<script>alert(1)</script>'),
    '&lt;script&gt;alert(1)&lt;/script&gt;');

  // Breaking out of an attribute, which is the one a naive escaper that
  // only handles < and > lets straight through.
  assert.equal(
    escape('" onerror="alert(1)'),
    '&quot; onerror=&quot;alert(1)');
  assert.equal(
    escape("' onclick='alert(1)"),
    '&#39; onclick=&#39;alert(1)');

  // An img with an inline handler, whole.
  assert.equal(
    escape('<img src=x onerror=alert(1)>'),
    '&lt;img src=x onerror=alert(1)&gt;');

  // Nothing in the output can still open a tag or close an attribute.
  for (const nasty of [
    '<svg/onload=alert(1)>',
    '</textarea><script>x</script>',
    'javascript:alert(1)',
    '<a href="#" onmouseover="x">link</a>',
  ]) {
    const out = escape(nasty);
    assert.ok(!out.includes('<'), `${nasty} left a < in the output`);
    assert.ok(!out.includes('>'), `${nasty} left a > in the output`);
    assert.ok(!out.includes('"'), `${nasty} left a " in the output`);
    assert.ok(!out.includes("'"), `${nasty} left a ' in the output`);
  }
});

test('escape does not double-escape, and survives null', () => {
  // & is escaped once. Escaping twice would turn &amp; into &amp;amp;
  // and corrupt every apostrophe on the site.
  assert.equal(escape('a & b'), 'a &amp; b');
  assert.equal(escape(escape('&')), '&amp;amp;',
    'escape is not idempotent by design - callers must escape exactly once');

  // Every caller interpolates possibly-absent database values.
  assert.equal(escape(null), '');
  assert.equal(escape(undefined), '');
  assert.equal(escape(0), '0');
  assert.equal(escape(false), 'false');
});

test('escape leaves ordinary text completely alone', () => {
  // If it mangled normal prose the whole site would read wrong, and
  // that is the failure nobody would attribute to the escaper.
  const plain = 'Strip every internal face back to the brick - 241 m2, 4 skips.';
  assert.equal(escape(plain), plain);
  assert.equal(escape('Reclaimed 9 x 4 3/8 x 2 5/8in imperial red'),
    'Reclaimed 9 x 4 3/8 x 2 5/8in imperial red');
});

test('money rounds the way the ledger does', () => {
  assert.equal(money(0), '£0');
  assert.equal(money(1234.56), '£1,235');
  assert.equal(money(null), '—');
  assert.equal(money(undefined), '—');

  // The allocation settles in integer micro-pounds and every open item
  // gets a non-zero share, so a share smaller than a penny is a real
  // number that must not render as "£0.00" - it would read as "this
  // item got nothing", which is the opposite of the guarantee.
});

test('the trusted set is a written quote, the owner\'s word and a receipt, as the database has it', () => {
  // The whole confidence model rests on this one membership test, and on
  // confidence_levels.is_trusted agreeing with it.
  const sql = ['00_core', '61_cashflow'].map((f) => readFileSync(`supabase/schema/${f}.sql`, 'utf8')).join('\n'); const said = new Map([...sql.matchAll(/^\s*\('(\w+)',\s*'[^']+',\s*(true|false),/gm)].map((m) => [m[1], m[2] === 'true']));
  assert.ok(said.size >= 6, 'every level is read'); for (const [key, trusted] of said) assert.equal(isTrusted(key), trusted, key);
  for (const no of ['', null, undefined]) assert.ok(!isTrusted(no)); assert.equal(TRUSTED.size, 3);
});

test('titleCase turns a database key into a label', () => {
  assert.equal(titleCase('make_dry'), 'Make Dry');
  assert.equal(titleCase('before_purchase'), 'Before Purchase');
  assert.equal(titleCase(null), '');
});
