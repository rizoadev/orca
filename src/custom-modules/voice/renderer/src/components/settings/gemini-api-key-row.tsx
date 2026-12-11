import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSetting } from '@/components/settings/section-layout/SearchableSetting'
import type { Translate } from '@/i18n/use-translate'

export function GeminiApiKeyRow({ t }: { t: Translate }): React.JSX.Element {
  const [configured, setConfigured] = useState(false)
  const [masked, setMasked] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void window.api?.voiceCall?.getKeyStatus().then(
      (res) => {
        setConfigured(Boolean(res?.gemini))
        setMasked(res?.maskedKey ?? '')
      },
      () => undefined
    )
  }, [])

  const saveKey = (): void => {
    const key = draft.trim()
    if (!key || busy) {
      return
    }
    setBusy(true)
    window.api?.voiceCall
      ?.saveGeminiApiKey(key)
      .then(() => window.api?.voiceCall?.getKeyStatus())
      .then((res) => {
        setConfigured(Boolean(res?.gemini))
        setMasked(res?.maskedKey ?? '')
        setDraft('')
      })
      .catch(() => undefined)
      .finally(() => setBusy(false))
  }

  return (
    <SearchableSetting
      id="accounts-gemini-api-key"
      title={t('auto.components.settings.AccountsPane.geminiApiKeyTitle', 'Google Gemini API Key')}
      description={t(
        'auto.components.settings.AccountsPane.geminiApiKeyDescription',
        'Used by the voice call feature to transcribe speech and read summaries aloud. Stored permanently via safeStorage (~/.orca).'
      )}
      keywords={['gemini', 'api key', 'voice', 'speech', 'tts']}
      className="flex items-end justify-between gap-4 py-3"
    >
      <div className="min-w-0 flex-1 space-y-2">
        <div className="space-y-0.5">
          <Label>Gemini API Key</Label>
          <p className="text-xs text-muted-foreground">
            {configured ? (masked ? `Tersimpan: ${masked}` : 'Sudah diatur') : 'Belum diatur'}
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            type="password"
            placeholder="AIzaSy..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="h-8 text-xs"
          />
          <Button
            size="sm"
            className="h-8 text-xs"
            onClick={saveKey}
            disabled={busy || !draft.trim()}
          >
            Simpan
          </Button>
        </div>
      </div>
    </SearchableSetting>
  )
}
