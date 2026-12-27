import { describe, expect, it } from 'vitest';
import { auditAcronymsAndHyphens } from '../acronymAudit';
import { auditCrossRefsAndMacros, exportNomenclatureLatex, runSymbolLintAudit } from '../crossRefAudit';
import { extractMathLedger, stripLatexComments } from '../mathLedger';
import { CLEAN_LATEX, FLAWED_LATEX, SAMPLE_BIB } from '../sampleLatex';

describe('symbollint core', () => {
  it('strips LaTeX comments without removing escaped percent signs', () => {
    const out = stripLatexComments('Value is 12\\% % hidden comment\nNext');
    expect(out).toContain('12\\%');
    expect(out).not.toContain('hidden comment');
  });

  it('detects conflicting vector/matrix notation styles (\\mathbf{x} vs \\vec{x})', () => {
    const res = extractMathLedger(FLAWED_LATEX);
    expect(res.issues.some((i) => i.ruleId === 'SYM-STYLE-001' && i.message.includes('x'))).toBe(true);
  });

  it('flags multi-character italic subscripts like L_{max}', () => {
    const res = extractMathLedger(FLAWED_LATEX);
    expect(res.issues.some((i) => i.ruleId === 'SYM-SUB-001' && i.message.includes('max'))).toBe(true);
  });

  it('flags acronyms used before expansion, defined twice, or defined once', () => {
    const res = auditAcronymsAndHyphens(FLAWED_LATEX);
    expect(res.issues.some((i) => i.ruleId === 'ACR-ORDER-001' && i.message.includes('RMSE'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'ACR-DUP-001' && i.message.includes('RMSE'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'ACR-ONCE-001' && i.message.includes('NWP'))).toBe(true);
  });

  it('detects hyphenation drift (self-attention vs self attention)', () => {
    const res = auditAcronymsAndHyphens(FLAWED_LATEX);
    expect(res.issues.some((i) => i.ruleId === 'TXT-HYPHEN-001')).toBe(true);
  });

  it('catches undefined \\eqref, unused \\newcommand, missing & unused .bib entries', () => {
    const res = auditCrossRefsAndMacros(FLAWED_LATEX, SAMPLE_BIB);
    expect(res.issues.some((i) => i.ruleId === 'REF-UNDEF-001' && i.message.includes('eq:missing'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'MAC-UNUSED-001' && i.message.includes('\\unusedOp'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'CITE-MISSING-001' && i.message.includes('ghost2026'))).toBe(true);
    expect(res.issues.some((i) => i.ruleId === 'CITE-UNUSED-001' && i.message.includes('orphan2020'))).toBe(true);
  });

  it('detects duplicate \\label keys', () => {
    const res = auditCrossRefsAndMacros('\\label{sec:a}\n\\label{sec:a}');
    expect(res.issues.some((i) => i.ruleId === 'REF-DUP-001')).toBe(true);
  });

  it('exports a clean booktabs LaTeX Table of Notation', () => {
    const rep = runSymbolLintAudit(CLEAN_LATEX);
    const tex = exportNomenclatureLatex(rep.symbols);
    expect(tex).toContain('Table of Notation');
    expect(tex).toContain('\\toprule');
  });

  it('passes clean standardized LaTeX with zero fail issues', () => {
    const rep = runSymbolLintAudit(CLEAN_LATEX, '@article{smith2024, title={X}}');
    expect(rep.failCount).toBe(0);
    expect(rep.verdict).toBe('PASS');
  });

  it('handles empty LaTeX input cleanly', () => {
    const rep = runSymbolLintAudit('');
    expect(rep.symbols).toHaveLength(0);
    expect(rep.verdict).toBe('PASS');
  });
});
