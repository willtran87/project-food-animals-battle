# Repo Hygiene TODO

Last audited 2026-12-09. Baseline: `lint` (81 modules), `typecheck`, `test:unit`, and `test:smoke` all pass; `npm audit` reports 0 vulnerabilities.

## Done
- [x] Git repo + public GitHub remote; `main` branch.
- [x] `.gitignore` extended (env files, test artifacts, editor/OS cruft).
- [x] `.gitattributes`: LF normalization, binary assets marked.
- [x] `.editorconfig`, `.nvmrc` (Node 20).
- [x] CI workflow: lint → typecheck → unit audits → build → Playwright smoke.
- [x] GitHub Pages deploy workflow (Vite `base: './'` already works for the subpath).
- [x] Dependabot for npm (three + @types/three grouped) and GitHub Actions.
- [x] `npm test` now calls the sub-scripts, so they can't drift (it had already dropped `tactics.test.mjs`).
- [x] `test:setup` (Playwright Chromium) and `clean` scripts added.
- [x] README: replaced local `file:///` links; added badges, play link, full command list.
- [x] `repository` / `homepage` fields in `package.json`.

## Still open
- [ ] **LICENSE**: the repo is public but has no license, which means all rights are reserved by default. Pick one: MIT, or keep it proprietary and say so in the README.
- [ ] Splash layers are oversized for pixel art (0.2–1.9 MB PNGs at ≤1344×756). Run them through `oxipng`/`pngquant` or convert to WebP.
- [ ] Main bundle is ~750 KB (234 KB gzipped) and `chunkSizeWarningLimit: 1200` hides the warning. Consider code-splitting the title scene and arenas.
- [ ] The dev Tune Panel (`Backquote`) ships in the Pages build. Gate it behind `import.meta.env.DEV` or a `?tune` flag if it shouldn't be public.
- [ ] `tests/roster-contact-audit.mjs` runs only through a hidden `await import()` in `contact-audit.mjs`. List it explicitly or document it.
- [ ] Watch the modules closest to the 34 KB lint cap (e.g. `titans/basilisk-model.js` at 33.6 KB).
- [ ] `tsconfig.json`: `noImplicitAny: false`. Enable it incrementally.
- [ ] Dependency upgrades (now tracked by Dependabot): three 0.170 → 0.187, vite 6 → 8, typescript 5.7 → 7. Check `src/core/three-patches.js` when bumping three.
- [ ] Add `perf` test to CI once its budgets are known to hold on SwiftShader runners.
- [ ] Optional: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`, Prettier.
