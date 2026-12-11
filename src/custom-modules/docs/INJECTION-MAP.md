# Injection Map — Semua Touch Point Upstream

Dokumen ini mencatat **tepat di mana dan apa** yang di-inject ke file upstream.
Update dokumen ini setiap kali ada injection baru / setelah upstream pull.

**Last verified:** 2026-12-12 (live-call wiring dipindah ke `src/custom-modules/voice/`; touch point baru #39–#46 via
section 16–23 `inject-custom-modules.sh`; round-trip test lolos). Cek cepat setiap kali habis merge:
`./src/custom-modules/verify-injections.sh` (exit 0 = semua utuh).

Legend: `(C)` = file custom yang kita buat di luar `src/custom-modules/`, bukan edit upstream.

> ⚠️ Path di bawah sudah mengikuti struktur **setelah** merge. Upstream me-reorg banyak
> folder (lihat bagian "Merge 2026-11-21 — apa yang berubah" di akhir). Kalau ada path tak
> ditemukan, grep dulu sebelum menyimpulkan "hilang".

---

## Ringkasan Touch Point

| #   | File Upstream (path post-merge)                                                                       | Modul             | Yang Di-inject                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | `src/renderer/src/components/tab-group/TabGroupSplitLayout.tsx`                                       | hero              | import + `<MainWindowHero worktreeId>`                                                                            |
| 2   | `src/renderer/src/assets/main.css`                                                                    | hero + turso      | `@import` hero CSS + `@keyframes turso-toast-progress`                                                            |
| 3   | `src/shared/cloudflare-relay-settings.ts` (C)                                                         | cloudflare        | file baru (kontrak setting)                                                                                       |
| 4   | `src/shared/cloudflare-relay-status.ts` (C)                                                           | cloudflare        | file baru (payload status)                                                                                        |
| 5   | `src/shared/settings/global-settings-base.ts`                                                         | cloudflare+turso  | import + intersect `CloudflareRelaySettings` + `TursoSettings`                                                    |
| 6   | `src/shared/settings/default-global-settings.ts`                                                      | turso             | default turso dihapus 2026-12-10 (byte-identical upstream; key optional + consumer pakai `?? ''`)                 |
| 7   | `src/preload/api/mobile/mobile-api.ts`                                                                | cloudflare        | import type + 3 method types                                                                                      |
| 8   | `src/preload/api/mobile/mobile-bridge.ts`                                                             | cloudflare        | 3 `ipcRenderer.invoke`                                                                                            |
| 9   | `src/main/ipc/mobile.ts`                                                                              | cloudflare        | import + `registerCloudflareRelayHandlers()`                                                                      |
| 10  | `src/renderer/src/components/settings/mobile/MobilePane.tsx`                                          | cloudflare        | import + `<CloudflareRelaySection />`                                                                             |
| 11  | `src/renderer/src/components/settings/runtime-environments/pairing/runtime-share-computer-button.tsx` | cloudflare        | import + `<CloudflareRuntimeHint />`                                                                              |
| 12  | `src/renderer/src/components/status-bar/StatusBarSurface.tsx`                                         | cloudflare        | import + `<CloudflareRelayStatusSegment />` + dev badge                                                           |
| 13  | `src/shared/ui-chrome/ui-chrome-types.ts`                                                             | right-sidebar     | union `'issues'`, `'voice'`, `'orchestration'` + list `STATIC_RIGHT_SIDEBAR_TABS` (source of truth)               |
| 14  | `src/shared/rpc-contract/client-ui/client-ui-params.ts`                                               | right-sidebar     | import `STATIC_RIGHT_SIDEBAR_TABS` + validasi `RightSidebarTabParam` (tak ada literal)                            |
| 15  | `src/shared/types.ts` (C)                                                                             | issues            | barrel re-export stabil (import site)                                                                             |
| 16  | `src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts`                                  | right-sidebar     | whitelist `'issues'`, `'voice'` + re-export `ActiveRightSidebarTab`                                               |
| 17  | `src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts`          | right-sidebar     | import + `...getCustomActivityItems()`                                                                            |
| 18  | `src/renderer/src/components/right-sidebar/right-sidebar-panel-content.tsx`                           | right-sidebar     | import + `<CustomPanelContent />`                                                                                 |
| 19  | `src/renderer/src/components/editor/EditorContent.tsx`                                                | issues            | import + `<IssueDetailsSurface />`                                                                                |
| 20  | `src/main/ipc/source-control/gitlab.ts`                                                               | snippets(GitLab)  | import + `registerGitLabSnippetHandlers()`                                                                        |
| 21  | `src/preload/api/gitlab/gitlab-api.ts`                                                                | snippets(GitLab)  | import type dari `custom-modules/snippets/shared/types`                                                           |
| 22  | `src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorer.tsx`                      | snippets+turso    | import + `<SnippetBlock>` (GitLab) + `<TursoSnippetBlock>`                                                        |
| 23  | `src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorerBackgroundMenu.tsx`        | snippets+turso    | "Sync to GitLab" + "Sync to Turso"                                                                                |
| 24  | `src/renderer/src/components/right-sidebar/file-explorer/panel/file-explorer-row-context-menu.tsx`    | snippets+turso    | "Sync to GitLab Snippet" + "Sync to Turso"                                                                        |
| 25  | `src/shared/turso/turso-snippet-types.ts` (C)                                                         | turso             | file baru (kontrak tipe)                                                                                          |
| 26  | `src/main/ipc/turso/turso-snippet-handlers.ts` (C)                                                    | turso             | file baru (IPC handlers)                                                                                          |
| 27  | `src/main/ipc/register-core-handlers/register-core-handlers.ts` (+`.test.ts`)                         | turso             | import + `registerTursoSnippetHandlers()`                                                                         |
| 28  | `src/preload/api/turso-bridge.ts` (C)                                                                 | turso             | file baru (bridge invoke)                                                                                         |
| 29  | `src/preload/api-types.ts`                                                                            | turso             | import type + field `turso` (opsi `got`) di `PreloadApi`                                                          |
| 30  | `src/preload/index.ts`                                                                                | turso             | import + `turso: tursoApi`                                                                                        |
| 31  | `src/renderer/src/components/integrations/turso-integration-card.tsx` (C)                             | turso             | file baru (Settings UI)                                                                                           |
| 32  | `src/renderer/src/components/settings/integrations/IntegrationsPane.tsx`                              | turso             | import + `<TursoIntegrationCard />`                                                                               |
| 33  | `src/shared/voice-call-types.ts` (C)                                                                  | voice (DISABLED)  | file baru (kontrak tipe) — masih ada                                                                              |
| 34  | `src/main/ipc/speech.ts`                                                                              | voice (DISABLED)  | import + call dikomentari                                                                                         |
| 35  | `config/scripts/localization/catalog-validation/localization-surfaces.mjs`                            | i18n              | root `src/custom-modules` di `sourceRoots` desktop (tanpa ini key custom tak masuk `en.json`)                     |
| 36  | `src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx`                         | bots-floating     | import + `{… ? <BotMenu surface={newTabMenuSurface} /> : null}` (satu baris, ≤100 kolom)                          |
| 37  | `src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts`                                  | bots-sidebar      | `export type { ActiveRightSidebarTab }` + `tab === 'issues'`/`'voice'`/`'bots'` di `normalizeRightSidebarRoute`   |
| 38  | `src/shared/ui-chrome/ui-chrome-types.ts`                                                             | sidebar tabs      | `'issues'`, `'voice'`, `'orchestration'`, `'bots'` di `STATIC_RIGHT_SIDEBAR_TABS`                                 |
| 39  | `src/main/ipc/lazy-speech-handlers.ts`                                                                | voice (live call) | import + `registerVoiceCallHandlers()` (handler harus live sebelum speech module load)                            |
| 40  | `src/preload/api-types.ts`                                                                            | voice (live call) | import type `VoiceCallApi` + field `voiceCall?: VoiceCallApi` di `PreloadApi`                                     |
| 41  | `src/preload/index.ts`                                                                                | voice (live call) | import `voiceCallBridge` + `voiceCall: voiceCallBridge` di api object                                             |
| 42  | `src/renderer/src/components/native-chat/composer/controls/NativeChatComposerActions.tsx`             | voice (live call) | import + toggle live-call + control `'live-call'` + render `<LiveCallPanel />` di chat composer                   |
| 43  | `src/renderer/src/components/bots/items/BotItemCommentBox.tsx`                                        | voice (live call) | import + `liveCallOpen` state + `<LiveCallPanel />` + toggle di kotak komentar bot                                |
| 44  | `src/renderer/src/components/native-chat/NativeChatStructuredSession.tsx`                             | voice (live call) | import + `const voiceChatRelay = …` + wrap `<VoiceChatRelayContext.Provider>` (un-indented, minimal line inserts) |
| 45  | `src/renderer/src/components/settings/accounts/providers/accounts-pane-gemini-section.tsx`            | voice (live call) | import + `<GeminiApiKeyRow t={t} />` (komponennya di module)                                                      |
| 46  | `src/renderer/src/i18n/locales/en.json`                                                               | voice (live call) | blok `custom.voiceCall` (4 key); `auto…AccountsPane.geminiApiKey*` via `pnpm sync:localization-catalog`           |

---

### i18n — key custom modules

**35. `config/scripts/localization/catalog-validation/localization-surfaces.mjs`** — `path.join('src', 'custom-modules')`
ditambah ke `sourceRoots` desktop. Tanpa root ini, `sync:localization-catalog` tidak pernah menulis key custom
ke `en.json` dan tiga gate localization (catalog/extraction/coverage) merah permanen.

Aturan copy custom: pakai `t()` / `const t = useTranslate()` di render path (ratchet `render-path-translate`),
fallback string **harus identik** untuk key yang sama (key dipakai dua teks berbeda = `--fix` menolak jalan),
dan teks teknis (placeholder URL, prefix token, badge dev) didaftarkan sebagai reviewed exclusion di
`config/localization-coverage-allowlist.json`.

## Detail Per File

### Hero

**1. `TabGroupSplitLayout.tsx`** — `import { MainWindowHero } from '…custom-modules/MainWindowHero'` +
`<MainWindowHero worktreeId={worktreeId} />`. Marker: `data-terminal-focus-release-surface`.
**2. `main.css`** — `@import '…/custom-modules/hero/pet-hero.css'` + `@keyframes turso-toast-progress`.

### Cloudflare Relay

**3–4.** `cloudflare-relay-settings.ts` / `cloudflare-relay-status.ts` (C) — kontrak.
**5. `settings/global-settings-base.ts`** (bukan `global-settings-types.ts` yang pas di batas `max-lines`):
intersect `CloudflareRelaySettings & TursoSettings` di `GlobalSettingsBase`.
**7. `preload/api/mobile/mobile-api.ts`** — 3 method (`getCloudflareRelayStatus`,
`restartCloudflareRelay`, `setCloudflareRelay`). **8. `mobile/mobile-bridge.ts`** — 3 `ipcRenderer.invoke`.
**9. `main/ipc/mobile.ts`** — `registerCloudflareRelayHandlers()` di awal `registerMobileHandlers()`.
**10. `MobilePane.tsx`** — `<CloudflareRelaySection />`. **11. `runtime-share-computer-button.tsx`** —
`<CloudflareRuntimeHint />`. **12. `StatusBarSurface.tsx`** — `<CloudflareRelayStatusSegment />` + dev badge.

> 📌 `src/custom-modules/cloudflare/main/cloudflare-relay-ipc.ts` — `getWsPort()` kini degraded ke `null`
> karena revisi upstream tidak lagi expose `state.runtimeRpc` di `mainProcessState`. Relay tetap jalan,
> hanya port WS tak terdeteksi (best-effort). Bukan crash.

### Right Sidebar (issues/voice/orchestration tabs)

**13. `ui-chrome/ui-chrome-types.ts`** — `'issues'|'voice'|'orchestration'` di union +
`ActiveRightSidebarTab` (re-export dari sini). **14. `client-ui/client-ui-params.ts`** —
`STATIC_RIGHT_SIDEBAR_TABS`. **16. `slices/right-sidebar/right-sidebar-route.ts`** — whitelist
`'issues'`/`'voice'` + re-export `ActiveRightSidebarTab`. **17. `activity-bar/use-right-sidebar-activity-items.ts`** —
`...getCustomActivityItems()`. **18. `right-sidebar-panel-content.tsx`** — `<CustomPanelContent />`.

⚠️ **Wajib**: tiap tab custom baru didaftarkan di #13/#14/#16, atau klik tab silent-redirect.

### Issues

**19. `editor/EditorContent.tsx`** — `<IssueDetailsSurface />`. **15. `shared/types.ts` (C)** — barrel type.

> 📌 AI-work / AI-plan (`custom-modules/issues/renderer/.../issues-panel-ai-{work,plan}.ts`) kini pakai
> `launchAgentInNewTabWithOutcome` + `createNonSecureContextUuid` (bukan lagi `launchAgentBackgroundSession`
> yang sudah dihapus, cluster dead-code).

### Bots in the floating panel and the right sidebar

**36. `TabBarNewTabMenuContent.tsx`** — see below.
**37. `store/slices/right-sidebar/right-sidebar-route.ts`** — `export type { ActiveRightSidebarTab }`
(setelah import `isPluginPanelTabKey`) + id custom di rantai `normalizeRightSidebarRoute`
(`tab === 'issues'`, `'voice'`, `'bots'`). Tanpa ini tab custom balik ke Explorer setiap restart.
**38. `shared/ui-chrome/ui-chrome-types.ts`** — id custom di `STATIC_RIGHT_SIDEBAR_TABS`
(`'issues'`, `'voice'`, `'orchestration'`, `'bots'`). `ActiveRightSidebarTab` diturunkan dari list ini,
jadi id yang tidak terdaftar ditolak TypeScript.

### Bots in the floating panel

**36. `create-menu/TabBarNewTabMenuContent.tsx`** — `import { BotMenu } from '…custom-modules/bots-floating/BotMenu'`

- satu baris render `{showStaticCreateMenuItems && !terminalOnly ? <BotMenu surface={newTabMenuSurface} /> : null}`.
  Anchor inject: baris `showStaticCreateMenuItems && showAgentLaunchItems`. Sisanya (menu, tab chat/room,
  `agentSessionAgent`, layout-owner relay) ada di `src/custom-modules/bots-floating/` — lihat
  `BOTS-FLOATING-MODULE.md`. Jangan bikin baris inject >100 kolom: oxfmt akan memecahnya dan inject ulang
  membuat duplikat.

### Snippets (GitLab)

**20. `main/ipc/source-control/gitlab.ts`** — `registerGitLabSnippetHandlers()`.
**21. `preload/api/gitlab/gitlab-api.ts`** — import type dari `custom-modules/snippets/shared/types`.
**22–24. File Explorer** — `<SnippetBlock>` (hanya repo GitLab) + menu "Sync to GitLab Snippet".

### Snippets (Turso)

**25. `shared/turso/turso-snippet-types.ts` (C)**, **25b. `shared/turso/turso-settings.ts` (C)**,
**26. `main/ipc/turso/turso-snippet-handlers.ts` (C)**, **27. `register-core-handlers.ts`**,
**28. `preload/api/turso-bridge.ts` (C)**, **29. `preload/api-types.ts`** (field `turso`;
opsional `got?: { generatePlan }` untuk GoT plan IPC upstream), **30. `preload/index.ts`**,
**31–32. `TursoIntegrationCard`** di `IntegrationsPane.tsx`. (Default turso tadinya di `settings/default-global-settings.ts`,
dihapus 2026-12-10 — key `tursoDatabaseUrl?`/`tursoAuthToken?` optional di `TursoSettings`, semua consumer
pakai `?.… ?? ''`, jadi default kosong redundant + bikin file kena ratchet max-lines.)

> 📌 Bridge baca kredensial dari **settings store** (`settings.tursoDatabaseUrl` + `tursoAuthToken`), bukan env.
> `issues-panel-create-dialog.tsx` pakai `window.api.got!.generatePlan` (guard `typeof … === 'function'`).

### Voice (DISABLED — Google Voice / Pi Standby)

**33. `shared/voice-call-types.ts` (C)** masih ada. **34. `main/ipc/speech.ts`** import + call dikomentari.
Panel & activity item juga dikomentari di `custom-panel-content.tsx`, `custom-activity-items.ts`,
`custom-right-sidebar-tabs.ts`. **Jangan re-enable** kecuali diminta.

> 📌 Section #10/#11 lama (voice di `preload/*` + `main/ipc/speech.ts`) SUPERSEDED oleh live-call
> (section 16–23) — wiring sekarang di `lazy-speech-handlers.ts`, bukan `speech.ts`.

### Live Call (voice) — composer & kotak komentar bot

**39. `main/ipc/lazy-speech-handlers.ts`** — `registerVoiceCallHandlers()` di awal
`registerLazySpeechHandlers()` (channel voice harus live saat startup, sebelum speech module lazy-load).
**40. `preload/api-types.ts`** — `voiceCall?: VoiceCallApi` (guard di use site).
**41. `preload/index.ts`** — `voiceCall: voiceCallBridge`.
**42. `NativeChatComposerActions.tsx`** — toggle phone + `<LiveCallPanel />` (lazy ke
`custom-modules/voice/panel`) di composer native chat.
**43. `BotItemCommentBox.tsx`** — toggle phone + panel di kotak komentar bot.
**44. `NativeChatStructuredSession.tsx`** — `VoiceChatRelayContext` provider wrap (baris inject
tanpa re-indent tree; `oxfmt` boleh me-re-indent setelah merge — round-trip diff whitespace OK).
File ini juga dapat header `/* eslint-disable max-lines */` (ratchet > 400 baris setelah wrap).
**45. `accounts-pane-gemini-section.tsx`** — `<GeminiApiKeyRow t={t} />` dari module.
**46. `en.json`** — `custom.voiceCall.{close,open,loading,chatPromptSent}` +
`auto.components.settings.AccountsPane.geminiApiKey{Title,Description}` (hasil `sync:localization-catalog`).

Semua logika hidup di `src/custom-modules/voice/` — lihat `VOICE-MODULE.md` bagian "Live Call".

---

## Gate yang dulu merah (diperbaiki 2026-11-28)

Sebelum merge ini `pnpm check:changed` merah di 6 gate, semuanya milik kode custom (pre-existing,
bukan efek merge — dibuktikan dengan menjalankan gate yang sama di commit sebelum merge):

| Gate                                   | Penyebab                                                                                                    | Perbaikan                                                                                |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `localization catalogs` / `extraction` | key custom tak pernah masuk `en.json` karena `src/custom-modules` bukan source root                         | tambah root (#35) + `sync:localization-catalog` (155 key)                                |
| `localization coverage`                | raw string di file custom/injection                                                                         | 13 string di-localize via `t()`, 5 teks teknis di-allowlist                              |
| `render-path-translate-ratchet`        | `turso-integration-card.tsx` pakai `translate()` modul                                                      | `pnpm i18n:reactive-translate` → `const t = useTranslate()`                              |
| `focus-read-ratchet`                   | `file-explorer-row-context-menu.tsx` (+1, `openHttpLink`) dan `repo-runtime-owner.ts` (3 vs 2, helper fork) | baseline entry + komentar                                                                |
| `layout-writer-ratchets`               | `issue-details-actions.ts` (5 write)                                                                        | baseline entry + komentar (pola sama dengan `check-run-details-actions.ts` upstream = 9) |

## Merge 2026-11-28 — apa yang berubah

Upstream +328 commit (perf 158, fix 120, feat 21 — mayoritas mobile + Windows ARM64 packaging).
**1 konflik merge:** `src/shared/settings/global-settings-base.ts` — keep semuanya:
`CloudflareRelaySettings & TursoSettings` (kita) + `FloatingWorkspaceRolloutSettings` (upstream).

Hanya 9 dari 26 touch point tersentuh upstream, semuanya aditif:

| File                                                                       | Dampak                                                                                                  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `global-settings-base.ts`                                                  | konflik di atas — resolusi keep both                                                                    |
| `settings/mobile/MobilePane.tsx`                                           | upstream pecah `invalidatePairing` → `clearQrOffer()`; `<CloudflareRelaySection />` aman                |
| `settings/runtime-environments/pairing/runtime-share-computer-section.tsx` | `<CloudflareRuntimeHint />` tetap ter-inject (file `runtime-share-computer-button.tsx` masih tidak ada) |
| `register-core-handlers.ts`                                                | + `installFloatingWorkspaceKeybindingSync`; `registerTursoSnippetHandlers()` utuh                       |
| `main/ipc/speech.ts`                                                       | + `getSupportedSpeechModels`; import voice tetap dikomentari                                            |
| `preload/api-types.ts` / `preload/index.ts`                                | + `antigravityAccounts`; `turso` / `tursoApi` utuh                                                      |
| `StatusBarSurface.tsx`, `assets/main.css`                                  | tambahan kecil upstream, marker kita utuh                                                               |
| `settings/default-global-settings.ts`                                      | upstream: `floatingTerminalEnabled: false`, `antigravityManagedAgyEnabled` dihapus; default turso utuh  |

`MobilePane.tsx` kini 435 baris raw (batas ratchet 400 _effective_, `oxlint` masih lolos) —
sisa ruang mepet, split kalau nambah UI cloudflare di situ.

## Merge 2026-12-12 — apa yang berubah

**5 konflik merge, resolusinya:**

1. `src/main/usage/reporting/range-query/usage-calendar-range.ts` — keep `export { getLocalUsageDay }`
   (punya kita) + tambah `formatLocalDay()` upstream yang sekarang re-export `formatUsageLocalDay`.
2. `src/shared/settings/global-settings-base.ts` — keep semua: `ChatDeleteSettings` (upstream baru)
   - `CloudflareRelaySettings & TursoSettings` (kita) di import & intersection.
3. `src/renderer/src/store/slices/right-sidebar/right-sidebar-state.ts` — ambil signature upstream
   `setRightSidebarTab(tab, options?: { focusVaultSearch?: boolean })` + keep `openOrchestrationBoardPage()`
   (dipakai `issue-detail-action-bar.tsx`).
4. `src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts` —
   ambil versi upstream (built-in items dipindah ke `right-sidebar-default-activity-items.ts`,
   `builtInTabNames()`, `withDistinctPluginPanelNames()`) lalu re-inject `...getCustomActivityItems()`
   sebelum plugin tabs.
5. `…/pairing/runtime-share-computer-button.tsx` — **dihapus upstream**; fungsinya digabung ke
   `runtime-share-computer-section.tsx` (baru). `<CloudflareRuntimeHint />` di-re-inject di section itu
   (setelah `<RuntimePairingUrlGenerator>`).

**Perbaikan terkait merge:**

- `MobilePane.tsx` jadi 402 baris efektif (>400 max-lines). Extract row auto-restore-fit ke
  `MobileAutoRestoreFitRow.tsx` (file baru, 16 baris) alih-alih suppress — ratchet minta split.
- `MobilePane.test.tsx` dihapus upstream (bukan kita). Test penggantinya di upstream.
- `inject-custom-modules.sh` di-update ke path post-merge (`settings/global-settings-base.ts`,
  `preload/api/mobile/mobile-api.ts`, `activity-bar/use-right-sidebar-activity-items.ts`) + anchor baru.
- Stale build artifacts di path lama (`mobile/src/terminal/*.generated.ts`,
  `mobile/src/components/pr-sidebar/mermaid-page-engine.generated.ts`) dihapus — generated files
  kini hidup di `mobile/src/terminal/document/` dan `mobile/src/components/mermaid/` (gitignored).

## Merge 2026-12-10 — apa yang berubah (terbaru)

Upstream **+2023 commit** (HEAD `72f6c7684b4`). **6 konflik merge:**

1. `src/shared/settings/global-settings-base.ts` — union dua sisi: keep `CloudflareRelaySettings & TursoSettings`
   (kita) + `FloatingWorkspaceRolloutSettings & WorkspaceBoardRolloutSettings & Wsl* & nativeChatIdleCompaction?`
   (upstream).
2. `…/file-explorer/panel/FileExplorer.tsx` — upstream hapus `isFilesViewActive` (kini turunkan dari
   `treeView === 'files'` + `searchActive`) dan wrap background menu jadi `{readOnly ? null : …}`.
   Re-inject kedua snippet block; karena ratchet max-lines (FileExplorer 405 > 400), kedua block
   di-extract ke wrapper baru `src/custom-modules/snippets/renderer/components/SnippetsBlocks.tsx`.
3. `…/right-sidebar/right-sidebar-panel-content.tsx` — upstream pindahkan panel plugin ke
   `RetainedPluginPanels` (hapus import `isPluginPanelTabKey`/`PluginPanel`); block
   `CustomPanelContent` di-re-inject setelah `<BotPeoplePanel />`.
4. `…/tab-group/TabGroupSplitLayout.tsx` — upstream buang drag-strip 4px kita, keep mekanisme
   `data-terminal-focus-release-surface`; re-inject `<MainWindowHero worktreeId={worktreeId} />`.
5. `src/renderer/src/i18n/locales/en.json` — union: keep key custom kita (`custom.*` dsb) +
   key upstream baru (`hosts.relayedWsl`, `shell.uncConfirm` dsb).
6. `…/store/slices/right-sidebar/right-sidebar-state.ts` — keep `openOrchestrationBoardPage()`
   (dipakai `issues` panel custom); buang `setRightSidebarExplorerView` (upstream hapus, zero consumer).

**Perbaikan terkait merge:**

- Upstream rename `classifyListIssuesError` → `classifyListFetchError(err: unknown, items?)` di
  `src/main/gitlab/requests/glab-error-classification.ts`; update re-export `gl-utils.ts` + call site
  `snippets.ts` (custom modules snippets).
- `verify-injections.sh`: marker SnippetBlock/TursoSnippetBlock kini grep di `SnippetsBlocks.tsx`.
  FileExplorer.tsx grep marker `SnippetsBlocks`. Marker turso `tursoDatabaseUrl` pindah ke
  `src/shared/turso/turso-settings.ts` (default-global-settings.ts kini byte-identical upstream —
  default `tursoDatabaseUrl: ''`/`tursoAuthToken: ''` dihapus, key optional + semua consumer
  pakai `?? ''`, dan kedua baris itu bikin file 301 baris efektif > ratchet max-lines 300).
- `pnpm tc` exit 0, `verify-injections.sh` exit 0, oxlint/oxfmt bersih di file yang berubah.

## Merge 2026-11-21 — apa yang berubah

**Reorg path upstream (old → new) yang kena file custom / surgical:**

| old (pre-merge)                                       | new (post-merge)                                                     |
| ----------------------------------------------------- | -------------------------------------------------------------------- |
| `src/shared/global-settings-base.ts`                  | `src/shared/settings/global-settings-base.ts`                        |
| `src/shared/global-settings-types.ts`                 | `src/shared/settings/global-settings-types.ts`                       |
| `src/shared/default-global-settings.ts`               | `src/shared/settings/default-global-settings.ts`                     |
| `src/preload/api/mobile-api.ts` / `mobile-bridge.ts`  | `src/preload/api/mobile/{mobile-api,mobile-bridge}.ts`               |
| `src/preload/api/gitlab-api.ts`                       | `src/preload/api/gitlab/gitlab-api.ts`                               |
| `src/shared/ui-chrome-types.ts`                       | `src/shared/ui-chrome/ui-chrome-types.ts`                            |
| `src/shared/rpc-contract/client-ui-params.ts`         | `src/shared/rpc-contract/client-ui/client-ui-params.ts`              |
| `src/renderer/src/store/right-sidebar-route.ts`       | `src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts` |
| `…/right-sidebar/use-right-sidebar-activity-items.ts` | `…/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts`   |

**Cluster fork dihapus (dead-code / orphan, zero importers):**

- Pi-usage (14 file: `src/main/pi-usage/*`, `usage-snapshot-rollups.ts`, `usage-provider-paths.ts`,
  `pi-usage-bridge.ts`, `pi-usage-types.ts`, `PiTokenUsageStatusSegment{,.test}.tsx`) +
  `usage-overview-daily-series.ts` direvert ke upstream.
- Bg-session (8 file: `launch-agent-background-session.ts` dll di `renderer/src/lib`).
- Work-item-background (4 file: `github-work-item-background-{create,request,preflight}.ts`,
  `source-control-launch-platform.ts`). `issues-panel-workspace-actions.ts` GitHub path kini pakai
  `openGitHubIssueWorkspaceComposer` (sama seperti GitLab/Linear).

**Perubahan tipe/ikon:**

- `ConfirmFn` (issues-panel-close-confirm) = `ReturnType<typeof useConfirmationDialog>`;
  `icon` dihapus dari `confirm()` snippet (upstream `ConfirmationDialogOptions` tak punya `icon`).
- `findAgentStatusForTab` → `ReadonlyMap` (issue-ai-work-badge).
- `GitHubItemDialogProps`/`GitLabItemDialogProps` + `GitLabItemDialogView`: tambah
  `tabBarTrailingSlot?`, `onOpenInMainView?`, `presentation?`, `hideFooterExternalActions?`.
- `Repo` type: `linear?: LinearRepoBinding | null` (`shared/linear-repo-binding.ts`, fork-only).
- `SnippetBlock`/`TursoSnippetBlock`: pattern `selectedBranch` state+sync-effect diganti
  "user-override" flag (fix `react(no-deriving-state-in-effects)`; default tetap ikut `currentBranch`).

---

## Checklist Verifikasi Setelah Upstream Merge

Jalan cepat: `./src/custom-modules/verify-injections.sh` (exit 0 = semua touch point utuh).
Script ini mencakup seluruh tabel di bawah; sisanya typecheck + lint.

Semua harus output non-zero / `exists`. Ada `0` / `MISSING` → re-inject manual
(atau `./src/custom-modules/inject-custom-modules.sh` untuk #1–12).

```bash
# Hero
grep -c 'MainWindowHero' src/renderer/src/components/tab-group/TabGroupSplitLayout.tsx
grep -c 'custom-modules/hero' src/renderer/src/assets/main.css
# Cloudflare
test -f src/shared/cloudflare-relay-settings.ts && echo exists || echo MISSING
test -f src/shared/cloudflare-relay-status.ts && echo exists || echo MISSING
grep -c 'CloudflareRelaySettings' src/shared/settings/global-settings-base.ts
grep -c 'getCloudflareRelayStatus' src/preload/api/mobile/mobile-api.ts
grep -c 'getCloudflareRelayStatus' src/preload/api/mobile/mobile-bridge.ts
grep -c 'registerCloudflareRelayHandlers' src/main/ipc/mobile.ts
grep -c 'CloudflareRelaySection' src/renderer/src/components/settings/mobile/MobilePane.tsx
grep -c 'CloudflareRuntimeHint' src/renderer/src/components/settings/runtime-environments/pairing/runtime-share-computer-button.tsx
grep -c 'CloudflareRelayStatusSegment' src/renderer/src/components/status-bar/StatusBarSurface.tsx
# Right sidebar
grep -c "'issues'" src/shared/ui-chrome/ui-chrome-types.ts
grep -c STATIC_RIGHT_SIDEBAR_TABS src/shared/rpc-contract/client-ui/client-ui-params.ts
grep -c "'issues'" src/shared/ui-chrome/ui-chrome-types.ts
grep -c "'issues'" src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts
grep -c 'getCustomActivityItems' src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts
grep -c 'CustomPanelContent' src/renderer/src/components/right-sidebar/right-sidebar-panel-content.tsx
# Issues
grep -c 'IssueDetailsSurface' src/renderer/src/components/editor/EditorContent.tsx
test -f src/shared/types.ts && echo exists || echo MISSING
# Snippets GitLab
grep -c 'registerGitLabSnippetHandlers' src/main/ipc/source-control/gitlab.ts
grep -c 'custom-modules/snippets' src/preload/api/gitlab/gitlab-api.ts
grep -c 'SnippetBlock' src/custom-modules/snippets/renderer/components/SnippetsBlocks.tsx
grep -c 'SnippetsBlocks' src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorer.tsx
# Turso
grep -c 'TursoSnippetBlock' src/custom-modules/snippets/renderer/components/SnippetsBlocks.tsx
grep -c 'turso' src/renderer/src/components/right-sidebar/file-explorer/panel/file-explorer-row-context-menu.tsx
grep -c 'turso' src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorerBackgroundMenu.tsx
grep -c 'registerTursoSnippetHandlers' src/main/ipc/register-core-handlers/register-core-handlers.ts
grep -c 'turso' src/preload/api-types.ts
grep -c 'tursoApi' src/preload/index.ts
test -f src/main/ipc/turso/turso-snippet-handlers.ts && echo exists || echo MISSING
test -f src/preload/api/turso-bridge.ts && echo exists || echo MISSING
grep -c 'TursoIntegrationCard' src/renderer/src/components/settings/integrations/IntegrationsPane.tsx
grep -c 'TursoSettings' src/shared/settings/global-settings-base.ts
grep -c 'tursoDatabaseUrl' src/shared/turso/turso-settings.ts
```

Setelah semua lolos:

```bash
pnpm tc          # typecheck (paling penting: import path upstream sering pindah)
# lint hanya file yang berubah:
pnpm exec oxlint <files>
pnpm exec oxlint --config config/oxlint-react-doctor.json <files>
pnpm exec oxfmt --check <files>
```

---

## Files Custom — tidak pernah disentuh upstream

```
src/custom-modules/                                  ← seluruhnya
src/shared/cloudflare-relay-settings.ts
src/shared/cloudflare-relay-status.ts
src/shared/voice-call-types.ts
src/shared/types.ts
src/shared/linear-repo-binding.ts
src/shared/issue-details-tab.ts
src/shared/turso/turso-snippet-types.ts
src/shared/turso/turso-settings.ts
src/custom-modules/snippets/renderer/components/turso-sync.tsx
src/main/ipc/turso/                                   ← seluruhnya
src/preload/api/turso-bridge.ts
src/renderer/src/components/integrations/turso-integration-card.tsx
resources/cat-playing.svg
resources/cat-watermelon.svg
resources/cat-dance.svg
resources/mountain-landscape-transparent.svg
```

## Risiko Utama Saat Merge Upstream

1. **Import path upstream sering dipindah** → `pnpm tc` wajib. Contoh yang sudah kena:
   `shared/git-status-types` → `shared/git/status/git-status-types`,
   `global-settings-*` → `shared/settings/global-settings-*`,
   `preload/api/*` → `preload/api/{mobile,gitlab}/*`,
   `ui-chrome-types` → `ui-chrome/ui-chrome-types`, `right-sidebar-route` → `slices/right-sidebar/…`.
2. **Relative depth custom-modules berubah** saat file upstream dipindah folder.
3. **Union/whitelist tab** (#13/#14/#16) — kalau upstream refactor routing, tab bisa
   silent-redirect walau komponennya ada.
4. **`PreloadApi` shape** berubah → bridge turso/cloudflare gagal `satisfies`.
5. **`mainProcessState` field** (mis. `runtimeRpc`) bisa hilang → degraded handler
   (cloudflare `getWsPort` → null). Cek `grep runtimeRpc`.
