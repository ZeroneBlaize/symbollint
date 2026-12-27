import type { LintIssue, SymbolEntry } from '../types';

const SKIP_COMMANDS = new Set([
  'frac', 'sum', 'int', 'prod', 'lim', 'log', 'ln', 'exp', 'sin', 'cos', 'tan', 'min', 'max', 'arg',
  'left', 'right', 'begin', 'end', 'text', 'mathrm', 'mathbf', 'boldsymbol', 'vec', 'hat', 'bar', 'tilde',
  'sqrt', 'cdot', 'times', 'leq', 'geq', 'neq', 'approx', 'infty', 'partial', 'nabla', 'in', 'notin',
  'subset', 'forall', 'exists', 'quad', 'qquad', 'label', 'eqref', 'ref', 'cite', 'mathbb', 'mathcal',
  'operatorname', 'big', 'Big', 'bigg', 'Bigg', 'to', 'rightarrow', 'mapsto', 'dots', 'cdots', 'ldots',
]);

const DEF_CUE_RE = /\b(where|denotes?|let|represents?|defined as|is the|are the|given by)\b|\\nomenclature\b/i;

export function stripLatexComments(tex: string): string {
  return tex
    .split(/\r?\n/)
    .map((ln) => ln.replace(/(?<!\\)%.*$/, ''))
    .join('\n');
}

export function extractMathLedger(rawTex: string): { symbols: SymbolEntry[]; issues: LintIssue[] } {
  const clean = stripLatexComments(rawTex);
  const lines = clean.split('\n');
  const map = new Map<string, { variants: Set<string>; firstLine: number; firstSection: string; count: number; definedCue: boolean }>();
  const italicSubIssues: LintIssue[] = [];
  let section = 'Opening';

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNo = idx + 1;
    const line = lines[idx];
    const secM = line.match(/\\(?:sub)*section\*?\{([^}]+)\}/);
    if (secM) section = secM[1].trim();

    const mathSpans: string[] = [];
    const inlineRe = /\$([^$]+)\$/g;
    let m: RegExpExecArray | null;
    while ((m = inlineRe.exec(line)) !== null) mathSpans.push(m[1]);
    const bracketRe = /\\\[([\s\S]*?)\\\]/g;
    while ((m = bracketRe.exec(line)) !== null) mathSpans.push(m[1]);

    const contextWindow = `${lines[idx - 1] ?? ''} ${line} ${lines[idx + 1] ?? ''}`;
    const hasDefCue = DEF_CUE_RE.test(contextWindow);

    for (const expr of mathSpans) {
      // Flag multi-char italic subscripts like _{max}, _{eff}, _{opt}
      const subRe = /_\{([a-zA-Z]{3,})\}/g;
      let sm: RegExpExecArray | null;
      while ((sm = subRe.exec(expr)) !== null) {
        const subTxt = sm[1];
        if (!expr.includes(`\\mathrm{${subTxt}}`) && !expr.includes(`\\text{${subTxt}}`)) {
          italicSubIssues.push({
            ruleId: 'SYM-SUB-001',
            category: 'subscript',
            severity: 'warn',
            line: lineNo,
            message: `Multi-character subscript "_{${subTxt}}" rendered in math italic instead of upright text.`,
            fix: `Use "_{\\mathrm{${subTxt}}}" or "_{\\text{${subTxt}}}" for descriptive subscripts.`,
          });
        }
      }

      // Styled vector/matrix tokens: \mathbf{x}, \vec{x}, \boldsymbol{x}
      const styledRe = /\\(mathbf|vec|boldsymbol|hat|tilde)\s*\{\s*([A-Za-z]|\\[a-zA-Z]+)\s*\}/g;
      let st: RegExpExecArray | null;
      while ((st = styledRe.exec(expr)) !== null) {
        const base = st[2];
        const variant = `\\${st[1]}{${base}}`;
        const cur = map.get(base) ?? { variants: new Set<string>(), firstLine: lineNo, firstSection: section, count: 0, definedCue: false };
        cur.variants.add(variant);
        cur.count += 1;
        if (hasDefCue) cur.definedCue = true;
        map.set(base, cur);
      }

      // Greek commands and single-letter variables
      const greekRe = /\\(alpha|beta|gamma|delta|epsilon|varepsilon|theta|lambda|mu|nu|pi|rho|sigma|tau|phi|varphi|omega|Omega|Sigma|Delta|Lambda)\b/g;
      let gm: RegExpExecArray | null;
      while ((gm = greekRe.exec(expr)) !== null) {
        const sym = `\\${gm[1]}`;
        const cur = map.get(sym) ?? { variants: new Set<string>(), firstLine: lineNo, firstSection: section, count: 0, definedCue: false };
        cur.variants.add(sym);
        cur.count += 1;
        if (hasDefCue) cur.definedCue = true;
        map.set(sym, cur);
      }

      const stripped = expr
        .replace(/\\(?:mathbf|vec|boldsymbol|hat|tilde|mathrm|text|mathbb|mathcal|operatorname)\s*\{[^}]*\}/g, ' ')
        .replace(/\\[a-zA-Z]+/g, (cmd) => (SKIP_COMMANDS.has(cmd.slice(1)) ? ' ' : ' '));
      const letterRe = /\b([A-Za-z])\b/g;
      let lm: RegExpExecArray | null;
      while ((lm = letterRe.exec(stripped)) !== null) {
        const base = lm[1];
        const cur = map.get(base) ?? { variants: new Set<string>(), firstLine: lineNo, firstSection: section, count: 0, definedCue: false };
        cur.variants.add(base);
        cur.count += 1;
        if (hasDefCue) cur.definedCue = true;
        map.set(base, cur);
      }
    }
  }

  const symbols: SymbolEntry[] = [...map.entries()]
    .map(([baseSymbol, v]) => ({
      baseSymbol,
      variants: [...v.variants].sort(),
      firstLine: v.firstLine,
      firstSection: v.firstSection,
      count: v.count,
      definedCue: v.definedCue,
    }))
    .sort((a, b) => a.firstLine - b.firstLine);

  const issues: LintIssue[] = [...italicSubIssues];
  for (const s of symbols) {
    const styledOnly = s.variants.filter((v) => /\\(?:mathbf|vec|boldsymbol)\{/.test(v));
    if (styledOnly.length >= 2) {
      issues.push({
        ruleId: 'SYM-STYLE-001',
        category: 'symbol',
        severity: 'fail',
        line: s.firstLine,
        message: `Symbol "${s.baseSymbol}" mixes conflicting vector/matrix styles: ${styledOnly.join(' vs ')}.`,
        fix: `Standardize on one macro (e.g. \\newcommand{\\vx}{${styledOnly[0]}}) throughout the paper.`,
      });
    }
    if (s.count >= 2 && !s.definedCue) {
      issues.push({
        ruleId: 'SYM-UNDEF-001',
        category: 'symbol',
        severity: 'warn',
        line: s.firstLine,
        message: `Symbol "${s.baseSymbol}" appears ${s.count}× starting in "${s.firstSection}" with no nearby definition cue ("where", "let", "denotes").`,
        fix: `Add an explicit definition near L${s.firstLine} or include it in the Nomenclature table.`,
      });
    }
  }

  return { symbols, issues };
}
