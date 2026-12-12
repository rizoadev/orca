/**
 * Custom activity bar items for the right sidebar.
 * Each custom module registers its icon and title here.
 */
import { Bot, ListTodo, Mic } from 'lucide-react'
import type { ActivityBarItem } from '@/components/right-sidebar/activity-bar/activity-bar-buttons'
import { translate } from '@/i18n/i18n'

export function getCustomActivityItems(): ActivityBarItem[] {
  return [
    {
      id: 'issues' as ActivityBarItem['id'],
      icon: ListTodo,
      title: translate('custom.issues', 'Issues'),
      shortcut: ''
    },
    {
      id: 'bots' as ActivityBarItem['id'],
      icon: Bot,
      title: translate('custom.bots', 'Bots'),
      shortcut: ''
    },
    {
      id: 'voice',
      icon: Mic,
      title: translate('custom.voice', 'Voice'),
      shortcut: ''
    }
  ]
}
