# Arsip rencana v0.1

Rencana awal ini mendahului persetujuan A–J. Lihat [status aktual dan sisa pekerjaan](PROGRESS.md) untuk v1.0.

| Tahap | Pekerjaan | Acceptance criteria |
|---|---|---|
| M0 (selesai sebagian) | Preservasi dan scaffold | 22 hash asli lulus; ZIP utuh; frontend membaca export asli; training/browser E2E belum dites. |
| M1 | Provenance/reproducibility | Dapatkan Newick asli, versi data dan izin kelompok; lock dependency; reproduce ke folder run terpisah; catat seed dan perbedaan hasil. |
| M2 | Perbaikan data & distance | Peta 40 Parameter_ID diverifikasi; audit cleaning/token ASJP; missingness, loan, historical flags; compare 38 vs 40 pada cohort sama dan cohort baru; uji LDN/LDND terhadap implementasi referensi. |
| M3 | Graph | Deterministic ties, valid-pair mask, no invalid distances; union/mutual k=5,10,15,20,25,30; catat isolates/MST, density, degree/hubness, stability; pilih konfigurasi berdasar kriteria tanpa label. |
| M4 | Baseline | Re-run Node2Vec, GraRep, SDNE; PCoA/MDS atau spectral, raw features, simple mean, optional Leiden; common split/seeds/dimensions; audit loss/grad SDNE. |
| M5 | Spatial GNN | GraphSAGE mean (1–2 layers, tunable hidden/embedding dims), learned weights; objective label-free (contrastive pairs sampled train graph, or adjacency reconstruction); no Glottolog/geography as model input; unit tests on mean/message direction and learning; verify loss finite and embedding noncollapsed. |
| M6 | Clustering | Ward on normalized vectors and optional HDBSCAN, use embedding full dimensions not UMAP for clustering; selection by internal metrics + stability; assess cluster range boundaries and reproducibility; external Glottolog NMI/ARI post-hoc only. |
| M7 | Anomaly | LOF + Isolation Forest on embedding; report rank/score, threshold sensitivity and overlap across runs; preserve reference margin separate (leave-one-out centroid); evidence cards from raw word forms/shared concepts; inspect missingness and degree confounding. |
| M8 | Evaluation | Predeclare metrics, splits, paired comparisons; multiple seeds and graph/lexical bootstrap; external labels only post-hoc, no claims of accuracy without ground truth. |
| M9 | Export | Versioned artifact schema, coverage/missingness, all-pair distances if valid, models/metrics/anomalies, evidence/source IDs; validate Python vs frontend. |
| M10 | UI/UX | Antigravity builds design system, responsive graph explorer and language/word comparison, cluster/anomaly evidence, methods. Read-only until verified. |
| M11 | Testing/deploy | Unit/integration/E2E, mobile/accessibility, load performance, no fake functions; static relative base for Pages, user approval and license gate before publication. |
| M12 | Report/manuscript | Weekly progress log, report with reproducible methods, prior art, fair results, limitations, author agreement, research gap validated. |

## Experimental protocol proposed
- Primary research question: does spatial message passing improve robust, interpretable clustering/outlier ranking versus direct lexical representations and topology-only baselines?
- Feature extraction: per-concept ASJP symbol n-grams (document tokenization, missing mask, normalized counts); compare missing-mask included/excluded; no categorical family code or identifier as training feature. Fit preprocessing only on appropriate training inputs. For edge holdout avoid graph-derived features computed on held-out edges; direct LDND baseline is source of graph, so link reconstruction is not independent linguistic discovery.
- Embedding objective: GraphSAGE mean aggregator `m_i=mean(h_j)` and `h_i'=sigma(W_self h_i + W_neigh m_i + b)`; 64-dim baseline parity candidate. Define positive/negative sampling and loss. Full-graph embedding for exploratory clustering separately from train-only graph for held-out link tasks. Validation for tuning, test only final. Keep graph weights explicit: standard mean is unweighted; weighted mean requires separate ablation and label.
- Evaluate repeated seeds and repeated edge splits if reporting link prediction; common splits, connectivity constraints documented; compare Common Neighbors, Adamic-Adar, and LDND source reference. Do not claim AUC as percent language similarity.
- Evaluate stability of cluster assignments with pairwise ARI across runs, bootstrap concepts (sample concepts with replacement), coverage-stratified analyses, rank stability of anomalies (Spearman and top-k Jaccard). Use same cohort for apples-to-apples comparisons; external labels only for descriptive NMI/ARI with coverage. No reference leakage via tuning.
- Anomaly validation: no true labels, so no claimed anomaly precision/recall on real data. Synthetic perturbations ONLY as separately labeled stress test (not replacement for real dataset); linguistic review of candidates and negative controls. Report confidence as stability/evidence, not fabricated probabilities.
- Important: distinguish lexical resemblance, historical relatedness, language contact and audio pronunciation. No causal claim from coordinates or embeddings.

## Handoff sequence
Open main folder in Codex. First task: inspect docs and original code, verify baseline, reproduce blocker report, no edits to original. Ask for a change plan for M1/M2 before implementing. Antigravity gets frontend folder and schema only once ready; preserve actual data and annotations. Do not target model name-specific capabilities; choose available reasoning effort. Do not deploy automatically.
