import { ipcRenderer } from 'electron'
import type {
  VoiceCallApi,
  VoiceCallEvent,
  VoiceCallStartArgs,
  VoiceDistillArgs,
  VoicePrefs,
  VoiceLiveEvent,
  VoiceLiveStartArgs
} from '../../shared/voice-call-types'

export const voiceCallBridge: VoiceCallApi & {
  live: {
    start: (callId: string, args?: VoiceLiveStartArgs) => Promise<void>
    stop: (callId: string) => Promise<void>
    close: (callId: string) => Promise<void>
    setMuted: (callId: string, muted: boolean) => Promise<void>
    sendAudioChunk: (callId: string, base64: string) => void
    sendAudioStreamEnd: (callId: string) => void
    onEvent: (handler: (event: VoiceLiveEvent) => void) => () => void
  }
} = {
  getKeyStatus: () => ipcRenderer.invoke('voiceCall:getKeyStatus'),
  saveGeminiApiKey: (key: string) => ipcRenderer.invoke('voiceCall:saveGeminiApiKey', key),
  clearGeminiApiKey: () => ipcRenderer.invoke('voiceCall:clearGeminiApiKey'),
  start: (callId: string, args?: VoiceCallStartArgs) =>
    ipcRenderer.invoke('voiceCall:start', callId, args),
  stop: (callId: string) => ipcRenderer.invoke('voiceCall:stop', callId),
  close: (callId: string) => ipcRenderer.invoke('voiceCall:close', callId),
  sendText: (callId: string, text: string) =>
    ipcRenderer.invoke('voiceCall:sendText', callId, text),
  sendAudioChunk: (callId: string, base64: string) =>
    ipcRenderer.send('voiceCall:audioChunk', callId, base64),
  sendAudioStreamEnd: (callId: string) => ipcRenderer.send('voiceCall:audioStreamEnd', callId),
  getVoicePrefs: () => ipcRenderer.invoke('voiceCall:getVoicePrefs'),
  saveVoicePrefs: (prefs: VoicePrefs) => ipcRenderer.invoke('voiceCall:saveVoicePrefs', prefs),
  distillVoiceRelay: (args: VoiceDistillArgs) =>
    ipcRenderer.invoke('voiceCall:distillVoiceRelay', args),
  onEvent: (handler: (event: VoiceCallEvent) => void) => {
    const listener = (_event: unknown, data: VoiceCallEvent) => handler(data)
    ipcRenderer.on('voiceCall:event', listener)
    return () => {
      ipcRenderer.removeListener('voiceCall:event', listener)
    }
  },
  live: {
    start: (callId: string, args?: VoiceLiveStartArgs) =>
      ipcRenderer.invoke('voiceLive:start', callId, args),
    stop: (callId: string) => ipcRenderer.invoke('voiceLive:stop', callId),
    close: (callId: string) => ipcRenderer.invoke('voiceLive:close', callId),
    setMuted: (callId: string, muted: boolean) =>
      ipcRenderer.invoke('voiceLive:setMuted', callId, muted),
    sendAudioChunk: (callId: string, base64: string) =>
      ipcRenderer.send('voiceLive:audioChunk', callId, base64),
    sendAudioStreamEnd: (callId: string) => ipcRenderer.send('voiceLive:audioStreamEnd', callId),
    onEvent: (handler: (event: VoiceLiveEvent) => void) => {
      const listener = (_event: unknown, data: VoiceLiveEvent) => handler(data)
      ipcRenderer.on('voiceLive:event', listener)
      return () => {
        ipcRenderer.removeListener('voiceLive:event', listener)
      }
    }
  }
}
