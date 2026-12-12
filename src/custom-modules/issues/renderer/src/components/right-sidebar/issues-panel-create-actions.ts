import { closeJiraIssue, createJiraIssue } from './issues-panel-jira-create'
import type { JiraIssue } from '../../../../../../shared/jira/jira-types'
import { toast } from 'sonner'
import type {
  GitHubWorkItem,
  GitLabWorkItem,
  LinearIssue,
  Repo
} from '../../../../../../shared/types'
import { translate } from '@/i18n/i18n'
import { linearCreateIssue, linearUpdateIssue } from '@/runtime/linear/runtime-linear-issue-client'
import { linearListTeams, linearTeamStates } from '@/runtime/linear/runtime-linear-project-client'
import type { CreateIssueSubmitInput } from './issues-panel-create-dialog'
import type { TaskSourceContext } from '../../../../../../shared/work-items/task-source-context'
import { gitLabModuleApi, gitLabModuleSelector } from '../../gitlab-host-api'
import { getRepoIssueSourceContext, type IssueRow } from './issues-panel-rows'
import type { RepoIssueProvider } from './repo-issue-provider'

export type CreatedIssueResult =
  | { provider: 'github'; item: GitHubWorkItem }
  | { provider: 'gitlab'; item: GitLabWorkItem }
  | { provider: 'linear'; item: LinearIssue }
  | { provider: 'jira'; item: JiraIssue }

async function createLinearIssue(args: {
  repo: Repo
  input: CreateIssueSubmitInput
  binding: { workspaceId: string; projectId: string; projectName?: string }
}): Promise<CreatedIssueResult | null> {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: getRepoIssueSourceContext only returns null for a null repo, and callers already unwrapped one.
  const settings = getRepoIssueSourceContext(args.repo, 'linear') as TaskSourceContext
  // Why: the panel keeps the GitHub/GitLab title+body form, so Linear needs a
  // team resolved for it — prefer the attached project's team, else the first
  // team in the bound workspace.
  const teams = await linearListTeams(settings, args.binding.workspaceId).catch(() => [])
  const team = teams[0]
  if (!team) {
    toast.error(
      translate(
        'auto.components.right.sidebar.issuesPanel.linearNoTeam',
        'No Linear team is available in the attached workspace.'
      )
    )
    return null
  }
  const result = await linearCreateIssue(settings, {
    teamId: team.id,
    title: args.input.title,
    description: args.input.body || undefined,
    workspaceId: args.binding.workspaceId,
    projectId: args.binding.projectId
  })
  if (!result.ok) {
    toast.error(
      result.error ||
        translate(
          'auto.components.right.sidebar.issuesPanel.createFailed',
          'Failed to create issue.'
        )
    )
    return null
  }
  toast.success(
    translate('auto.components.right.sidebar.issuesPanel.createdLinear', 'Created {{value0}}', {
      value0: result.identifier
    })
  )
  return {
    provider: 'linear',
    item: {
      id: result.id,
      identifier: result.identifier,
      title: args.input.title,
      url: result.url,
      description: args.input.body || undefined,
      workspaceId: args.binding.workspaceId,
      state: { name: '', type: '', color: '' },
      team: { id: team.id, name: team.name, key: team.key ?? '' },
      labels: [],
      labelIds: [],
      priority: 0,
      updatedAt: new Date().toISOString()
    }
  }
}

export async function createRepoIssue(args: {
  provider: RepoIssueProvider | 'jira'
  repo: Repo
  input: CreateIssueSubmitInput
  /** Required for Linear: the attached project drives team/project on create. */
  linearBinding?: { workspaceId: string; projectId: string; projectName?: string } | null
}): Promise<CreatedIssueResult | null> {
  if (args.provider === 'jira') {
    return createJiraIssue(args.repo, args.input)
  }
  if (args.provider === 'linear') {
    if (!args.linearBinding) {
      toast.error(
        translate(
          'auto.components.right.sidebar.issuesPanel.linearAttachFirst',
          'Attach a Linear project before creating issues.'
        )
      )
      return null
    }
    return createLinearIssue({
      repo: args.repo,
      input: args.input,
      binding: args.linearBinding
    })
  }

  if (args.provider === 'github') {
    const result = await window.api.gh.createIssue({
      repoPath: args.repo.path,
      repoId: args.repo.id,
      sourceContext: getRepoIssueSourceContext(args.repo, 'github'),
      title: args.input.title,
      body: args.input.body
    })
    if (!result.ok) {
      toast.error(
        result.error ||
          translate(
            'auto.components.right.sidebar.issuesPanel.createFailed',
            'Failed to create issue.'
          )
      )
      return null
    }
    toast.success(
      translate('auto.components.right.sidebar.issuesPanel.created', 'Opened issue #{{value0}}', {
        value0: result.number
      })
    )
    return {
      provider: 'github',
      item: {
        id: `issue:${String(result.number)}`,
        repoId: args.repo.id,
        type: 'issue',
        number: result.number,
        title: args.input.title,
        state: 'open',
        url: result.url,
        labels: [],
        updatedAt: new Date().toISOString(),
        author: null
      }
    }
  }

  const result = await gitLabModuleApi(args.repo).createIssue({
    ...gitLabModuleSelector(args.repo),
    title: args.input.title,
    body: args.input.body
  })
  if (!result.ok) {
    toast.error(
      result.error ||
        translate(
          'auto.components.right.sidebar.issuesPanel.createFailed',
          'Failed to create issue.'
        )
    )
    return null
  }
  toast.success(
    translate('auto.components.right.sidebar.issuesPanel.created', 'Opened issue #{{value0}}', {
      value0: result.number
    })
  )
  return {
    provider: 'gitlab',
    item: {
      id: `gitlab-issue-${args.repo.id}-${result.number}`,
      type: 'issue',
      number: result.number,
      title: args.input.title,
      state: 'opened',
      url: result.url,
      labels: [],
      updatedAt: new Date().toISOString(),
      author: null,
      repoId: args.repo.id
    }
  }
}

async function closeLinearIssue(args: {
  repo: Repo
  issue: LinearIssue
  /** Why: 'Done' must not fall back to a cancel state; only close accepts one. */
  doneOnly?: boolean
}): Promise<boolean> {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: getRepoIssueSourceContext only returns null for a null repo, and the caller already unwrapped one.
  const settings = getRepoIssueSourceContext(args.repo, 'linear') as TaskSourceContext
  const teamId = args.issue.team?.id
  if (!teamId) {
    toast.error(
      translate('auto.components.right.sidebar.issuesPanel.closeFailed', 'Failed to close issue.')
    )
    return false
  }
  const states = await linearTeamStates(settings, teamId, args.issue.workspaceId).catch(() => [])
  const completed = args.doneOnly
    ? states.find((state) => state.type === 'completed')
    : (states.find((state) => state.type === 'completed') ??
      states.find((state) => state.type === 'canceled'))
  if (!completed) {
    toast.error(
      translate(
        'auto.components.right.sidebar.issuesPanel.linearNoCompletedState',
        'No completed state is available for this Linear team.'
      )
    )
    return false
  }
  const result = await linearUpdateIssue(
    settings,
    args.issue.id,
    { stateId: completed.id },
    args.issue.workspaceId
  )
  if (!result.ok) {
    toast.error(
      result.error ||
        translate('auto.components.right.sidebar.issuesPanel.closeFailed', 'Failed to close issue.')
    )
    return false
  }
  return true
}

export async function closeRepoIssue(args: {
  repo: Repo
  row: IssueRow
  doneOnly?: boolean
}): Promise<boolean> {
  if (args.row.provider === 'jira') {
    await closeJiraIssue(args.repo, args.row)
  } else if (args.row.provider === 'linear') {
    if (!args.row.linearItem) {
      return false
    }
    const ok = await closeLinearIssue({
      repo: args.repo,
      issue: args.row.linearItem,
      doneOnly: args.doneOnly
    })
    if (!ok) {
      return false
    }
  } else if (args.row.provider === 'github') {
    const result = await window.api.gh.updateIssue({
      repoPath: args.repo.path,
      repoId: args.repo.id,
      sourceContext: getRepoIssueSourceContext(args.repo, 'github'),
      number: args.row.number ?? 0,
      updates: { state: 'closed' }
    })
    if (!result.ok) {
      toast.error(
        result.error ||
          translate(
            'auto.components.right.sidebar.issuesPanel.closeFailed',
            'Failed to close issue.'
          )
      )
      return false
    }
  } else {
    const result = await gitLabModuleApi(args.repo).updateIssue({
      ...gitLabModuleSelector(args.repo),
      number: args.row.number ?? 0,
      updates: { state: 'closed' }
    })
    if (!result.ok) {
      toast.error(
        result.error ||
          translate(
            'auto.components.right.sidebar.issuesPanel.closeFailed',
            'Failed to close issue.'
          )
      )
      return false
    }
  }

  toast.success(
    args.doneOnly
      ? translate(
          'auto.components.right.sidebar.issuesPanel.markedDone',
          'Marked done: {{value0}}',
          { value0: args.row.label }
        )
      : translate('auto.components.right.sidebar.issuesPanel.closed', 'Closed issue {{value0}}', {
          value0: args.row.label
        })
  )
  return true
}
