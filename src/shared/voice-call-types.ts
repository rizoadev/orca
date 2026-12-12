/**
 * Voice Call types for Google Gemini Live standby & streaming to active Pi CLI.
 * Custom module: src/custom-modules/voice/
 */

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
}

export type VoiceLiveStartArgs = {
  voice?: string
  systemInstruction?: string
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
