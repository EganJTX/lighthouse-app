#!/usr/bin/env node
// Pre-push privacy check.
//
// Blocks a push when anything that would be published looks personal. It reads
// your own gitignored files (config.json, data.json, identity.md,
// cover_letter_style.md, private-terms.txt) at run time to learn what is
// "yours", so this script never contains personal values itself.
//
// Run by hand:   node scripts/prepush-check.js
// Run on push:   git config core.hooksPath .githooks   (one time, per clone)
//
// Inside a git repo it checks every file in every commit reachable from any
// local branch or tag, plus commit author/committer emails and messages.
// Outside a git repo it checks the files .gitignore would let through.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const git = (args, buf) => execFileSync('git', ['--no-optional-locks', ...args], { cwd: ROOT, encoding: buf ? null : 'utf8', maxBuffer: 1 << 29 });

// ── what counts as "yours" ──
const tokens = [];
const add = (label, re) => tokens.push({ label, re });
let data = {}, cfg = {};
try { data = JSON.parse(read('data.json') || '{}'); } catch (e) {}
try { cfg = { ...(data.config || {}), ...JSON.parse(read('config.json') || '{}') }; } catch (e) {}

const name = String(cfg.name || '').trim();
if (name) {
  const p = name.split(/\s+/);
  add('your name', new RegExp(esc(name), 'i'));
  if (p.length > 1) add('your last name', new RegExp('\\b' + esc(p[p.length - 1]) + '\\b', 'i'));
}
read('private-terms.txt').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))
  .forEach((t) => add('private term', new RegExp(esc(t), 'i')));
add('local path', /[A-Za-z]:[\\/]+Users[\\/]/);
add('phone number', /(?<![\d.])(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)/);
add('secret', /\bsk-[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(api[_-]?key|secret|token|passwd|password)\b\s*[:=]\s*['"][^'"\s]{8,}['"]/i);

// chunks of your own long text (reworded text still shares phrases)
const sources = {};
for (const [k, v] of Object.entries(cfg)) if (typeof v === 'string' && v.length >= 80) sources['config.' + k] = v;
for (const f of ['identity.md', 'cover_letter_style.md']) { const t = read(f); if (t.length >= 80) sources[f] = t; }
for (const [k, v] of Object.entries(sources)) {
  const clean = v.replace(/\s+/g, ' ');
  const n = Math.min(40, Math.max(6, Math.floor(clean.length / 400)));
  for (let i = 0; i < n; i++) {
    const at = Math.floor((clean.length - 45) * (i / Math.max(1, n - 1)));
    add('your text (' + k + ')', new RegExp(esc(clean.slice(at, at + 45)).replace(/ /g, '\\s+')));
  }
}
// every company in your pipeline and watchlist
const companies = [...new Set([...(data.roles || []).map((r) => r.company), ...(data.watchlist || []).map((w) => (typeof w === 'string' ? w : (w && (w.company || w.name))))]
  .map((s) => String(s || '').trim()).filter((c) => c.length >= 4))];
// private-allow.txt (gitignored): ordinary words or vendor names that are also in your pipeline
const allowed = new Set(read('private-allow.txt').split('\n').map((s) => s.trim().toLowerCase()).filter((s) => s && !s.startsWith('#')));
companies.filter((c) => !allowed.has(c.toLowerCase())).forEach((c) => add('pipeline company', new RegExp('\\b' + esc(c) + '\\b')));

// Files that must never be published, whatever their content
const FORBIDDEN_PATH = /(^|\/)(config\.json|data\.json|identity\.md|cover_letter_style\.md|private-terms\.txt|private-allow\.txt|pipeline[^/]*\.json|zImportFiles|copy|backup[^/]*)(\/|$)|\.env($|\.)|\.pem$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g;
const OK_EMAIL = /@users\.noreply\.github\.com$|^noreply@anthropic\.com$|^(you|name|user|jane|john|someone|email)@example\.(com|org)$/i;
const SKIP_BINARY = /\.(png|jpe?g|gif|ico|webp|pdf|woff2?)$/i;

const problems = [];
const notScanned = [];
const scanText = (where, text) => {
  for (const t of tokens) if (t.re.test(text)) { problems.push(where + ': ' + t.label); }
  for (const m of text.match(EMAIL) || []) if (!OK_EMAIL.test(m)) problems.push(where + ': email address in text (' + m.replace(/^(.{2}).*(@.*)$/, '$1***$2') + ')');
};

let inRepo = false;
try { git(['rev-parse', '--git-dir']); inRepo = true; } catch (e) {}

if (inRepo) {
  const heads = git(['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/tags', 'refs/remotes']).split('\n').filter(Boolean);
  if (!heads.length) { console.log('No commits yet; nothing to check.'); process.exit(0); }
  const objs = git(['rev-list', '--objects', ...heads]).split('\n').filter(Boolean);
  const seen = new Set();
  for (const line of objs) {
    const sp = line.indexOf(' ');
    if (sp < 0) continue;
    const sha = line.slice(0, sp), p = line.slice(sp + 1);
    if (seen.has(sha + p)) continue; seen.add(sha + p);
    if (git(['cat-file', '-t', sha]).trim() !== 'blob') continue;
    if (FORBIDDEN_PATH.test(p)) { problems.push(p + ': forbidden file or folder is in history'); continue; }
    if (SKIP_BINARY.test(p)) { notScanned.push(p); continue; }
    const buf = git(['cat-file', 'blob', sha], true);
    if (buf.includes(0)) { notScanned.push(p + ' (binary)'); continue; }
    scanText(p, buf.toString('utf8'));
  }
  const meta = git(['log', ...heads, '--format=%H%x09%an%x09%ae%x09%cn%x09%ce%x09%s%n%b%x00']).split('\0').map((s) => s.trim()).filter(Boolean);
  for (const m of meta) {
    const [h, an, ae, cn, ce, ...rest] = m.split('\t');
    const short = (h || '').slice(0, 7);
    for (const e of [ae, ce]) if (!OK_EMAIL.test(e || '')) problems.push('commit ' + short + ': author or committer email is not a noreply address');
    scanText('commit ' + short + ' message', rest.join(' '));
    scanText('commit ' + short + ' author name', an + ' ' + cn);
  }
} else {
  const ignore = read('.gitignore').split('\n').map((s) => s.trim().replace(/\/$/, '')).filter((s) => s && !s.startsWith('#'));
  const walk = (d, out = []) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (['.git', 'node_modules', '.claude'].includes(e.name) || ignore.includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, out); else out.push(path.relative(ROOT, p).replace(/\\/g, '/'));
    }
    return out;
  };
  for (const f of walk(ROOT)) {
    if (FORBIDDEN_PATH.test(f)) { problems.push(f + ': forbidden file would be published'); continue; }
    if (SKIP_BINARY.test(f)) { notScanned.push(f); continue; }
    scanText(f, read(f));
  }
}

const unique = [...new Set(problems)];
if (notScanned.length) console.log('Not scanned (binary):', notScanned.join(', '));
console.log('Checked against ' + tokens.length + ' patterns from your private files.');
if (unique.length) {
  console.error('\nPUSH BLOCKED. Possible personal data:');
  unique.slice(0, 60).forEach((p) => console.error('  - ' + p));
  if (unique.length > 60) console.error('  ... and ' + (unique.length - 60) + ' more');
  process.exit(1);
}
console.log('OK: nothing personal found.');
