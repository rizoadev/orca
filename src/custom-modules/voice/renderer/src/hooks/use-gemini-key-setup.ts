import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

/**
 * Gemini API key state + save flow for the shared voice header (standby + live modes).
 */
export function useGeminiKeySetup(): {
  apiKeyConfigured: boolean | null
  maskedKey: string
  apiKeyInput: string
  setApiKeyInput: React.Dispatch<React.SetStateAction<string>>
  showKeySetup: boolean
  setShowKeySetup: React.Dispatch<React.SetStateAction<boolean>>
  saveKey: () => Promise<void>
  /** Refresh key status from IPC; resolves to whether a key is configured. */
  refreshKeyStatus: () => Promise<boolean>
} {
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(null)
  const [maskedKey, setMaskedKey] = useState('')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [showKeySetup, setShowKeySetup] = useState(false)

  const refreshKeyStatus = useCallback(async (): Promise<boolean> => {
    try {
      const res = await window.api?.voiceCall?.getKeyStatus()
      setApiKeyConfigured(res?.gemini ?? false)
      setMaskedKey(res?.maskedKey ?? '')
      return res?.gemini ?? false
    } catch {
      setApiKeyConfigured(false)
      return false
    }
  }, [])

  useEffect(() => {
    void refreshKeyStatus()
  }, [refreshKeyStatus])

  const saveKey = async (): Promise<void> => {
    if (!apiKeyInput.trim()) {
      return
    }
    try {
      await window.api?.voiceCall?.saveGeminiApiKey(apiKeyInput.trim())
      setApiKeyInput('')
      setShowKeySetup(false)
      await refreshKeyStatus()
      toast.success('Gemini API key berhasil disimpan permanen!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan key')
    }
  }

  return {
    apiKeyConfigured,
    maskedKey,
    apiKeyInput,
    setApiKeyInput,
    showKeySetup,
    setShowKeySetup,
    saveKey,
    refreshKeyStatus
  }
}
