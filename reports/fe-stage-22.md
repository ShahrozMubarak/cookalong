# Stage 22 Report — Heirloom Family Vaults

## Scope Implemented
- **Routes:** `/vaults` (vault list & create), `/vaults/[id]` (members, invites, role-restricted owner/contributor actions, family recipes, PDF book export polling), `/vault-invite/[token]` (invite preview, accept & decline).
- **Role & Privacy Rules:** Non-members visiting `/vaults/[id]` (verified on `v0000000-0000-4000-8000-000000000099`) receive a `404` and a neutral Not Found state without revealing existence. Contributors can add family recipes and export books but cannot rename, delete, or send invites.
- **Heirloom Fields:** Added inline heirloom recipe creation in `/vaults/[id]` and conditional heirloom attribution fields (`cook_name`, `relation`, `story`, handwritten recipe photo upload) inside `RecipeBuilderClient` (`Details` tab) when `visibility === "family"`.
- **Book Export:** `POST /v1/vaults/{id}/export-book` followed by `GET /v1/exports/{id}` status polling until `ready` with `[Download PDF]` link backed by `/api/v1/exports/:id/download`.
- **Backend Gap Logged:** Logged `GET /v1/vault-invites/{token}` preview endpoint as item #16 in `reports/backend-requests.md`.

## Verification Results
- `corepack pnpm --filter @cookalong/web exec vitest run src/features/vaults/vaults.test.tsx`: **3/3 passed**.
- `corepack pnpm lint`: **0 errors, 0 warnings**.
- `corepack pnpm typecheck`: **0 errors**.
- `corepack pnpm build`: **0 errors** (51 routes).
- `corepack pnpm --filter @cookalong/web exec playwright test tests/e2e/stage-22-vaults.spec.ts`: **2/2 passed** (`desktop` 3.4s, `mobile` 3.3s), zero page errors.
- Screenshots saved in `reports/screens/stage-22/`.
