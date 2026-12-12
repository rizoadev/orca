import { ipcMain, type WebContents } from 'electron'
import type { IpcHandleRegistrar } from '../../../../main/ipc/lazy-ipc-handle-group'
import type { VoiceLiveEvent, VoiceLiveStartArgs } from '../../../../shared/voice-call-types'
import {
  closeVoiceLiveCall,
  setVoiceLiveMuted,
  startVoiceLiveCall,
  voiceLiveSendAudioChunk,
  voiceLiveSendAudioStreamEnd
} from '../voice/voice-live-session'

function emitToSender(sender: WebContents, event: VoiceLiveEvent): void {
  if (sender.isDestroyed()) {
    return
  }
  sender.send('voiceLive:event', event)
}

// Called from main/ipc/speech.ts after registerSpeechHandlers; registers all
// live-call channels eagerly on ipcMain.
export function registerVoiceLiveHandlers(ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle('voiceLive:start', (event, callId: string, args?: VoiceLiveStartArgs) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    startVoiceLiveCall(callId, args ?? {}, (payload) => emitToSender(event.sender, payload))
  })

  ipc.handle('voiceLive:stop', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    closeVoiceLiveCall(callId)
  })

  ipc.handle('voiceLive:close', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    closeVoiceLiveCall(callId)
  })

  ipc.handle('voiceLive:setMuted', (_event, callId: string, muted: boolean) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    setVoiceLiveMuted(callId, Boolean(muted))
  })

  // Fast-path one-way sends for streaming mic PCM audio
  ipcMain.removeAllListeners('voiceLive:audioChunk')
  ipcMain.removeAllListeners('voiceLive:audioStreamEnd')

  ipcMain.on('voiceLive:audioChunk', (_event, callId: string, base64: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceLiveSendAudioChunk(callId, base64)
  })

  ipcMain.on('voiceLive:audioStreamEnd', (_event, callId: string) => {
    if (typeof callId !== 'string' || !callId) {
      return
    }
    voiceLiveSendAudioStreamEnd(callId)
  })
}
