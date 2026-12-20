import { useCallback } from 'react'
import { useAppStore } from '@/store'

/**
 * Forward a spoken prompt into the active tab's Pi CLI terminal via pty write.
 * Same targeting as the removed standby panel: active tab → first pty → `writeAccepted`.
 * Returns true only when something was actually written.
 */
export function useLiveTerminalDispatch(): (text: string) => boolean {
  return useCallback((text: string): boolean => {
    const state = useAppStore.getState()
    const ptyId = state.activeTabId ? state.ptyIdsByTabId[state.activeTabId]?.[0] : undefined

    if (ptyId && window.api?.pty?.writeAccepted) {
      void window.api.pty.writeAccepted(ptyId, `${text}\r`, 'driving')
      return true
    }
    return false
  }, [])
}
