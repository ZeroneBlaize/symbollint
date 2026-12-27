import type { AcronymEntry, LintIssue } from '../types';
import { stripLatexComments } from './mathLedger';

const IGNORE_ACRONYMS = new Set(['IEEE', 'PDF', 'DOI', 'URL', 'USA', 'UK', 'II', 'III', 'IV', 'OK', 'VS', 'TABLE', 'FIG', 'EQ', 'AND', 'THE', 'FOR', 'NOT']);

export function auditAcronymsAndHyphens(rawTex: string): { acronyms: AcronymEntry[]; issues: LintIssue[] } {
  const clean = stripLatexComments(rawTex);
  const lines = clean.split('\n');
  const map = new Map<string, AcronymEntry>();
  const issues: LintIssue[] = [];

  // Strip LaTeX commands & math environments for acronym detection
  const textOnlyLines = lines.map((ln) =>
    ln
      .replace(/\\(?:label|ref|eqref|autoref|cite|citep|citet|usepackage|documentclass|begin|end)\{[^}]*\}/g, ' ')
      .replace(/\$[^$]*\$/g, ' '),
  );

  for (let i = 0; i < textOnlyLines.length; i++) {
    const lineNo = i + 1;
    const ln = textOnlyLines[i];

    // Check definitions: "Full Phrase (ABC)"
    const defRe = /([A-Za-z][A-Za-z\s-]{3,55})\s*\(([A-Z]{2,6})\)/g;
    let dm: RegExpExecArray | null;
    while ((dm = defRe.exec(ln)) !== null) {
      const acr = dm[2];
      if (IGNORE_ACRONYMS.has(acr)) continue;
      const cur = map.get(acr) ?? { acronym: acr, firstUseLine: lineNo, definitionLine: null, count: 0, definedCount: 0, expansion: '' };
      if (cur.definitionLine === null) {
        cur.definitionLine = lineNo;
        cur.expansion = dm[1].trim();
      }
      cur.definedCount += 1;
      map.set(acr, cur);
    }

    const useRe = /\b([A-Z]{2,6})\b/g;
    let um: RegExpExecArray | null;
    while ((um = useRe.exec(ln)) !== null) {
      const acr = um[1];
      if (IGNORE_ACRONYMS.has(acr)) continue;
      const cur = map.get(acr) ?? { acronym: acr, firstUseLine: lineNo, definitionLine: null, count: 0, definedCount: 0, expansion: '' };
      cur.count += 1;
      if (lineNo < cur.firstUseLine) cur.firstUseLine = lineNo;
      map.set(acr, cur);
    }
  }

  const acronyms = [...map.values()].sort((a, b) => a.firstUseLine - b.firstUseLine);
  for (const a of acronyms) {
    if (a.definitionLine !== null && a.firstUseLine < a.definitionLine) {
      issues.push({
        ruleId: 'ACR-ORDER-001',
        category: 'acronym',
        severity: 'warn',
        line: a.firstUseLine,
        message: `Acronym "${a.acronym}" is used at L${a.firstUseLine} before its first expansion at L${a.definitionLine}.`,
        fix: `Expand "${a.expansion} (${a.acronym})" at L${a.firstUseLine}.`,
      });
    }
    if (a.definedCount >= 2) {
      issues.push({
        ruleId: 'ACR-DUP-001',
        category: 'acronym',
        severity: 'warn',
        line: a.definitionLine ?? a.firstUseLine,
        message: `Acronym "${a.acronym}" is defined ${a.definedCount} times.`,
        fix: 'Keep only the first expansion and use the short form afterwards.',
      });
    }
    if (a.definitionLine !== null && a.count <= 1) {
      issues.push({
        ruleId: 'ACR-ONCE-001',
        category: 'acronym',
        severity: 'warn',
        line: a.definitionLine,
        message: `Acronym "${a.acronym}" is defined once and never reused.`,
        fix: 'Spell out the term directly instead of introducing a single-use acronym.',
      });
    }
  }

  // Hyphenation drift check: "self-attention" vs "self attention"
  const hyphenPairs = new Map<string, { hyphen: boolean; space: boolean; line: number }>();
  const hRe = /\b([a-z]{3,})-([a-z]{3,})\b/gi;
  let hm: RegExpExecArray | null;
  const fullClean = textOnlyLines.join('\n');
  while ((hm = hRe.exec(fullClean)) !== null) {
    const key = `${hm[1].toLowerCase()} ${hm[2].toLowerCase()}`;
    const lineNo = fullClean.slice(0, hm.index).split('\n').length;
    if (!hyphenPairs.has(key)) hyphenPairs.set(key, { hyphen: true, space: false, line: lineNo });
  }
  for (const [key, info] of hyphenPairs.entries()) {
    const spaceRe = new RegExp(`\\b${key.replace(' ', '\\s+')}\\b`, 'i');
    if (spaceRe.test(fullClean)) {
      info.space = true;
      issues.push({
        ruleId: 'TXT-HYPHEN-001',
        category: 'hyphen',
        severity: 'warn',
        line: info.line,
        message: `Hyphenation drift: both "${key.replace(' ', '-')}" and "${key}" appear in prose.`,
        fix: 'Pick one consistent spelling throughout the manuscript.',
      });
    }
  }

  return { acronyms, issues };
}
