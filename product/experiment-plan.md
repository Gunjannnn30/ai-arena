# Usability Experiment Plan

## Hypothesis
Users inspecting **Variant B** (interactive Explain Agent panel with expandable decision tree, pruned branch tags, and alternative-move scores) will correctly answer why Alpha-Beta selected a move and pruned fewer nodes than Minimax **faster and more accurately** than users viewing **Variant A** (standard numeric telemetry table only).

## Design
- **Type:** Between-subjects randomized usability test (n = 16–24 target AI students/engineers).
- **Variant A (Control):** Numeric summary metrics (selected column, total nodes, duration).
- **Variant B (Treatment):** Summary metrics + Explain Agent expandable tree + pruned branch indicators + list comparison table.

## Tasks
1. Identify which column Alpha-Beta rejected due to a forced opponent win.
2. Explain whether Minimax or Alpha-Beta expanded fewer nodes at depth 3.
3. Predict what happens to Q-learning on an unseen GridWorld corridor shift.

## Outcome Metrics
- Task accuracy (%)
- Median time-to-answer (seconds)
- Self-reported confidence & clarity (1–5 scale)

## Limitations
Small convenience sample; learning effect from prior Connect Four familiarity must be controlled via random assignment. No experiment data has been collected yet; this document specifies the protocol.
