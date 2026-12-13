import type {
  VoiceLiveEvent,
  VoiceLiveStartArgs,
  VoiceLiveStatus
} from '../../../../shared/voice-call-types'
import { GeminiLiveClient, type GeminiLiveHandlers } from './gemini-live-client'
import { readGeminiApiKey } from './gemini-api-key-store'
import { resolveLiveModelId, resolveLiveThinkingLevel } from './voice-prefs-store'

// Live call mode: two-way real-time conversation. Gemini answers with audio and
// the user can barge in; nothing is injected into the Pi CLI.
const LIVE_SYSTEM_INSTRUCTION =
  'Kamu adalah asisten percakapan suara real-time. Jawab dengan natural dan singkat dalam Bahasa Indonesia. ' +
  'Jangan pernah menyebut Pi CLI, terminal, atau menginstruksikan pengguna menyalin teks ke terminal. ' +
  'Percakapan ini murni suara dua arah.'

/**
 * A text-only Live model cannot answer with audio, so a live call started with one is silent.
 * Fall back to the default conversational model instead of starting a dead session.
 */
function resolveLiveCapableModel(model: string | undefined): string | undefined {
  if (!model) {
    return undefined
  }
  return model.includes('transcribe-live') ? undefined : model
}

type VoiceLiveSession = {
  callId: string
  client: GeminiLiveClient | null
  emit: (event: VoiceLiveEvent) => void
  closed: boolean
  userSpeaking: boolean
  agentSpeaking: boolean
  muted: boolean
  lastError: string | null
  status: VoiceLiveStatus
}

const sessions = new Map<string, VoiceLiveSession>()

function setStatus(session: VoiceLiveSession, status: VoiceLiveStatus, error?: string): void {
  session.status = status
  session.emit({ type: 'status', status, error })
}

function buildLiveCallbacks(session: VoiceLiveSession): GeminiLiveHandlers {
  return {
    onReady: () => setStatus(session, 'listening'),
    onUserTranscript: (text) => {
      if (!text) {
        return
      }
      // Barge-in: user speech detected while the agent audio is still streaming.
      if (session.agentSpeaking) {
        session.agentSpeaking = false
        session.emit({ type: 'bargeIn' })
      }
      session.userSpeaking = true
      session.emit({ type: 'userTranscript', text })
    },
    onTranscript: (text, final) => {
      if (text) {
        const startedSpeaking = !session.agentSpeaking
        session.agentSpeaking = true
        session.userSpeaking = false
        session.emit({ type: 'agentTranscript', text, final })
        if (startedSpeaking) {
          setStatus(session, 'speaking')
        }
      } else if (final) {
        session.agentSpeaking = false
        setStatus(session, session.closed ? 'idle' : 'listening')
      }
    },
    onAudio: (data, sampleRate) => {
      if (!session.muted && !session.closed) {
        session.emit({ type: 'audioChunk', data, sampleRate })
      }
    },
    onTurnComplete: () => {
      session.userSpeaking = false
    },
    onError: (error) => {
      let msg = error.message
      if (msg.includes('403') || msg.includes('leaked') || msg.includes('PERMISSION_DENIED')) {
        msg =
          'API key terdeteksi bocor/leaked dan diblokir oleh Google. Harap generate key baru di Google AI Studio (aistudio.google.com).'
      }
      session.lastError = msg
      session.agentSpeaking = false
      setStatus(session, 'error', msg)
    },
    onClose: (code, reason) => {
      if (session.closed) {
        return
      }
      if (code !== 1000 && code !== 1005) {
        let msg = reason || `Koneksi Google Gemini ditutup (kode ${code}).`
        if (code === 1008) {
          msg = isLiveModelRejection(reason)
            ? `Model "${session.client?.modelName ?? 'unknown'}" tidak tersedia untuk Live API. Set GEMINI_LIVE_MODEL ke model Live yang aktif.`
            : 'API key tidak valid, kuota habis, atau key diblokir oleh Google.'
        }
        session.lastError = msg
        setStatus(session, 'error', msg)
        return
      }
      if (!session.lastError) {
        setStatus(session, 'idle')
      }
    }
  }
}

function isLiveModelRejection(reason: string): boolean {
  return /bidiGenerateContent|not found|not supported|does not exist/i.test(reason)
}

export function startVoiceLiveCall(
  callId: string,
  args: VoiceLiveStartArgs,
  emit: (event: VoiceLiveEvent) => void
): void {
  closeVoiceLiveCall(callId)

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

  const session: VoiceLiveSession = {
    callId,
    client: null,
    emit,
    closed: false,
    userSpeaking: false,
    agentSpeaking: false,
    muted: false,
    lastError: null,
    status: 'connecting'
  }

  session.client = new GeminiLiveClient(
    {
      apiKey,
      model: resolveLiveCapableModel(resolveLiveModelId(args.model)),
      thinkingLevel: resolveLiveThinkingLevel(args.thinkingLevel),
      voice: args.voice ?? 'Leda',
      systemInstruction: args.systemInstruction ?? LIVE_SYSTEM_INSTRUCTION
    },
    buildLiveCallbacks(session)
  )

  sessions.set(callId, session)
  setStatus(session, 'connecting')
  session.client.connect()
}

export function setVoiceLiveMuted(callId: string, muted: boolean): void {
  const session = sessions.get(callId)
  if (!session || session.closed) {
    return
  }
  session.muted = muted
  if (muted && session.agentSpeaking) {
    session.agentSpeaking = false
  }
}

export function voiceLiveSendAudioChunk(callId: string, base64: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed || !session.client) {
    return
  }
  session.client.sendAudioChunk(base64)
}

export function voiceLiveSendAudioStreamEnd(callId: string): void {
  const session = sessions.get(callId)
  if (!session || session.closed || !session.client) {
    return
  }
  session.client.sendAudioStreamEnd()
}

export function closeVoiceLiveCall(callId: string): void {
  const session = sessions.get(callId)
  if (!session) {
    return
  }
  session.closed = true
  session.client?.close()
  sessions.delete(callId)
}
