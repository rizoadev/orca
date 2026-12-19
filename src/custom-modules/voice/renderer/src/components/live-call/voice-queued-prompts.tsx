import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import type { VoiceChatRelay, VoiceQueuedPrompt } from './voice-chat-relay-context'

export function VoiceQueuedPrompts({ relay }: { relay: VoiceChatRelay }): React.JSX.Element | null {
  const t = useTranslate()
  if (relay.queuedPrompts.length === 0) {
    return null
  }
  return (
    <div className="space-y-1 px-3 pb-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {relay.queuedPrompts.length} {t('custom.voiceCall.queuedPrompts', 'Prompt antrian')}
      </div>
      {relay.queuedPrompts.map((prompt) => (
        <VoiceQueuedPromptRow key={prompt.messageId} prompt={prompt} relay={relay} />
      ))}
    </div>
  )
}

function VoiceQueuedPromptRow({
  prompt,
  relay
}: {
  prompt: VoiceQueuedPrompt
  relay: VoiceChatRelay
}): React.JSX.Element {
  const t = useTranslate()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(prompt.text)
  const [saving, setSaving] = useState(false)

  // The host republishes the queue after a save; re-sync the idle draft so a re-edit starts fresh.
  useEffect(() => {
    if (!editing) {
      setDraft(prompt.text)
    }
  }, [prompt.text, editing])

  const startEdit = (): void => {
    setDraft(prompt.text)
    setEditing(true)
  }

  const handleSave = async (): Promise<void> => {
    setSaving(true)
    const outcome = await relay.saveQueuedPrompt(prompt.messageId, draft)
    setSaving(false)
    switch (outcome) {
      case 'saved':
        setEditing(false)
        toast.success(t('custom.voiceCall.queueSaved', 'Prompt antrian disimpan.'))
        break
      case 'changed':
        setDraft(prompt.text)
        toast.error(
          t('custom.voiceCall.queueChanged', 'Prompt berubah di chat. Muat ulang dan coba lagi.')
        )
        break
      case 'not-editable':
        toast.error(t('custom.voiceCall.queueNotEditable', 'Prompt ini tidak bisa diedit.'))
        break
      case 'gone':
        setEditing(false)
        break
      case 'failed':
        toast.error(t('custom.voiceCall.queueSaveFailed', 'Gagal menyimpan prompt antrian.'))
        break
    }
  }

  const handleRemove = (): void => {
    void relay.removeQueuedPrompt(prompt.messageId)
    toast.success(t('custom.voiceCall.queueRemoved', 'Prompt antrian dihapus.'))
  }

  if (editing) {
    return (
      <div className="space-y-1">
        <textarea
          autoFocus
          rows={2}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="w-full rounded-md border border-border bg-background p-1.5 text-xs"
        />
        <div className="flex gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-6 px-2 text-[11px]"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {t('custom.voiceCall.queueSave', 'Simpan')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={() => setEditing(false)}
          >
            {t('custom.voiceCall.queueCancel', 'Batal')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{prompt.text}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={t('custom.voiceCall.queueEdit', 'Edit prompt antrian')}
        onClick={startEdit}
      >
        <Pencil className="size-3" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="text-destructive hover:text-destructive"
        aria-label={t('custom.voiceCall.queueRemove', 'Hapus prompt antrian')}
        onClick={handleRemove}
      >
        <Trash2 className="size-3" />
      </Button>
    </div>
  )
}
