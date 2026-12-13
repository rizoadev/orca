import WebSocket from 'ws'
import {
  modelNeedsThinkingConfig,
  type VoiceThinkingLevel
} from '../../../../shared/voice-call-types'

const WS_URL =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.' +
  'v1beta.GenerativeService.BidiGenerateContent'

export type GeminiLiveHandlers = {
  onReady?: () => void
  onTranscript?: (text: string, final: boolean) => void
  onUserTranscript?: (text: string) => void
  onAudio?: (dataBase64: string, sampleRate: number) => void
  onTurnComplete?: () => void
  onError?: (error: Error) => void
  onClose?: (code: number, reason: string) => void
}

export type GeminiLiveOptions = {
  apiKey: string
  model?: string
  voice?: string
  systemInstruction?: string
  /** Thinking level for thinking-capable Live models (default LOW when the model requires one). */
  thinkingLevel?: VoiceThinkingLevel
}

const DEFAULT_MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live'
const DEFAULT_SYSTEM_INSTRUCTION =
  'Kamu adalah asisten suara Google Gemini Live yang standby mendampingi software developer. ' +
  'Tugas utamamu adalah mendengarkan prompt pengguna yang nantinya otomatis dikirim ke terminal Pi CLI. ' +
  'Jawab dengan sangat singkat dan natural dalam Bahasa Indonesia (maksimal 1 kalimat).'

// Live API has two flavors: conversational agents (AUDIO out) and pure transcription (TEXT out).
function isTranscribeLiveModel(model: string): boolean {
  return model.includes('transcribe-live')
}

function buildSetupMessage(
  model: string,
  voice: string,
  systemInstruction: string,
  thinkingLevel?: VoiceThinkingLevel
): Record<string, unknown> {
  const inputAudioTranscription = {
    languageCodes: ['id-ID', 'en-US'],
    // Conversational vocabulary biasing is documented for Gemini 4 Live.
    ...(isTranscribeLiveModel(model) || model === 'gemini-4-live'
      ? {
          customVocabulary: [
            'build',
            'research',
            'riset',
            'coding',
            'test',
            'testing',
            'refactor',
            'deploy',
            'debug',
            'commit',
            'branch',
            'worktree',
            'endpoint',
            'API',
            'SDK',
            'PR',
            'PRD',
            'Gemini',
            'AI',
            'ML',
            'Kubernetes',
            'BigQuery',
            'pnpm',
            'Electron',
            'frontend',
            'backend',
            'TypeScript',
            'JavaScript',
            'React',
            'GitHub',
            'Docker',
            'CI',
            'CLI'
          ]
        }
      : {})
  }
  if (isTranscribeLiveModel(model)) {
    return {
      model: `models/${model}`,
      generationConfig: { responseModalities: ['TEXT'] },
      inputAudioTranscription
    }
  }
  const generationConfig: Record<string, unknown> = {
    responseModalities: ['AUDIO'],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName: voice }
      }
    }
  }
  // Thinking-capable models reject a setup without a level; LOW keeps responses fast.
  if (modelNeedsThinkingConfig(model)) {
    generationConfig.thinkingConfig = { thinkingLevel: thinkingLevel ?? 'LOW' }
  }
  return {
    model: `models/${model}`,
    generationConfig,
    inputAudioTranscription,
    outputAudioTranscription: {},
    systemInstruction: {
      parts: [{ text: systemInstruction }]
    }
  }
}

export class GeminiLiveClient {
  private socket: WebSocket | null = null
  private ready = false

  constructor(
    private readonly opts: GeminiLiveOptions,
    private readonly handlers: GeminiLiveHandlers
  ) {}

  get modelName(): string {
    return this.opts.model ?? DEFAULT_MODEL
  }

  connect(): void {
    const url = `${WS_URL}?key=${encodeURIComponent(this.opts.apiKey)}`
    const socket = new WebSocket(url, { maxPayload: 20 * 1024 * 1024 })
    this.socket = socket

    socket.on('open', () => {
      socket.send(
        JSON.stringify({
          setup: buildSetupMessage(
            this.modelName,
            this.opts.voice ?? 'Leda',
            this.opts.systemInstruction ?? DEFAULT_SYSTEM_INSTRUCTION,
            this.opts.thinkingLevel
          )
        })
      )
    })

    socket.on('message', (raw: WebSocket.RawData) => {
      let message: Record<string, unknown>
      try {
        message = JSON.parse(raw.toString())
      } catch {
        return
      }
      if ('setupComplete' in message) {
        this.ready = true
        this.handlers.onReady?.()
        return
      }
      const content = message.serverContent as
        | {
            inputTranscription?: { text?: string }
            outputTranscription?: { text?: string }
            modelTurn?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] }
            turnComplete?: boolean
          }
        | undefined
      if (!content) {
        return
      }
      const inText = content.inputTranscription?.text
      if (inText) {
        this.handlers.onUserTranscript?.(inText)
      }
      const outText = content.outputTranscription?.text
      if (outText) {
        this.handlers.onTranscript?.(outText, false)
      }
      for (const part of content.modelTurn?.parts ?? []) {
        const inline = part.inlineData
        if (inline?.data && String(inline.mimeType ?? '').startsWith('audio/')) {
          this.handlers.onAudio?.(inline.data, 24000)
        }
      }
      if (content.turnComplete) {
        this.handlers.onTranscript?.('', true)
        this.handlers.onTurnComplete?.()
      }
    })

    socket.on('error', (err: Error) => this.handlers.onError?.(err))
    socket.on('close', (code: number, reason: Buffer) => {
      this.ready = false
      const reasonText = reason ? reason.toString('utf8') : ''
      this.handlers.onClose?.(code, reasonText)
    })
  }

  sendText(text: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.ready) {
      return false
    }
    // Transcription-only Live models accept audio input only.
    if (isTranscribeLiveModel(this.modelName)) {
      return false
    }
    this.socket.send(
      JSON.stringify({
        clientContent: {
          turns: [{ role: 'user', parts: [{ text }] }],
          turnComplete: true
        }
      })
    )
    return true
  }

  sendAudioChunk(base64Pcm16k: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.ready) {
      return false
    }
    this.socket.send(
      JSON.stringify({
        realtimeInput: {
          audio: { data: base64Pcm16k, mimeType: 'audio/pcm;rate=16000' }
        }
      })
    )
    return true
  }

  sendAudioStreamEnd(): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.ready) {
      return false
    }
    this.socket.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }))
    return true
  }

  close(): void {
    try {
      this.socket?.close()
    } catch {
      /* ignore */
    }
    this.socket = null
    this.ready = false
  }
}
