/**
 * Voice Call types for Google Gemini Live standby & streaming to active Pi CLI.
 * Custom module: src/custom-modules/voice/
 */

/** Gemini Live thinking level for background reasoning (extended-thinking / gemini-4-live models). */
export type VoiceThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH'

export const VOICE_THINKING_LEVELS: VoiceThinkingLevel[] = ['LOW', 'MEDIUM', 'HIGH']

/**
 * Live models that take `generationConfig.thinkingConfig.thinkingLevel`: required on the
 * extended-thinking model, optional on gemini-4-live. Plain gemini-3.8-live rejects it.
 */
export function modelNeedsThinkingConfig(model: string): boolean {
  return model.includes('extended-thinking') || model.includes('gemini-4-live')
}

export function isVoiceThinkingLevel(value: unknown): value is VoiceThinkingLevel {
  return value === 'LOW' || value === 'MEDIUM' || value === 'HIGH'
}

export type VoiceCallStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error'

/** Live call mode: Gemini speaks back with audio and the user can barge in. */
export type VoiceLiveStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error'

export type VoiceCallStartArgs = {
  voice?: string
  systemInstruction?: string
  /** 'standby' (default): Pi CLI injection. 'live': bidirectional real-time audio call, no injection. */
  mode?: 'standby' | 'live'
  /** Gemini Live model id; falls back to voice prefs `liveModel`, then GEMINI_LIVE_MODEL. */
  model?: string
  /** Thinking level for thinking-capable Live models; omitted on plain gemini-3.8-live. */
  thinkingLevel?: VoiceThinkingLevel
}

export type VoiceLiveStartArgs = {
  voice?: string
  systemInstruction?: string
  model?: string
  thinkingLevel?: VoiceThinkingLevel
}

/** Voice module UI prefs, persisted by the main process (~/.orca/voice-prefs.json). */
export type VoicePrefs = {
  agentId?: string
  customVoice?: string
  speechRate?: number
  /** Selected Gemini Live model id (e.g. 'gemini-3.8-live-extended-thinking'); absent = env/default. */
  liveModel?: string
  /** Thinking level for thinking-capable Live models; absent = LOW default at connect. */
  liveThinkingLevel?: VoiceThinkingLevel
}

export type VoiceCallKeyStatus = {
  gemini: boolean
  maskedKey?: string
}

export type VoiceCallEvent =
  | { type: 'status'; status: VoiceCallStatus; error?: string }
  /** Live transcription partial of what the user is saying. */
  | { type: 'userTranscript'; text: string }
  /** Finalized transcription of what the user said after utterance settles (silence VAD). */
  | { type: 'userUtteranceFinal'; text: string }
  /** Live / finalized spoken transcription from Gemini. */
  | { type: 'agentTranscript'; text: string; final: boolean }
  /** Base64 PCM16 audio chunk from Gemini (24 kHz mono). */
  | { type: 'audioChunk'; data: string; sampleRate: number }
  /** Turn completed. */
  | { type: 'turnComplete' }

/**
 * Quiet distill relay: a voice exchange handed to a text-only Gemini model so it can
 * distill the user's actionable instruction (or decide there is none). Nothing is relayed
 * to the host chat unless the distill produces a non-empty `submit`.
 */
export type VoiceDistillArgs = {
  userUtterance: string
  agentReply: string
}

export type VoiceDistillResult = {
  /** The distilled one-line instruction, when the exchange contained something actionable. */
  submit?: string
  /** True when nothing actionable was found (or distill could not run). */
  skipped: boolean
  /** A bounded diagnostic for a skipped distill request. */
  reason?: string
}

export type VoiceLiveEvent =
  | { type: 'status'; status: VoiceLiveStatus; error?: string }
  /** Live transcription partial of what the user is saying. */
  | { type: 'userTranscript'; text: string }
  /** Finalized transcription of what the user said after utterance settles. */
  | { type: 'userUtteranceFinal'; text: string }
  /** Live / finalized spoken transcription from Gemini. */
  | { type: 'agentTranscript'; text: string; final: boolean }
  /** Base64 PCM16 audio chunk from Gemini (24 kHz mono). */
  | { type: 'audioChunk'; data: string; sampleRate: number }
  /** User speech detected while Gemini is speaking; the local playback should stop. */
  | { type: 'bargeIn' }

export type VoiceCallApi = {
  getKeyStatus: () => Promise<VoiceCallKeyStatus>
  saveGeminiApiKey: (key: string) => Promise<{ configured: boolean }>
  clearGeminiApiKey: () => Promise<{ configured: boolean }>
  start: (callId: string, args?: VoiceCallStartArgs) => Promise<void>
  stop: (callId: string) => Promise<void>
  close: (callId: string) => Promise<void>
  sendText: (callId: string, text: string) => Promise<void>
  sendAudioChunk: (callId: string, base64: string) => void
  sendAudioStreamEnd: (callId: string) => void
  onEvent: (handler: (event: VoiceCallEvent) => void) => () => void
  getVoicePrefs: () => Promise<VoicePrefs>
  saveVoicePrefs: (prefs: VoicePrefs) => Promise<void>
  /** Distill a voice exchange into an actionable instruction for the host chat (or SKIP). */
  distillVoiceRelay: (args: VoiceDistillArgs) => Promise<VoiceDistillResult>
  /** Two-way real-time Gemini call (live mode): audio in/out, barge-in, no Pi CLI injection. */
  live: {
    start: (callId: string, args?: VoiceLiveStartArgs) => Promise<void>
    stop: (callId: string) => Promise<void>
    close: (callId: string) => Promise<void>
    setMuted: (callId: string, muted: boolean) => Promise<void>
    sendAudioChunk: (callId: string, base64: string) => void
    sendAudioStreamEnd: (callId: string) => void
    onEvent: (handler: (event: VoiceLiveEvent) => void) => () => void
  }
}
