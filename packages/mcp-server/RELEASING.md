# Releasing `graphmyanything-mcp`

## One-time: npm trusted publishing (OIDC)

Carlos must configure npm **before** the first tag-driven publish:

1. Open [graphmyanything-mcp on npm](https://www.npmjs.com/package/graphmyanything-mcp) → **Package settings** → **Publishing access** / **Trusted publishers**.
2. Add **GitHub Actions** trusted publisher:
   - **Owner:** `casahome2000`
   - **Repository:** `graphmyanything`
   - **Workflow:** `publish-mcp.yml`
   - **Environment:** (leave empty unless you add one)
3. Remove the bootstrap **npm token** from org/user secrets once trusted publishing works — releases use OIDC only (`id-token: write`).

## Cut a release

1. Bump `version` in `package.json` and `server.json`, update `CHANGELOG.md`, merge to `master`.
2. **Release bookkeeping (GitHub + MCP Registry):** `.github/workflows/release-bookkeeping.yml` runs when `packages/mcp-server/package.json` changes on `master`. It idempotently creates tag `vX.Y.Z`, the GitHub release, and publishes `server.json` to the official MCP Registry (GitHub OIDC via `mcp-publisher`, no secrets). You can also run it manually from the Actions tab.
3. **npm:** After Carlos approves publish, push tag `mcp-vX.Y.Z` (prefix must be `mcp-v`). `.github/workflows/publish-mcp.yml` runs `npm publish --access public --provenance`.

Do not publish npm or registry manually from a laptop unless the workflow is broken.