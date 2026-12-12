import type { IssueRow } from './issues-panel-rows'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import type { Repo } from '../../../../../../shared/types'
import type { CreateIssueSubmitInput } from './issues-panel-create-dialog'
import type { CreatedIssueResult } from './issues-panel-create-actions'
export async function createJiraIssue(
  repo: Repo,
  input: CreateIssueSubmitInput
): Promise<CreatedIssueResult> {
  const binding = repo.defaultJiraProject
  if (!binding || !input.issueTypeId) {
    throw new Error(
      translate(
        'auto.components.right.sidebar.issuesPanel.jiraAttachFirst',
        'Attach a Jira project and select an issue type.'
      )
    )
  }
  const result = await window.api.jira.createIssue({
    projectId: binding.id,
    issueTypeId: input.issueTypeId,
    title: input.title,
    description: input.body || undefined,
    siteId: binding.siteId
  })
  if (!result.ok) {
    throw new Error(result.error)
  }
  toast.success(
    translate('auto.components.right.sidebar.issuesPanel.createdJira', 'Created {{key}}', {
      key: result.key
    })
  )
  const item = await window.api.jira.getIssue({ key: result.key, siteId: binding.siteId })
  if (!item) {
    throw new Error(
      translate(
        'auto.components.right.sidebar.issuesPanel.jiraCreatedReload',
        'Issue created. Refresh to load it.'
      )
    )
  }
  return { provider: 'jira', item }
}

export async function closeJiraIssue(repo: Repo, row: IssueRow): Promise<void> {
  const siteId = row.jiraItem?.siteId ?? repo.defaultJiraProject?.siteId
  const transitions = await window.api.jira.listTransitions({
    key: row.label,
    siteId,
    strict: false
  })
  const transition = transitions
    .toReversed()
    .find((t) => /done|complete|resolve|close/i.test(`${t.name} ${t.to.name}`))
  if (!transition) {
    throw new Error(
      translate(
        'auto.components.right.sidebar.issuesPanel.jiraNoDoneTransition',
        'No completed transition is available for this Jira issue.'
      )
    )
  }
  const result = await window.api.jira.updateIssue({
    key: row.label,
    siteId,
    updates: { transitionId: transition.id }
  })
  if (!result.ok) {
    throw new Error(result.error)
  }
}
