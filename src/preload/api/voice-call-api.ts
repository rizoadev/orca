import type {
  VoiceCallApi,
  VoiceLiveEvent,
  VoiceLiveStartArgs
} from '../../shared/voice-call-types'

export type { VoiceCallApi }

// The live-call surface ships as an optional namespace on the bridge so old
// renderer builds that predate it keep working.
export type VoiceCallBridge = VoiceCallApi & {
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
