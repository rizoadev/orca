/**
 * Curated Gemini Live model list for the "Live model" selector in the voice settings dialog.
 * The chosen id is sent to `GeminiLiveClient` as `model`; when unset the client falls back to
 * its default (GEMINI_LIVE_MODEL env, otherwise 'gemini-3.8-live').
 * Docs: `src/custom-modules/docs/VOICE-MODULE.md` ("Konfigurasi Model Live").
 */

export type LiveModelPreset = {
  id: string
  label: string
}

export const LIVE_MODEL_PRESETS: LiveModelPreset[] = [
  { id: 'gemini-3.8-live', label: 'Gemini 3.8 Live (default)' },
  { id: 'gemini-3.8-live-extended-thinking', label: 'Gemini 3.8 Live Extended Thinking' }
]

/**
 * Text-only Live models can transcribe but never speak back, so a Live call started with one
 * looks dead. The picker omits them; the live session also refuses them (stale prefs).
 */
export function isTranscribeOnlyLiveModel(model: string): boolean {
  return model.includes('transcribe-live')
}

/** Sentinel select value for the free-text model id input (mirrors VOICE_CUSTOM_AGENT_ID). */
export const LIVE_MODEL_CUSTOM_ID = 'custom'

/** The default preset: selecting it keeps GEMINI_LIVE_MODEL env overrides in effect. */
export const LIVE_MODEL_DEFAULT_ID = LIVE_MODEL_PRESETS[0]!.id
