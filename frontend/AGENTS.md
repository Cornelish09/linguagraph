# LinguaGraph frontend v2

The user authorized a full local frontend redesign after approval of schema v2. Production is a static Vite build using React and one active Three.js canvas. No server API, push, deployment, secrets or publication without separate authorization.

- Read README.md and PROGRESS.md before changing the interface. Backend is read-only. Never run training for UI work.
- Load the identified experiment through src/store.jsx. Verify resource identities and digests. Keep preview v1 files separate and out of dist. Never hardcode benchmark outcomes, replace missing values with zero or align cluster IDs across runs.
- Derive only documented visualizations via tools/prepare.py. Distinguish research, derived layout and educational controls. Check the default neural update against stored embeddings before reporting.
- Keep accessible semantic alternatives, 2D fallback, native scroll, motion preferences and relative links. Clean up contexts, timers, listeners and workers. Run npm test, npm run build and npm run qa after meaningful changes. Keep screenshots under qa/ only.
