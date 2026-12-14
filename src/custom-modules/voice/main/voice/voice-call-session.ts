import type { VoiceCallEvent, VoiceCallStartArgs } from '../../../../shared/voice-call-types'
import { GeminiLiveClient, type GeminiLiveHandlers } from './gemini-live-client'
import { readGeminiApiKey } from './gemini-api-key-store'
import { resolveLiveModelId, resolveLiveThinkingLevel } from './voice-prefs-store'

type Emit = (event: VoiceCallEvent) => void

function isModelRejection(reason: string): boolean {
  return /bidiGenerateContent|not found|not supported|does not exist/i.test(reason)
}

type VoiceSession = {
  callId: string
  client: GeminiLiveClient
  emit: Emit
  closed: boolean
  transcriptParts: string[]
  settleTimer: NodeJS.Timeout | null
  busy: boolean
  lastError: string | null
  lastFinalText: string | null
  lastFinalAt: number
}

const sessions = new Map<string, VoiceSession>()

function buildSessionCallbacks(session: VoiceSession): GeminiLiveHandlers {
  return {
    onReady: () => {
      session.emit({ type: 'status', status: 'listening' })
    },
    onUserTranscript: (text) => {
      if (!text) {
        return
      }
      // Live API sends the transcript-so-far on every update: replace when cumulative,
      // append only when the server ships true deltas.
      const prev = session.transcriptParts.join(' ')
      session.transcriptParts =
        prev.length > 0 && text.startsWith(prev) ? [text] : [...session.transcriptParts, text]
      session.emit({ type: 'userTranscript', text })
      // Auto-reset settle timer on speech updates
      if (session.settleTimer) {
        clearTimeout(session.settleTimer)
      }
      session.settleTimer = setTimeout(() => {
        finalizeUtterance(session)
      }, 1200)
    },
    onTranscript: (text, final) => {
      if (text) {
        finalizeUtterance(session)
        session.emit({ type: 'agentTranscript', text, final })
      }
    },
    onAudio: (data, sampleRate) => {
      session.emit({ type: 'audioChunk', data, sampleRate })
    },
    onTurnComplete: () => {
      finalizeUtterance(session)
      session.emit({ type: 'turnComplete' })
      if (!session.closed) {
        session.emit({ type: 'status', status: 'listening' })
      }
    },
    onError: (error) => {
      console.error('[voice-call] Gemini error:', error.message)
      session.busy = false
      let msg = error.message
      if (msg.includes('403') || msg.includes('leaked') || msg.includes('PERMISSION_DENIED')) {
        msg =
          'API key terdeteksi bocor/leaked dan diblokir oleh Google. Harap generate key baru di Google AI Studio (aistudio.google.com).'
      }
      session.lastError = msg
      session.emit({ type: 'status', status: 'error', error: msg })
    },
    onClose: (code, reason) => {
      if (session.closed) {
        return
      }
      if (code !== 1000 && code !== 1005) {
        let msg = reason || `Koneksi Google Gemini ditutup (kode ${code}).`
        if (code === 1008) {
          msg = isModelRejection(reason)
            ? `Model "${session.client.modelName}" tidak tersedia untuk Live API. Set GEMINI_LIVE_MODEL ke model Live yang aktif (lihat ai.google.dev/gemini-api/docs/models).`
            : `Google menolak koneksi (kode 1008): ${
                reason ||
                'Kemungkinan API key tidak valid, kuota habis, atau key diblokir karena terdeteksi bocor di chat/publik.'
              }`
        }
        session.lastError = msg
        session.emit({ type: 'status', status: 'error', error: msg })
        return
      }
      if (!session.lastError) {
        session.emit({ type: 'status', status: 'idle' })
      }
    }
  }
}

function finalizeUtterance(session: VoiceSession): void {
  if (session.settleTimer) {
    clearTimeout(session.settleTimer)
  }
  session.settleTimer = null
  const text = session.transcriptParts.join(' ').replace(/\s+/g, ' ').trim()
  session.transcriptParts = []
  if (text.length < 2) {
    return
  }
  const now = Date.now()
  if (session.lastFinalText === text && now - session.lastFinalAt < 6000) {
    return
  }
  session.lastFinalText = text
  session.lastFinalAt = now
  session.emit({ type: 'userUtteranceFinal', text })
}

export function startVoiceCall(callId: string, args: VoiceCallStartArgs, emit: Emit): void {
  closeVoiceCall(callId)

  let apiKey: string
  try {
    apiKey = readGeminiApiKey()
  } catch (error) {
    emit({
      type: 'status',
      status: 'error',
      error: error instanceof Error ? error.message : String(error)
    })
    return
  }

  const session: VoiceSession = {
    callId,
    emit,
    closed: false,
    transcriptParts: [],
    settleTimer: null,
    busy: false,
    lastError: null,
    lastFinalText: null,
    lastFinalAt: 0,
    client: null as unknown as GeminiLiveClient
  }

  const callbacks = buildSessionCallbacks(session)
  session.client = new GeminiLiveClient(
    {
      apiKey,
      model: resolveLiveModelId(args.model),
      thinkingLevel: resolveLiveThinkingLevel(args.thinkingLevel),
      voice: args.voice ?? 'Leda',
      systemInstruction: args.systemInstruction
    },
    callbacks
  )

  sessions.set(callId, session)
  emit({ type: 'status', status: 'connecting' })
  session.client.connect()
}

export function voiceCallSendText(callId: string, text: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed) {
    return
  }
  const trimmed = text.trim()
  if (!trimmed) {
    return
  }
  session.client.sendText(trimmed)
}

export function voiceCallSendAudioChunk(callId: string, base64: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed) {
    return
  }
  session.client.sendAudioChunk(base64)
}

export function voiceCallSendAudioStreamEnd(callId: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed) {
    return
  }
  session.client.sendAudioStreamEnd()
  if (session.settleTimer) {
    clearTimeout(session.settleTimer)
  }
  session.settleTimer = setTimeout(() => {
    finalizeUtterance(session)
  }, 900)
}

export function voiceCallStop(callId: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed) {
    return
  }
  if (session.settleTimer) {
    clearTimeout(session.settleTimer)
    session.settleTimer = null
  }
  session.transcriptParts = []
  session.busy = false
  session.emit({ type: 'status', status: 'listening' })
}

export function closeVoiceCall(callId: string): void {
  const session = sessions.get(callId)
  if (!session) {
    return
  }
  session.closed = true
  if (session.settleTimer) {
    clearTimeout(session.settleTimer)
    session.settleTimer = null
  }
  session.client.close()
  sessions.delete(callId)
}
