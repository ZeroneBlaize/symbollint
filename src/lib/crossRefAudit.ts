import type { LintIssue, SymbolEntry, SymbolLintReport } from '../types';
import { auditAcronymsAndHyphens } from './acronymAudit';
import { extractMathLedger, stripLatexComments } from './mathLedger';

export function auditCrossRefsAndMacros(rawTex: string, bibText = ''): {
  labelsCount: number;
  macrosCount: number;
  issues: LintIssue[];
} {
  const clean = stripLatexComments(rawTex);
  const lines = clean.split('\n');
  const issues: LintIssue[] = [];

  const labels = new Set<string>();
  const macros = new Map<string, number>();

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lblRe = /\\label\{([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = lblRe.exec(ln)) !== null) {
      if (labels.has(m[1])) {
        issues.push({
          ruleId: 'REF-DUP-001',
          category: 'ref',
          severity: 'fail',
          line: i + 1,
          message: `Duplicate \\label{${m[1]}} defined more than once.`,
          fix: 'Give every figure, table, and equation a unique label key.',
        });
      }
      labels.add(m[1]);
    }
    const macRe = /\\(?:newcommand|DeclareMathOperator)\*?\{?(\\[A-Za-z]+)\}?/g;
    while ((m = macRe.exec(ln)) !== null) {
      macros.set(m[1], i + 1);
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const refRe = /\\(?:eq|auto|c|C)?ref\{([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = refRe.exec(ln)) !== null) {
      if (!labels.has(m[1])) {
        issues.push({
          ruleId: 'REF-UNDEF-001',
          category: 'ref',
          severity: 'fail',
          line: i + 1,
          message: `Undefined cross-reference \\ref{${m[1]}} (no matching \\label).`,
          fix: `Add \\label{${m[1]}} or fix the reference key spelling.`,
        });
      }
    }
  }

  // Orphan \newcommand / \DeclareMathOperator check
  for (const [cmd, defLine] of macros.entries()) {
    const esc = cmd.replace('\\', '\\\\');
    const matches = clean.match(new RegExp(`${esc}\\b`, 'g')) ?? [];
    if (matches.length <= 1) {
      issues.push({
        ruleId: 'MAC-UNUSED-001',
        category: 'macro',
        severity: 'warn',
        line: defLine,
        message: `Custom macro "${cmd}" is defined at L${defLine} but never used.`,
        fix: 'Remove unused macro definitions before journal submission.',
      });
    }
  }

  // Optional BibTeX cross-check
  if (bibText.trim()) {
    const bibKeys = new Set<string>();
    const bRe = /@[a-zA-Z]+\s*\{\s*([^,\s]+)\s*,/g;
    let bm: RegExpExecArray | null;
    while ((bm = bRe.exec(bibText)) !== null) bibKeys.add(bm[1]);

    const cited = new Set<string>();
    for (let i = 0; i < lines.length; i++) {
      const cRe = /\\cite[a-z]*\*?(?:\[[^\]]*\])*\{([^}]+)\}/g;
      let cm: RegExpExecArray | null;
      while ((cm = cRe.exec(lines[i])) !== null) {
        for (const k of cm[1].split(',').map((x) => x.trim()).filter(Boolean)) {
          cited.add(k);
          if (!bibKeys.has(k)) {
            issues.push({
              ruleId: 'CITE-MISSING-001',
              category: 'cite',
              severity: 'fail',
              line: i + 1,
              message: `Citation key "${k}" is missing from the provided .bib file.`,
              fix: `Add @article{${k}, ...} or correct the key name.`,
            });
          }
        }
      }
    }
    for (const bk of bibKeys) {
      if (!cited.has(bk)) {
        issues.push({
          ruleId: 'CITE-UNUSED-001',
          category: 'cite',
          severity: 'warn',
          line: 1,
          message: `Bibliography entry "${bk}" is never cited in the manuscript.`,
          fix: 'Cite it in prose or prune it from references.bib before packaging.',
        });
      }
    }
  }

  return { labelsCount: labels.size, macrosCount: macros.size, issues };
}

export function exportNomenclatureLatex(symbols: SymbolEntry[]): string {
  const rows = symbols
    .map((s) => `$${s.baseSymbol}$ & [Add definition] & ${s.firstSection} (L${s.firstLine}) \\\\`)
    .join('\n');
  return `% Generated locally by SymbolLint (zero-AI)
\\begin{table}[htbp]
\\centering
\\caption{Table of Notation (ordered by first appearance)}
\\begin{tabular}{lll}
\\toprule
Symbol & Description & First Appearance \\\\
\\midrule
${rows}
\\bottomrule
\\end{tabular}
\\end{table}
`;
}

export function runSymbolLintAudit(rawTex: string, bibText = ''): SymbolLintReport {
  const m = extractMathLedger(rawTex);
  const a = auditAcronymsAndHyphens(rawTex);
  const r = auditCrossRefsAndMacros(rawTex, bibText);
  const issues = [...m.issues, ...a.issues, ...r.issues].sort((x, y) => x.line - y.line);

  const failCount = issues.filter((i) => i.severity === 'fail').length;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;
  const score = Math.max(0, 100 - failCount * 18 - warnCount * 6);
  const verdict = failCount > 0 ? 'FAIL' : warnCount > 0 ? 'WARN' : 'PASS';

  return {
    symbols: m.symbols,
    acronyms: a.acronyms,
    issues,
    labelsCount: r.labelsCount,
    macrosCount: r.macrosCount,
    failCount,
    warnCount,
    score,
    verdict,
  };
}
