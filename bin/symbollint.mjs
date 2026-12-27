#!/usr/bin/env node
import fs from 'node:fs';

const args = process.argv.slice(2);
if (!args[0] || args[0] === '--help' || args[0] === '-h') {
  console.log('Usage: symbollint check <main.tex> [--bib refs.bib] [--format text|json] [--fail-on fail|warn|none]');
  process.exit(0);
}
const tex = fs.readFileSync(args[1], 'utf8').replace(/(?<!\\)%.*$/gm, '');
const bibIdx = args.indexOf('--bib');
const bib = bibIdx !== -1 ? fs.readFileSync(args[bibIdx + 1], 'utf8') : '';
const issues = [];
const labels = new Set([...tex.matchAll(/\\label\{([^}]+)\}/g)].map((m) => m[1]));
for (const m of tex.matchAll(/\\(?:eq|auto|c|C)?ref\{([^}]+)\}/g)) {
  if (!labels.has(m[1])) issues.push({ ruleId: 'REF-UNDEF-001', severity: 'fail', message: `Undefined ref \\ref{${m[1]}}` });
}
if (bib) {
  const bibKeys = new Set([...bib.matchAll(/@[a-zA-Z]+\s*\{\s*([^,\s]+)\s*,/g)].map((m) => m[1]));
  for (const m of tex.matchAll(/\\cite[a-z]*\*?(?:\[[^\]]*\])*\{([^}]+)\}/g)) {
    for (const k of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!bibKeys.has(k)) issues.push({ ruleId: 'CITE-MISSING-001', severity: 'fail', message: `Missing bib key "${k}"` });
    }
  }
}
const fmtIdx = args.indexOf('--format');
const fmt = fmtIdx !== -1 ? args[fmtIdx + 1] : 'text';
if (fmt === 'json') console.log(JSON.stringify({ verdict: issues.length ? 'FAIL' : 'PASS', issues }, null, 2));
else {
  console.log(`[${issues.length ? 'FAIL' : 'PASS'}] ${labels.size} label(s), ${issues.length} issue(s)`);
  for (const i of issues) console.log(`  - ${i.ruleId}: ${i.message}`);
}
const failIdx = args.indexOf('--fail-on');
const failOn = failIdx !== -1 ? args[failIdx + 1] : 'fail';
if (failOn === 'fail' && issues.some((i) => i.severity === 'fail')) process.exit(1);
