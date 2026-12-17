# Instructions for coding agents (Codex / Antigravity)

Read this backend README and docs/ first. This directory is independently deliverable; in the full project it is the backend of a two-folder workspace. Maintain independent deliverability. Authorized scope (2026-12-17): backend v1.0 stages A-J, including local reconstruction with public Glottolog 5.4 as a candidate, training, benchmarking, research exports and contract validation. No frontend redesign, API, database or deployment.

## Non-negotiable
- Instructor: real open data, unsupervised embedding, at least one method, clustering and anomaly detection, final report and weekly progress. Spatial GNN is the chosen upgrade direction, not a mandatory method stated by instructor.
- Keep original archive and files listed in `original/sha256_manifest.json` unchanged. Add new experiments in separate paths with IDs/config/seeds and provenance; never overwrite baseline.
- Keep Node2Vec/GraRep/SDNE as comparison. A real spatial message-passing encoder trained with label-free objective (e.g. GraphSAGE mean + contrastive or reconstruction loss) is required in v1.0; never label original three models as Spatial GNN.
- Glottolog labels allowed for declared cohort selection and post-hoc external evaluation; no labels, hierarchy, geography, node IDs, or reference-target features in primary embedding/clustering/anomaly training. Avoid selecting final hyperparameters by test/external labels. Distinguish reference discrepancy from unsupervised outliers.
- Never fabricate results, citations, Scopus status, sample sizes or performance. LDND is not bounded by 1; edge weight is not accuracy. No audio/phylogenetic/contact claims without appropriate evidence. Do not call languages abnormal or incorrect.
- Backend is source of truth; frontend displays exported artifacts with experiment ID, provenance, limitations. No fake live training. No network API keys or secrets in code. Static GitHub Pages only unless approved change.
- Codex: Use internal checkpoints without repeated approval within this scope. Stop dependent work at a failed gate, continue independent work, record evidence in backend docs/PROGRESS.md. Never rerun valid training without material changes. Ask before scope or license changes. Antigravity: design frontend only, preserve data contract and academic claims; test keyboard, mobile, no-data/error states.
- Do not declare 100% functional without full validation. Do not deploy or publish until authors approve, dataset licenses verified, experiments reproducible, and acceptance checks pass.
