export interface SymbolEntry {
  baseSymbol: string;
  variants: string[];
  firstLine: number;
  firstSection: string;
  count: number;
  definedCue: boolean;
}

export interface AcronymEntry {
  acronym: string;
  firstUseLine: number;
  definitionLine: number | null;
  count: number;
  definedCount: number;
  expansion: string;
}

export interface LintIssue {
  ruleId: string;
  category: 'symbol' | 'subscript' | 'acronym' | 'hyphen' | 'ref' | 'cite' | 'macro';
  severity: 'fail' | 'warn';
  line: number;
  message: string;
  fix: string;
}

export interface SymbolLintReport {
  symbols: SymbolEntry[];
  acronyms: AcronymEntry[];
  issues: LintIssue[];
  labelsCount: number;
  macrosCount: number;
  failCount: number;
  warnCount: number;
  score: number;
  verdict: 'PASS' | 'WARN' | 'FAIL';
}
