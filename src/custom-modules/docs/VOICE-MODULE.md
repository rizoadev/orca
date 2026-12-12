# Voice Module — Google Gemini Live Standby → Pi CLI

## Ringkasan

Modul **Voice** (`src/custom-modules/voice/`) menambahkan fitur hands-free Google Voice Standby menggunakan **Google Gemini Live (BidiGenerateContent WebSocket API)** di panel Right Sidebar.

Begitu mode standby dinyalakan, Gemini Live mendengarkan suara pengguna melalui mikrofon secara terus-menerus (menggunakan `AudioWorklet` ber-resampling 16kHz PCM dengan energy VAD). Begitu pengguna selesai bicara (terdeteksi jeda/silence), hasil ucapan **langsung di-inject secara otomatis ke terminal Pi CLI aktif di main window** (`window.api.pty.writeAccepted(activePtyId, text + '\r', 'driving')`).

---

## Alur Kerja (Workflow)

```
[Pengguna Berbicara]
       │
       ▼ (16kHz PCM Audio Chunks)
[AudioWorklet: mic-worklet.mjs]
       │
       ▼ (BidiGenerateContent WebSocket)
[Gemini Live API]
       │
       ├─► outputAudioTranscription / Audio Output (Gemini merespon suara secara singkat)
       │
       └─► inputAudioTranscription (Transkripsi suara user secara real-time)
             │
             ▼ (Utterance Settle / Silence ~900ms)
       [Event: userUtteranceFinal]
             │
             ▼
       [VoiceCallPanel.tsx]
             │
             ▼ (Auto-send to Active Terminal)
       [window.api.pty.writeAccepted(activePtyId, text + '\r', 'driving')]
             │
             ▼
       [Terminal / Sesi Pi CLI di Main Window Menerima & Menjalankan Prompt!]
```

---

## Komponen & File

```
src/custom-modules/voice/
├── panel.tsx                              ← Entry point router untuk Right Sidebar
├── main/
│   ├── ipc/
│   │   └── voice-call.ts                  ← IPC handlers (registerVoiceCallHandlers)
│   └── voice/
│       ├── gemini-api-key-store.ts        ← Penyimpanan API key aman (safeStorage)
│       ├── gemini-live-client.ts          ← WebSocket client ke Gemini Live
│       └── voice-call-session.ts          ← State orchestrator sesi voice
├── renderer/src/
│   ├── voice/
│   │   └── mic-worklet.mjs                ← AudioWorklet 16kHz linear resampling + VAD
│   ├── hooks/
│   │   ├── use-voice-mic.ts               ← Hook mikrofon hands-free
│   │   ├── use-audio-playback.ts          ← Web Audio gapless player untuk suara Gemini
│   │   └── use-pi-terminal-watcher.ts     ← Deteksi selesai-nya respon Pi CLI di terminal
│   └── components/
│       ├── right-sidebar/
│       │   └── VoiceCallPanel.tsx         ← UI panel: visualizer, toggle standby, auto-send Pi, transcript
│       ├── live-call/                     ← Live Call (composer + bot comment box), lihat di bawah
│       │   ├── live-call-composer-controls.tsx
│       │   ├── voice-chat-relay-context.ts
│       │   └── use-voice-chat-relay.ts
│       └── settings/
│           └── gemini-api-key-row.tsx     ← Row setting API key di Accounts → Gemini
└── shared/
    └── (types shared via src/shared/voice-call-types.ts)
```

---

## Upstream Touch Points (One-Line Injections)

Semua touch points dijaga agar minimal dan otomatis diinjeksi via `./src/custom-modules/inject-custom-modules.sh`:

1. **`src/shared/voice-call-types.ts`**: File tipe baru untuk kontrak event & API voice call.
2. **`src/preload/api-types.ts`**: +1 import + 1 field `voiceCall?: VoiceCallApi` di `PreloadApi`.
3. **`src/preload/index.ts`**: +1 import + 1 baris `voiceCall: voiceCallBridge` di `api`.
4. **`src/main/ipc/speech.ts`**: +1 baris `registerVoiceCallHandlers()` saat registrasi speech IPC.
5. **`src/custom-modules/custom-right-sidebar-tabs.ts`**: Tambahkan ID `'voice'` ke custom sidebar tabs.
6. **`src/custom-modules/custom-activity-items.ts`**: Tambahkan item `'voice'` dengan icon `Mic`.
7. **`src/custom-modules/custom-panel-content.tsx`**: Render lazy `<VoicePanel />` saat tab `'voice'` aktif.

> 📌 Wiring live call kini di `lazy-speech-handlers.ts` (bukan `speech.ts`) — lihat bagian **Live Call** di bawah.

---

## Live Call (composer + bot boxes)

Selain panel Right Sidebar (Pi Standby, disabled), modul voice kini punya mode **Live Call**: tombol phone di
**native chat composer** dan di **kotak komentar bot** membuka panel voice call Gemini Live inline (lazy).
`VoiceChatRelay` memungkinkan panel itu mengirim prompt yang diucapkan langsung ke sesi chat yang
meng-host-nya (`transport.send`) — kalau tak ada relay, fallback ke terminal Pi CLI (pty).

### Workflow

```
[Toggle phone di composer / bot comment box]
       │
       ▼ (lazy: custom-modules/voice/panel)
[VoiceCallPanel — Gemini Live via registerVoiceCallHandlers() di lazy-speech-handlers.ts;
 API key dari Settings → Accounts → Gemini]
       │
       ├─ user bicara → transkrip → relay.submitPrompt(text) → sesi host (chat/bot)
       └─ Gemini audio → playback; Pi terminal watcher → ringkasan suara (optional)
```

### File yang pindah ke modul (dulu di core)

```
src/custom-modules/voice/renderer/src/components/
├── live-call/
│   ├── live-call-composer-controls.tsx   ← dari native-chat/composer/controls/NativeChatComposerLiveCall.tsx
│   ├── voice-chat-relay-context.ts       ← dari native-chat/voice/voice-chat-relay-context.ts
│   └── use-voice-chat-relay.ts           ← dari native-chat/voice/use-voice-chat-relay.ts
└── settings/
    └── gemini-api-key-row.tsx            ← dari inline GeminiApiKeyRow di accounts-pane-gemini-section.tsx
```

### Touch points core (section 16–23 `inject-custom-modules.sh`)

1. `src/main/ipc/lazy-speech-handlers.ts` — import + `registerVoiceCallHandlers()`.
2. `src/preload/api-types.ts` — `voiceCall?: VoiceCallApi`.
3. `src/preload/index.ts` — `voiceCall: voiceCallBridge`.
4. `…/composer/controls/NativeChatComposerActions.tsx` — import + toggle + panel di chat composer.
5. `…/bots/items/BotItemCommentBox.tsx` — import + toggle + panel di bot comment box.
6. `…/native-chat/NativeChatStructuredSession.tsx` — import + `VoiceChatRelayContext.Provider` wrap.
7. `…/settings/accounts/providers/accounts-pane-gemini-section.tsx` — import + `<GeminiApiKeyRow t={t} />`.
8. `src/renderer/src/i18n/locales/en.json` — `custom.voiceCall.*` (+ `geminiApiKey*` via localization sync).

---

## Cara Penggunaan

1. Buka Orca.
2. Pada Right Sidebar, klik icon **Mic** (Voice Call / Pi CLI).
3. Jika belum memasukkan Google Gemini API Key:
   - Klik icon Kunci di header panel, masukkan API key Gemini Anda, klik **Simpan**.
4. Pastikan opsi **"Auto-send ke Pi CLI di Main Window"** tercentang (default ON).
5. Buka tab terminal di main window tempat Anda menjalankan sesi `pi`.
6. Klik tombol **"Mulai Standby Voice"**.
7. Bicaralah seperti biasa (misal: _"tolong jelaskan arsitektur project ini"_).
8. Gemini mentranskrip ucapan Anda dan langsung mengetikkannya ke terminal aktif dengan tombol Enter (`\r`). Sesi Pi CLI Anda langsung memproses instruksi tersebut!

---

## Konfigurasi Model Live

Default model Live API: `gemini-3.8-live` (lihat `DEFAULT_MODEL` di `gemini-live-client.ts`). Model ini **voice agent**: Gemini membalas dengan audio singkat sesuai `systemInstruction`, sekaligus mengirim transkrip input untuk dikirim ke terminal.

Override tanpa ubah kode:

```bash
GEMINI_LIVE_MODEL=gemini-3.8-live              # voice agent: balas audio + system instruction
GEMINI_LIVE_MODEL=gemini-3.8-live-extended-thinking
GEMINI_LIVE_MODEL=gemini-3.5-transcribe-live   # khusus transkripsi, tanpa balasan audio
```

Model Live lain: `ai.google.dev/gemini-api/docs/models`. `gemini-live-client.ts` memilih bentuk `setup` otomatis berdasarkan nama model (transcribe vs conversational), jadi perbedaan `responseModalities`, `speechConfig`, dan `outputAudioTranscription` sudah ditangani.

Catatan untuk `gemini-3.8-live`: `thinkingLevel` tidak didukung — jangan ditambahkan ke setup. Model transcribe-only punya batas sesi 10 menit, model conversational tidak.

Jika Google menolak koneksi dengan kode `1008` dan menyebut model tidak ditemukan, model default sudah tidak aktif lagi — ganti lewat `GEMINI_LIVE_MODEL`.

---

## Voice Agent Switching (preset, tempo, processed-relay)

### Preset Agent (`voice-agent-presets.ts`)

Panel Live Call punya **agent switch** — preset data-driven di
`src/custom-modules/voice/renderer/src/components/live-call/voice-agent-presets.ts`
(menambah agent baru = tambah satu entry):

| id               | label          | voiceName (Gemini prebuilt) | Persona                                |
| ---------------- | -------------- | --------------------------- | -------------------------------------- |
| `leda` (default) | Leda           | `Leda`                      | Manager IT santai, Bahasa Indonesia    |
| `fenne`          | Fenrir (fenne) | `Fenrir`                    | Terse / to the point, Bahasa Indonesia |
| `puck`           | Puck           | `Puck`                      | Neutral, English                       |
| `custom`         | Kustom         | bebas (input)               | Nama prebuilt voice Gemini mana pun    |

`voice` + `systemInstruction` preset dipilih diteruskan lewat args `start()`
(`VoiceCallStartArgs`); fallback ke prefs tersimpan, lalu `Leda`.

### Kontrak Processed-Result Relay

Transkrip mentah ucapan pengguna **tidak pernah** masuk ke queue chat mentah. Hanya
**hasil olahan voice agent** yang dikirim ke sesi chat host: tiap `turnComplete`, panel
mengambil transkrip agent terakhir (cumulative `outputTranscription`) dan mengekstrak teks
setelah marker `RELAY` (`extractProcessedRelayText`). Kontraknya tertanam di
`systemInstruction` tiap preset: jika ucapan pengguna berisi request actionable, agent
memulai balasan dengan kata `RELAY` + SATU instruksi singkat berorientasi aksi dalam
bahasa pengguna; jika tidak, agent menjawab small talk tanpa marker — dan panel
**tidak mengirim apa-apa**.

Pilihan agent/voice baru diterapkan dengan restart koneksi Gemini Live (close + start).

> 📌 **UI**: pilihan agent, input voice kustom, dan slider tempo kini ada di balik **modal
> settings** yang dibuka dari icon gear `Settings2` di **header panel**, di samping wordmark
> `Google Voice` (`voice-settings-dialog.tsx` dari baris header `voice-call-controls.tsx` —
> i18n `custom.voiceAgent.settings.*`). Header juga menampilkan label read-only konfigurasi
> saat ini di samping wordmark (mis. `Leda · 1.0×`, kustom: `Fenrir(custom) · 1.5×`;
> teks `(Pi Standby)` lama di wordmark dihapus). Perubahan agent/voice dipersist dan berlaku
> dari call berikutnya; tempo dipersist dan langsung berlaku live di playback.

### Tempo / Speech Rate (client-side)

API Gemini Live `speechConfig` hanya mendukung `voiceName` + `language` — **tidak ada
field rate**. Jadi tempo dikontrol di sisi klien: slider 0.5–2.0 (step 0.1, default 1.0)
berlaku di `use-audio-playback.ts` lewat `AudioBufferSourceNode.playbackRate`.

> ⚠️ **Caveat pitch-shift**: menaikkan `playbackRate` menaikkan pitch suara agent juga
> (tanpa time-stretch). Rate 1.0–1.2 relatif aman; 1.5+ terdengar jelas lebih tinggi.

### Persistensi Prefs (`voice-prefs-store.ts`)

`{ agentId?, customVoice?, speechRate? }` disimpan di `~/.orca/voice-prefs.json`
(plain JSON, mode 0600 — bukan secret; pola file mengikuti `gemini-api-key-store.ts`
tapi tanpa safeStorage karena tidak ada nilai rahasia). IPC: `voiceCall:getVoicePrefs` /
`voiceCall:saveVoicePrefs` di `main/ipc/voice-call.ts`, di-expose lewat
`voice-call-bridge.ts` (`VoiceCallApi.getVoicePrefs/saveVoicePrefs`).

> 📌 Feature ini **nol touch point upstream baru** — semua file fork-owned
> (`src/shared/voice-call-types.ts`, `src/preload/api/voice-call-bridge.ts`,
> `src/custom-modules/voice/**`), jadi tidak perlu baris baru di INJECTION-MAP / `inject-custom-modules.sh`.
