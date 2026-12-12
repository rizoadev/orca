import { Mic } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { VoiceMode } from './VoiceCallPanel'

type Props = {
  mode: VoiceMode
  onToggleMode: (mode: VoiceMode) => void
  apiKeyConfigured: boolean | null
  maskedKey: string
  showKeySetup: boolean
  onToggleKeySetup: () => void
  apiKeyInput: string
  onApiKeyInputChange: (value: string) => void
  onSaveKey: () => void
}

export function VoiceCallHeader({
  mode,
  onToggleMode,
  apiKeyConfigured,
  maskedKey,
  showKeySetup,
  onToggleKeySetup,
  apiKeyInput,
  onApiKeyInputChange,
  onSaveKey
}: Props): React.JSX.Element {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Mic className="size-4 text-primary" />
          <span className="text-sm font-medium">Google Voice</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title={maskedKey ? `API Key: ${maskedKey}` : 'Setup API Key'}
            onClick={onToggleKeySetup}
          >
            <span
              className={`text-[11px] font-medium ${apiKeyConfigured ? 'text-primary' : 'text-amber-500'}`}
            >
              {apiKeyConfigured ? 'Key' : 'Setup'}
            </span>
          </Button>
        </div>
      </div>

      {/* Mode switcher */}
      <div className="flex gap-1 border-b border-border p-1.5 bg-background">
        {(
          [
            ['standby', 'Standby → Pi CLI'],
            ['live', 'Live Call']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onToggleMode(id)}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
              mode === id
                ? 'bg-primary/10 text-foreground'
                : 'text-muted-foreground hover:bg-accent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* API Key Form */}
      {(showKeySetup || apiKeyConfigured === false) && (
        <div className="border-b border-border bg-card/60 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-medium text-foreground">Google Gemini API Key</p>
            {maskedKey && (
              <span className="font-mono text-[11px] text-muted-foreground">{maskedKey}</span>
            )}
          </div>
          <p className="text-muted-foreground">
            Disimpan permanen via safeStorage (~/.orca). Berlaku untuk semua sesi Orca.
          </p>
          <div className="flex gap-2">
            <Input
              type="password"
              placeholder={maskedKey ? 'Masukkan key baru untuk mengganti…' : 'AIzaSy...'}
              value={apiKeyInput}
              onChange={(e) => onApiKeyInputChange(e.target.value)}
              className="h-8 text-xs"
            />
            <Button size="sm" className="h-8 text-xs" onClick={onSaveKey}>
              Simpan
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
