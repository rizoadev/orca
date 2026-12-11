import { Suspense } from 'react'
import { Phone, PhoneOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'

// Why: the panel belongs to this module and loads on first toggle.
const VoiceCallPanel = lazy(() => import('../../../../panel'))

export function LiveCallToggleButton({
  open,
  onToggle
}: {
  open: boolean
  onToggle: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = open
    ? t('custom.voiceCall.close', 'Tutup Live Call')
    : t('custom.voiceCall.open', 'Buka Live Call')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={open ? 'secondary' : 'ghost'}
          size="icon-sm"
          aria-label={label}
          onClick={onToggle}
          className="pointer-coarse:size-11"
        >
          {open ? <PhoneOff className="size-4" /> : <Phone className="size-4" />}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function LiveCallPanel(): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="scrollbar-sleek mb-2 max-h-96 w-full overflow-y-auto rounded-lg border border-border bg-background/50 opacity-80">
      <Suspense
        fallback={
          <div className="p-3 text-xs text-muted-foreground">
            {t('custom.voiceCall.loading', 'Memuat Live Call…')}
          </div>
        }
      >
        <VoiceCallPanel />
      </Suspense>
    </div>
  )
}
