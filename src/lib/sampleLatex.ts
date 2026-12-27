export const FLAWED_LATEX = `\\newcommand{\\unusedOp}{\\mathcal{Z}}

\\section{Introduction}
We evaluate RMSE across wind farms using a self-attention encoder.
The Root Mean Square Error (RMSE) quantifies forecast drift, and we also compare Numerical Weather Prediction (NWP).

\\section{Methodology}
\\label{sec:method}
Let the input vector be $\\mathbf{x}$ and define the peak loss $L_{max}$ using self attention weights:
\\[ \\hat{y} = \\vec{x}^T \\theta + \\gamma \\]
As shown in Eq.~\\eqref{eq:missing}, the term $\\gamma$ scales residuals across layers \\cite{smith2024,ghost2026}.

\\section{Results}
Recomputing Root Mean Square Error (RMSE) yields 1.42 for $\\mathbf{x}$ with $\\gamma = 0.2$.`;

export const CLEAN_LATEX = `\\newcommand{\\vx}{\\mathbf{x}}

\\section{Introduction}
We evaluate Root Mean Square Error (RMSE) across wind farms using a self-attention encoder.
Lower RMSE indicates sharper hourly forecast calibration.

\\section{Methodology}
\\label{eq:model}
Where $\\vx$ denotes the input vector and $\\theta$ denotes the weight vector, the peak loss $L_{\\mathrm{max}}$ is:
\\[ \\hat{y} = \\vx^T \\theta \\]
As shown in Eq.~\\eqref{eq:model}, RMSE drops by 12\\% \\cite{smith2024}.`;

export const SAMPLE_BIB = `@article{smith2024,
  title={Forecasting Wind},
  author={Smith, A.},
  year={2024}
}
@article{orphan2020,
  title={Unused Study},
  author={Doe, J.},
  year={2020}
}`;

export const CLEAN_BIB = `@article{smith2024,
  title={Forecasting Wind},
  author={Smith, A.},
  year={2024}
}`;
