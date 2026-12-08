# Backend Requests Log

Confirmed against `/Users/macbookpro/Music/projects/cookingsite/recipevoice-api/openapi.json` (`OpenAPI 3.1.0`, `160` paths, `191` operations).

## Already Present in `recipevoice-api`
- `GET /v1/flags` — public feature flags endpoint (`publicFlagsResponseSchema`).
- `POST /v1/recipes/my-state` — batch `{ liked, saved, downloaded }` lookup for recipe ID lists.
- `GET /v1/feed/continue-cooking` — returns active open cooking sessions with recipe summaries.
- `GET /v1/taxonomy/{cuisines,tags,diets,units,ingredients}` — taxonomy & ingredient autocomplete endpoints.
- `GET /v1/search/suggest`, `GET /v1/explore/categories`, `GET /v1/recipes/:idOrSlug/related`, `GET /v1/creators/:id/recipes`, `POST /v1/events`.

## Pending / Future Backend Requests (Mocked Locally Until Added)
1. **Block User (`POST /v1/users/{id}/block` & `DELETE /v1/users/{id}/block`)** — Needed by Profile `[⋯] -> Block` (Section 8.6 / 16).
2. **On-Demand ISR Revalidation Webhook** — Notify Next.js (`/api/revalidate`) when a recipe is published/updated/unpublished so `revalidateTag('recipe:<slug>')` purges immediately without waiting for TTL.
3. **Resumable Cooking Session List (`GET /v1/cooking-sessions?status=open&include=recipe`)** — While `GET /v1/feed/continue-cooking` covers feeds, `/r/[slug]` Start-Cooking conflict check would benefit from a filtered `recipe_id` query or returning `recipe_id` + `current_step` in one lightweight call.
4. **Resend Verification Email (`POST /v1/auth/resend-verification`)** — Needed by `/verify-email` `[Resend]` button and unverified-email banner (Section 8.9 / 6.1). Mocked in MSW until added to `recipevoice-api`.
5. **Analytics Event Kinds & Anonymous ID (`POST /v1/events`)** — OpenAPI currently accepts 13 `kind` values (`recipe_view`, `audio_*`, `step_*`, `cook_*`, `rescue_open`, `offline_download`) with required `recipe_id`. Frontend Section 11 also calls for `impression`, `save`, `like`, `share`, `question`, `sfx_play`, `search`, `search_click`, plus optional `anon_id` and `step_position`. Supported events map to `/v1/events`; unmapped event kinds are skipped locally until added.
6. **Expose User `prefs` on `GET /v1/me`** — `PATCH /v1/me` returns `prefs` (`avoid_allergens`, `units`, `diets`, `spice_level`), whereas `GET /v1/me` omits `prefs`. Frontend Stage 6 (`Allergen banner`) checks `prefs.avoid_allergens` when present on `/v1/me` (mocked in MSW until added).
7. **Saved Searches (`GET/POST/DELETE /v1/saved-searches`)** — Needed by Stage 12 `/search` `[Save this search]` (Section 8.5). Mocked in MSW until added.
8. **Pantry Staples in User Prefs (`prefs.pantry_staples`)** — Needed by Stage 12 `/fridge` `[Edit pantry staples]` & Stage 15 Settings Preferences (Section 8.5 / 8.8). Mocked on `/v1/me` MSW handlers until added.
9. **Add Individual Items to Shopping List (`POST /v1/shopping-lists/{id}/items`)** — OpenAPI currently exposes `add-recipe` only; Stage 12 `[Add missing to shopping list]` needs adding raw missing ingredients. Mocked in MSW until added.
10. **Cookbook Reorder & Family Visibility (`PATCH /v1/cookbooks/{cookbookId}/reorder`, `visibility: "family"`)** — Section 8.7 calls for drag/keyboard reordering of recipes inside a cookbook and `"family"` visibility alongside `"private" | "public"`. Mocked in MSW until added to `recipevoice-api`.
11. **Comment Edit, Tip Kind & Test Notification (`PATCH /v1/comments/{commentId}`, `kind: "tip"`, `POST /v1/notifications/test`)** — OpenAPI supports `DELETE /v1/comments/{commentId}` and `kind: "comment" | "question" | "answer"`, while Section 14 calls for author editing, tip posts, and sending a test notification. Mocked in MSW until added.
12. **Library & Settings Extensions (`GET /v1/users/handle-available`, `PATCH/merge/clear-checked` shopping list items, `POST /v1/me/export`, extended `prefs` & history recipe summaries)** — Section 8.7/8.8 requires live handle availability checks, item-level shopping list editing/merging/clearing, async export job trigger + polling, cooking-session recipe summaries, and audio/voice preference keys on `/v1/me`. Mocked in MSW until added.
13. **Studio Management Endpoints (`GET /v1/studio/recipes`, `POST /v1/recipes/{idOrSlug}/duplicate`, `POST /v1/recipes/{idOrSlug}/unpublish`, dashboard `insights` & `unanswered_questions`)** — Needed by Section 8.10 Studio Overview & Recipes Table. Mocked in MSW until added to `recipevoice-api`.
14. **Version Restore Endpoint (`POST /v1/recipes/{idOrSlug}/versions/{versionRef}/restore`)** — Section 8.10 Versions drawer allows creators to restore a prior snapshot into their draft. OpenAPI currently has `GET /v1/recipes/{idOrSlug}/versions` and `GET /v1/recipes/{idOrSlug}/versions/{versionRef}`; mocked restore in MSW.
15. **Step Media Timing Update (`PATCH /v1/step-media/{id}` `show_at_ms`/`hide_at_ms`) & Audio Denoise (`POST /v1/media/{id}/denoise`)** — Waveform Marker Editor updates `show_at_ms` and Audio Quality Coach triggers denoised audio processing. OpenAPI currently documents `alt_text` only on `PATCH /v1/step-media/{id}`; mocked both in MSW.

16. **Vault Invite Preview (`GET /v1/vault-invites/{token}`)** — OpenAPI currently exposes `POST /v1/vault-invites/{token}/accept`, whereas `/vault-invite/[token]` needs to preview `vault_name`, `inviter_name`, and `role` before the user chooses Accept or Decline. Mocked in MSW.
17. **User Layout Preferences (`PUT /v1/me` / `PATCH /v1/me` `prefs.layout`)** — Persist custom drag/reorder order across devices for Home feed sections, Cookbooks list, Shopping lists, Studio overview widgets, and Dawat dish lists (Section 5.9). Currently persisted in `localStorage` under `cookalong.layout.*.v1` until added to `recipevoice-api`.
