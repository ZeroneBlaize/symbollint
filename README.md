![SymbolLint banner](public/og-image.png)

# SymbolLint

**Live App:** https://zeroneblaize.github.io/symbollint/

**100% Non-AI, Browser-Local & CLI LaTeX Mathematical Notation, Acronym Lifecycle & Cross-Reference Ledger Auditor.**

Keep multi-author STEM, CS, Physics, Engineering, and Economics LaTeX papers mathematically consistent without sending unpublished drafts to an LLM.

## What SymbolLint Checks
- **Math-Mode Symbol Ledger:** Tracks every scalar, vector, matrix, and Greek symbol by first appearance, line, and section.
- **Style-Variant Clashes & Italic Subscripts:** Flags `\mathbf{x}` vs `\vec{x}` vs `\boldsymbol{x}` collisions and multi-char italic subscripts (`L_{max}` → `L_{\mathrm{max}}`).
- **Acronym Lifecycle & Hyphenation Drift:** Catches acronyms used before first expansion, defined multiple times, or defined once and never reused, plus `self-attention` vs `self attention` drift.
- **Cross-Ref, Macro & `.bib` Integrity:** Flags undefined `\ref`/`\eqref`, duplicate `\label`, unused `\newcommand`/`\DeclareMathOperator`, missing/unused BibTeX entries, and exports a clean `booktabs` **Table of Notation**.

## Screenshots
![Desktop Symbol Ledger](docs/screenshots/desktop.png)

*Responsive layout verified at `390×844` mobile (zero horizontal page overflow) and `1280×800` desktop in Light & Dark modes.*

## Local Development & CLI
```bash
npm install
npm run verify

node bin/symbollint.mjs check main.tex --bib refs.bib --format json --fail-on fail
```

## License & Security
MIT License · Zero external uploads · Contact: `zeroneblaize+github@gmail.com`.
