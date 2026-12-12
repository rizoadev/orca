import { ipcMain, type WebContents } from 'electron'
import type { IpcHandleRegistrar } from '../../../../main/ipc/lazy-ipc-handle-group'
import type {
  VoiceCallEvent,
  VoiceCallKeyStatus,
  VoiceCallStartArgs,
  VoiceDistillArgs,
  VoiceDistillResult,
  VoicePrefs
} from '../../../../shared/voice-call-types'
import {
  clearGeminiApiKey,
  hasGeminiApiKey,
  readGeminiApiKey,
  saveGeminiApiKey
} from '../voice/gemini-api-key-store'
import {
  closeVoiceCall,
  startVoiceCall,
  voiceCallSendAudioChunk,
  voiceCallSendAudioStreamEnd,
  voiceCallSendText,
  voiceCallStop
} from '../voice/voice-call-session'
import { getVoicePrefs, saveVoicePrefs } from '../voice/voice-prefs-store'
import { distillVoiceRelay } from '../voice/voice-relay-distill'

function emitToSender(sender: WebContents, event: VoiceCallEvent): void {
  if (sender.isDestroyed()) {
    return
  }
  sender.send('voiceCall:event', event)
}

// Invoke channels register lazily (main/ipc/lazy-speech-handlers.ts); the
// one-way audio fast-path channels always register on the real ipcMain.
export function registerVoiceCallHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle('voiceCall:getKeyStatus', (): VoiceCallKeyStatus => {
    const configured = hasGeminiApiKey()
    let maskedKey: string | undefined
    if (configured) {
      try {
        const key = readGeminiApiKey()
        if (key && key.length > 8) {
          maskedKey = `${key.slice(0, 6)}••••${key.slice(-4)}`
        } else if (key) {
          maskedKey = '••••••••'
        }
      } catch {
        /* ignore */
      }
    }
    return {
      gemini: configured,
      maskedKey
    }
  })

  ipc.handle('voiceCall:saveGeminiApiKey', (_event, apiKey: string) => {
    saveGeminiApiKey(String(apiKey ?? ''))
    return { configured: true }
  })

  ipc.handle('voiceCall:clearGeminiApiKey', () => {
    clearGeminiApiKey()
    return { configured: false }
  })

  ipc.handle('voiceCall:start', (event, callId: string, args?: VoiceCallStartArgs) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    startVoiceCall(callId, args ?? {}, (payload) => emitToSender(event.sender, payload))
  })

  ipc.handle('voiceCall:stop', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceCallStop(callId)
  })

  ipc.handle('voiceCall:close', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    closeVoiceCall(callId)
  })

  ipc.handle('voiceCall:sendText', (_event, callId: string, text: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceCallSendText(callId, text)
  })

  ipc.handle('voiceCall:getVoicePrefs', (): VoicePrefs => getVoicePrefs())

  ipc.handle('voiceCall:saveVoicePrefs', (_event, prefs: VoicePrefs) => {
    saveVoicePrefs(prefs ?? {})
  })

  ipc.handle(
    'voiceCall:distillVoiceRelay',
    (_event, args: VoiceDistillArgs): Promise<VoiceDistillResult> =>
      distillVoiceRelay(
        args ?? {
          userUtterance: '',
          agentReply: ''
        }
      )
  )

  // Fast-path one-way sends for streaming mic PCM audio
  ipcMain.removeAllListeners('voiceCall:audioChunk')
  ipcMain.removeAllListeners('voiceCall:audioStreamEnd')

  ipcMain.on('voiceCall:audioChunk', (_event, callId: string, base64: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceCallSendAudioChunk(callId, base64)
  })

  ipcMain.on('voiceCall:audioStreamEnd', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceCallSendAudioStreamEnd(callId)
  })
}
