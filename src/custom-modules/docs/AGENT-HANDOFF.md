# AI Agent Handoff — Orca IKAMAI Fork

**Baca dokumen ini dulu sebelum menyentuh repo ini.** Target: AI agent (apa pun
framework-nya) yang mulai session baru di fork ini, dan manusia yang mau
mengerti state-nya cepat. Faktual: ini mencatat yang ADA, bukan yang mungkin.

Ditulis: 2026-12-12 (WIB). Update bagian "State saat ditulis" setiap handoff.

---

## 0. Checklist 5 menit saat mulai session

```bash
cd /home/rizoa/BUSINESS/IKAMAI/orca
git log --oneline -10 && git status --short   # posisi & WIP
./src/custom-modules/verify-injections.sh      # exit 0 = semua injection utuh
pnpm verify:localization-extraction           # gate i18n (perlu jalan, ~45s)
```

Lalu baca: dokumen ini → `ARCHITECTURE.md` → doc modul yang kamu sentuh.

**Aturan emas**: logika custom HANYA di `src/custom-modules/`. File upstream
hanya boleh dapat touch-point satu-dua baris yang bisa di-inject ulang oleh
`inject-custom-modules.sh` (idempotent, aman dijalankan kapan saja).

## 1. Identitas repo

|              |                                                                            |
| ------------ | -------------------------------------------------------------------------- |
| Upstream     | `upstream` → https://github.com/stablyai/orca (Electron IDE "Orca")        |
| Fork remote  | `origin` → git@github.com:rizoadev/orca.git                                |
| Branch kerja | `main` (fork); upstream merge via `git merge upstream/main` lalu re-inject |
| Stack        | pnpm, electron-vite, React renderer, TypeScript strict, oxlint/oxfmt       |

Sync upstream: ikuti `UPSTREAM-SYNC.md` (fetch → merge →
`./src/custom-modules/inject-custom-modules.sh` → `verify-injections.sh` →
re-add fork max-lines baseline kalau ratchet protes → `pnpm check:changed`).

## 2. Peta custom modules (semua di `src/custom-modules/`)

| Modul                             | Isi                                                                                                         | Touch-point utama (detail di INJECTION-MAP.md)                                                      | Doc                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `hero/`                           | Banner hero + pomodoro + pet CSS                                                                            | `TabGroupSplitLayout.tsx`, `main.css`                                                               | `HERO-MODULE.md`                                |
| `issues/`                         | Tab Issues di right sidebar: daftar/create/detail issue per provider — GitHub, GitLab, **Linear**, **Jira** | `right-sidebar-route.ts`, `ui-chrome-types.ts`, `EditorContent.tsx`, panel content                  | `ISSUES-MODULE.md`                              |
| `voice/`                          | Live call Gemini (Gemini Live API) + relay ke coding chat                                                   | sections 16–23 inject script (IPC, preload, composer, bot box, provider wrap, Gemini key row, i18n) | `VOICE-MODULE.md` (sebagian outdated, lihat §4) |
| `bots-floating/` + `bots-sidebar` | Bot apps + tab Bots                                                                                         | `TabBarNewTabMenuContent.tsx`, activity items, `BotItemCommentBox.tsx`                              | `BOTS-FLOATING-MODULE.md`                       |
| `cloudflare/`                     | Cloudflare relay + tunnel status                                                                            | settings, mobile API/IPC/UI, status bar                                                             | `CLOUDFLARE-MODULE.md`                          |
| `snippets/`                       | GitLab snippet + Turso sync di file explorer                                                                | `gitlab.ts` IPC, `FileExplorer*`                                                                    | di INJECTION-MAP.md                             |
| `docs/`                           | Dokumen ini + semua di atas                                                                                 | —                                                                                                   | —                                               |

Protocol: `ADDING-MODULES.md` untuk modul baru.

## 3. Protocol injection

- `src/custom-modules/inject-custom-modules.sh` — 23 section, idempotent
  (cek marker dulu, baru sed/awk). Jalankan setelah merge upstream.
- `src/custom-modules/verify-injections.sh` — cek semua marker; exit 0 = utuh.
- `INJECTION-MAP.md` — source of truth: nomor touch-point, file, apa yang
  di-inject. **Update file ini setiap ada injection baru.**
- Jangan edit marker injection manual di luar script; kalau anchor berubah
  karena merge upstream, perbaiki section script-nya (bukan file-nya), lalu
  re-inject.
- Section 10/11 (voice lama "Pi Standby") memang DISABLED/dicomment —
  superseded oleh sections 16–18. Jangan di-uncomment.

## 4. Voice / Live Call module — state saat ini (paling sering berubah)

Pipeline (semua sudah diverifikasi di kode, 2026-12-12):

```
mic → mic-worklet.mjs (AudioWorklet: resample → PCM16 16kHz, energy VAD,
      frame 500ms, END_SILENCE 900ms → streamEnd)
    → use-voice-mic.ts (gate: micGateRef/playingRef blokir audio saat agent
      sedang speak; mutedRef = user mute; kirim base64 via IPC 'voiceCall:audioChunk')
    → main/ipc/voice-call.ts → voice-call-session.ts
    → gemini-live-client.ts (WebSocket BidiGenerateContent Gemini Live API;
      default model 'gemini-3.8-live', override env GEMINI_LIVE_MODEL)
    → event ke renderer (status, userTranscript, audioChunk, turnComplete)
```

Relay ke coding chat (DESAIN AKTIF sejak commit `2c05fe9ab42`):

- `voice-relay-submit.ts` — **direct submit**: `userUtteranceFinal` yang
  actionable langsung di-queue ke composer chat (`relay.submitPrompt`),
  TANPA step distill. Toast: `custom.voiceAgent.queued` / `processedSent` /
  `sendFailed`.
- `VoiceChatRelayContext` di-wrap di `NativeChatStructuredSession.tsx`
  (injection #21). Panel live call mount di composer (`NativeChatComposerActions.tsx`
  #19) dan bot comment box (`BotItemCommentBox.tsx` #20).
- Path kedua yang masih ada: auto-send ke terminal aktif
  (`window.api.pty.writeAccepted(ptyId, text+'\r','driving')` di VoiceCallPanel).

Distill (sejarah + pipeline yang TETAP ADA, belum dihapus):

- `voice-relay-distill.ts` (main) + `voice-distill-parse.ts` (pure, punya test invariant)
  → IPC `distillVoiceRelay`. Tujuan: filter small talk supaya hanya instruksi
  yang masuk chat coding. **Model lama `gemini-2.5-flash` mati (404,
  "no longer available to new users", diverifikasi 2026-12-12 dengan key user).
  `gemini-3.5-flash-lite` terverifikasi 200 dengan key yang sama.**
  Default sekarang `gemini-3.5-flash-lite` (override env `GEMINI_DISTILL_MODEL`).
- **Open decision (belum diputuskan):** apakah distill filter dinyalakan lagi
  di jalur submit (actionable → dikirim, small talk → skip, gagal → toast
  sekali). Saat ini TIDAK dipakai jalur relay — semua ucapan masuk.

Lain-lain voice:

- API key: `~/.orca/gemini-live-token.enc` (Electron safeStorage, 0600) atau
  fallback `gemini-live-token.txt`; input via Settings → accounts Gemini row
  (`gemini-api-key-row.tsx`, injection #22).
- Agent presets & tempo: `voice-agent-presets.ts` (modal setting di balik
  cog icon, commit `9da9d856d89`).
- Chime: `voice-call-chime.ts` (start/ready).
- `VOICE-MODULE.md` masih menggambarkan desain lama (marker "RELAY" +
  auto-inject ke terminal Pi CLI) — pakai dokumen ini sebagai acuan perilaku
  sekarang; update VOICE-MODULE.md bila sempat.

## 5. Issues module + Jira

- Panel Issues (`src/custom-modules/issues/.../right-sidebar/`): tab provider
  `all | github | gitlab | linear | jira`.
- Jira (commit `987bc7aaf38`): binding repo `Repo.defaultJiraProject`
  (`JiraProjectReference` di `src/shared/jira/jira-project-reference.ts`);
  `JiraProjectPicker` (pilih site+project, simpan binding); list via
  `window.api.jira.searchIssues` (JQL `project = KEY AND statusCategory != Done`);
  create via `issues-panel-jira-create.ts` (listIssueTypes + createIssue);
  close/done via transitions (listTransitions + updateIssue); detail sheet =
  `JiraIssueWorkspace` (`src/renderer/src/components/task-page/jira/issue-workspace/`).
- Seluruh Jira main-process infra (`src/main/jira/`, IPC `src/main/ipc/jira/`,
  CLI `src/cli/jira/`, types `src/shared/jira/`) milik UPSTREAM FORK — jangan
  rebuild, pakai `window.api.jira`.
- i18n key Jira sudah di en.json (jiraLabel, jiraIssueType, jiraChangeProject,
  jiraAttachFirst, createdJira, jiraCreatedReload, jiraNoDoneTransition +
  key picker di `issuesPanel`).

## 6. i18n / localization gates (sering gagal, pahami dulu)

- Dua namespace: `auto.*` (diekstrak dari `translate('auto...','fallback')` di
  source) dan `custom.*` (key fork, di-declare manual di en.json).
- `src/renderer/src/i18n/locales/en.json` = katalog source of truth.
  **Inline default di source HARUS sama dengan nilai en.json** — kalau beda,
  `verify:localization-extraction` gagal ("Inline defaults differ...").
- Perintah: `pnpm sync:localization-catalog` (tambah key yang missing dengan
  fallback-nya), `pnpm verify:localization-extraction`,
  `pnpm verify:localization-catalogs`.
- Source roots ekstraksi sudah termasuk `src/custom-modules`
  (injection #12 di `localization-surfaces.mjs`) — jangan dihapus.
- Jangan satu key dengan dua fallback berbeda di dua tempat.

## 7. Quality gates & aturan iterate

- Gate final satu pintu: `pnpm check:changed` (format, lint, typecheck,
  test terdampak, ratchets, localization). JANGAN `--no-verify`.
- Saat iterate: `pnpm test <file.test> --maxWorkers=2`, `pnpm tc:web`
  (atau `tc:node`/`tc:cli` sesuai layer), `pnpm exec oxlint <files>`,
  `pnpm exec oxfmt --write <files>`.
- Tests = exception (lihat AGENTS.md repo): commit test hanya untuk
  parser/round-trip, security boundary, persistence/migration, invariant
  state-machine. Mapping/normalization = layak (contoh: `parseDistillResult`,
  `toJiraIssueRows`).
- max-lines ratchet punya daftar grandfathered — kalau ratchet protes setelah
  merge upstream, re-add baseline (lihat `UPSTREAM-SYNC.md` 3c).

## 8. Runtime & debug environment (mesin ini)

- App dev jalan via `electron-vite dev --remote-debugging-port=9493`
  (COP = CDP 127.0.0.1:9493 untuk renderer). `ORCA_BACKGROUND_LAUNCH=1` wajib
  untuk app/test yang di-launch agent; JANGAN steal focus desktop.
- **Main process TIDAK hot-reload** saat dev: perubahan di `src/main/` atau
  `src/custom-modules/*/main/` butuh restart app.
- CDP pitfall: port 9229 di mesin ini milik T3 code server (Node inspector),
  BUKAN app — jangan attach ke sana untuk debug app.
- Probing IPC dari renderer: script playwright `connectOverCDP('http://127.0.0.1:9493')`
  lalu `page.evaluate(...)` panggil `window.api.*` (contoh lama:
  `voice-check4.tmp.mjs`).
- Electron one-shot (jika perlu main-process context sekali jalan):
  `env -u ELECTRON_RUN_AS_NODE xvfb-run -a <electron dist binary> <script>`;
  `require('electron')` hanya resolve ke built-in kalau script di luar
  node_modules repo. (Env shell di mesin ini set `ELECTRON_RUN_AS_NODE=1` —
  selalu `env -u`.)
- Tes Gemini API cepat (tanpa key di shell): key disimpan di
  `~/.orca/gemini-live-token.enc` (dekripsi hanya via Electron safeStorage).
  Pola: one-shot Electron di xvfb, jangan pernah print key.

## 9. Deploy ke laptop / mesin ini (procedure yang dipake 2026-12-12)

Install Orca resmi di mesin ini = AppImage ter-extract di
`~/.cache/orca/appimage/<hash>/<commit-hash>/` dengan:

- `resources/app.asar` — tree repo (dev-tree) + `out/**` & `resources/**` marked UNPACKED
- `resources/app.asar.unpacked/out/` — runtime code yang beneran dipake (disk)
- launcher: `~/.local/bin/orca` → `launcher/orca-ide` → `launcher/installed` symlink →
  `resources/bin/orca-ide` → exec electron + `out/main/daemon-entry.js`
- **Gak butuh sudo**: semua file user-owned (~/.cache, ~/.local). (sudo pass 'r' cuma buat hal lain.)

Swap fork (yang udah sukses 2026-12-12, commit `4ec20d2`):

1. `pnpm build:desktop` (hasilkan out/ lengkap; main-process custom modules ke-bundle ke `out/main/main-runtime.js`)
2. `node config/scripts/cli-build/build-cli.mjs` — WAJIB: menghasilkan `out/cli/index.js` + `out/cli/runtime/**` (tanpa ini launcher error "Cannot find module ./runtime/app-launch/packaged-cli-interpreter")
3. Backup: `cp -a resources/app.asar backup-official-YYYYMMDD/app.asar-official`
4. Buat package dir: ekstrak entry PACKED dari asar lama (skip yang unpacked) + taruh `out/` (repo, strip `*.map`) + `resources/` (repo) → `node_modules/.bin/asar pack <pkg> new.asar --unpack-dir out`
   (pakai @electron/asar; `asar extract` CLI gagal karena file unpacked lama ke-prune Orca — lihat pitfall #7)
5. `mv new.asar resources/app.asar`; `rsync -a --delete --exclude="*.map" out/ resources/app.asar.unpacked/out/`
6. Restart daemon lama: `kill <pid orca-ide>` lalu `ORCA_BACKGROUND_LAUNCH=1 orca-ide open`; cek `tail ~/.config/orca/logs/daemon.log` (client-hello-accepted, tanpa error)
7. Rollback: `cp backup/app.asar-official resources/app.asar` + kembalikan `.unpacked/out` dari backup

PERHATIAN: mekanisme update resmi Orca (serve-appimage-update) bisa nge-download appimage resmi baru dan nge-overwrite hasil swap ini. Setelah Orca auto-update, swap ulang (atau set pin versi di settings kalau ada).

`runremote.sh` (root repo, untracked) = jalankan orca-server headless resmi (tarball upstream, BUKAN build fork): `ORCA_VERSION= pin`, `ORCA_SUPERVISE=1`, dst. Semua linked T3 environment status `unreachable` per 2026-12-12.

## 10. State saat dokumen ini ditulis (update tiap handoff!)

Ditulis ulang 2026-12-12 ~09:00 WIB. Semua kerja sesi ini SUDAH commit & push
(`origin/main` sampai `4ec20d28619`): `987bc7aaf38` (Jira create),
`08b967a2e0a` + `2c05fe9ab42` (voice relay direct-submit + finalize),
`ed77fc1f3d8` (i18n voice), `a6f6b6dbdfe` (bilingual presets + transcription
bias), `4ec20d28619` (dokumen handoff ini).

Fakta terkini:

- Working tree bersih (untracked cuma: `.pi/`, `runremote.sh`,
  `voice-check4.tmp.mjs` — tools user, JANGAN ke-commit).
- Voice relay = **direct submit** (tanpa distill): semua `userUtteranceFinal`
  masuk queue coding chat; small talk ikut. Open decision: nyalakan distill
  filter lagi? (`gemini-3.5-flash-lite` terverifikasi hidup 2026-12-12; model
  lama `gemini-2.5-flash` = 404 mati). Dead code distill: `voice-relay-distill.ts`
  - IPC `distillVoiceRelay` — bisa dibersihkan kalau direct submit permanen.
- Bot voice: bilingual ID/EN + tech context; `languageCodes ['id-ID','en-US']`
  selalu dikirim; `customVocabulary` (33 istilah dev) hanya untuk
  transcribe-live models + `gemini-4-live` (default `gemini-3.8-live` TIDAK
  support per docs — kalau mau bias kata di default, set `GEMINI_LIVE_MODEL`).
- Jira: tab di Issues panel + create + close/done + detail sheet; binding
  `Repo.defaultJiraProject`; i18n key Jira sudah di en.json.
- **Install laptop (MESIN INI) sudah diganti build fork** hari ini:
  `~/.cache/orca/appimage/e46f2939986486d474884c67/19476152348333360eee0d15/`
  = asar 20M (repo tree packed; out marked unpacked) +
  `app.asar.unpacked/out` = fork (476M, tanpa .map). Daemon sudah restart
  & mem-serve fork; backup official di `backup-official-20261212/app.asar-official`.
  Procedure + rollback: section 9. RISK: Orca auto-update resmi bisa
  overwrite install ini — re-swap setelah update (atau pin versi).

## 11. Pitfall yang sudah memakan waktu (jangan ulangi)

1. **Sesi konkuren**: file voice pernah berubah di tengah session (writer lain
   commit/refactor: rename `voice-distill-relay.ts` → `voice-relay-submit.ts`,
   dll). Selalu `git status` + `git log -3` SEBELUM dan SESUDAH nulis;
   jangan `git add -A` sembarangan; jangan asumsikan diffmu masih ada.
2. Untracked file (mis. `jira-project-picker.tsx`) hilang kalau worker pakai
   worktree baru — pakai shared checkout atau commit dulu.
3. `gemini-2.5-flash` 404 = silent skip distill (semua kegagalan distill
   resolve `{skipped:true}` tanpa error — by design lama; sekarang ada
   `skipped(reason)` helper di `voice-relay-distill.ts`).
4. Gate mic echo: `micGateRef` semantics = `true` = audio DISCARD; terbuka
   hanya saat agent audio streaming (`playingRef`). Jangan balik-logika.
5. `en.json` drift: setiap ganti fallback di source, sinkronkan en.json
   (sync:localization-catalog) — kalau nggak, extraction gate gagal.
6. Jangan klaim "sudah kerja" tanpa bukti runtime (CDP/log/test). Format
   "STEP X PASSED: <evidence>" adalah konvensi kerja step-by-step di repo ini.
7. `asar extract` (CLI @electron/asar) GAGAL di asar Orca resmi: entry
   unpacked-nya (out/**) banyak yang sudah di-prune dari disk → ENOENT.
   Ekstrak manual entry packed saja (script one-off pake `getRawHeader` +
   `extractFile`, skip `unpacked:true`).
8. `build:desktop` saja TIDAK cukup buat install — `out/cli/index.js` +
   `out/cli/runtime/**` baru ada setelah `build-cli.mjs` (bagian `build:cli`).
9. CLI `asar pack` multiple `--unpack-dir` saling overwrite (yang terakhir
   menang); Orca cuma perlu `--unpack-dir out` (resources boleh packed).

## 12. Index dokumen

| Doc                                                                                                              | Isi                                                    |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `INJECTION-MAP.md`                                                                                               | Semua touch-point upstream (no. 1–46+)                 |
| `ARCHITECTURE.md`                                                                                                | Prinsip fork + layout                                  |
| `UPSTREAM-SYNC.md`                                                                                               | Workflow merge upstream + re-inject                    |
| `ADDING-MODULES.md`                                                                                              | Cara menambah modul baru                               |
| `VOICE-MODULE.md`                                                                                                | Modul voice (perilaku lama — calibrate dgn §4)         |
| `ISSUES-MODULE.md`                                                                                               | Modul issues                                           |
| `HERO-MODULE.md`, `BOTS-FLOATING-MODULE.md`, `CLOUDFLARE-MODULE.md`, `CLOUDFLARE-TUNNEL-PLAN.md`, `PORT-PLAN.md` | Modul lain                                             |
| Repo `AGENTS.md`                                                                                                 | Aturan repo upstream (gate, test rules, design system) |
