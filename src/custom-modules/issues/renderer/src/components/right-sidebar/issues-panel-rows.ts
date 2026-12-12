import type { JiraIssue } from '../../../../../../shared/jira/jira-types'
import { projectHostSetupProjectionFromRepos } from '../../../../../../shared/project/host-setup/project-host-setup-projection'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import {
  normalizeTaskSourceContext,
  type TaskSourceContext
} from '../../../../../../shared/work-items/task-source-context'
import type {
  GitHubWorkItem,
  GitLabProjectRef,
  GitLabWorkItem,
  LinearIssue,
  Repo
} from '../../../../../../shared/types'
import { translate } from '@/i18n/i18n'
import type { RepoIssueProvider } from './repo-issue-provider'

export const ISSUE_LIST_LIMIT = 40
export const GITHUB_OPEN_ISSUES_QUERY = 'is:issue is:open'

const relativeTimeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export function formatIssueRelativeTime(input: string | undefined): string {
  if (!input) {
    return ''
  }
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const diffMs = date.getTime() - Date.now()
  const diffMinutes = Math.round(diffMs / 60_000)
  if (Math.abs(diffMinutes) < 60) {
    return relativeTimeFormatter.format(diffMinutes, 'minute')
  }

  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) {
    return relativeTimeFormatter.format(diffHours, 'hour')
  }

  const diffDays = Math.round(diffHours / 24)
  return relativeTimeFormatter.format(diffDays, 'day')
}

function buildGitLabIdentity(projectRef: GitLabProjectRef) {
  const pathParts = projectRef.path
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
  const projectName = pathParts.at(-1) ?? null
  const namespace = pathParts.length > 1 ? pathParts.slice(0, -1).join('/') : null
  return {
    provider: 'gitlab' as const,
    projectId: projectRef.path,
    namespace,
    project: projectName,
    webUrl: `https://${projectRef.host}/${projectRef.path}`
  }
}

function hostFromRemote(remoteUrl: string): string | null {
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(remoteUrl)) {
    const scpLike = remoteUrl.match(/^(?:[^@/:]+@)?([^:\s/]+):/)
    return scpLike?.[1]?.trim().toLowerCase() || null
  }
  try {
    return new URL(remoteUrl).hostname.toLowerCase() || null
  } catch {
    return null
  }
}

function pathFromRemote(remoteUrl: string): string | null {
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(remoteUrl)) {
    const scpLike = remoteUrl.match(/^(?:[^@/:]+@)?[^:\s/]+:([^\s]+?)(?:\.git)?$/)
    return scpLike?.[1]?.replace(/\/+$/, '') || null
  }
  try {
    return new URL(remoteUrl).pathname
      .replace(/^\/+/, '')
      .replace(/\.git$/i, '')
      .replace(/\/+$/, '')
  } catch {
    return null
  }
}

function buildGitLabProviderIdentityFromRepo(repo: Repo) {
  const remoteUrl = repo.gitRemoteIdentity?.remoteUrl?.trim()
  if (!remoteUrl) {
    return null
  }
  // Why: sourceContext only needs enough identity for routing/cache scope; the
  // main process still resolves the exact GitLab project from the repo path.
  const host =
    hostFromRemote(remoteUrl) ??
    repo.gitRemoteIdentity?.canonicalKey.split('/')[0]?.trim() ??
    'gitlab.com'
  const path =
    pathFromRemote(remoteUrl) ??
    repo.gitRemoteIdentity?.canonicalKey.split('/').slice(1).join('/') ??
    ''
  if (!path.includes('/')) {
    return null
  }
  return buildGitLabIdentity({ host, path })
}

export function getRepoIssueSourceContext(
  repo: Repo | null | undefined,
  provider: RepoIssueProvider
): TaskSourceContext | null {
  if (!repo) {
    return null
  }
  const projection = projectHostSetupProjectionFromRepos([repo])
  const project = projection.projects[0]
  const setup = projection.setups[0]
  const providerIdentity =
    provider === 'github' && project?.providerIdentity?.provider === 'github'
      ? project.providerIdentity
      : provider === 'gitlab'
        ? buildGitLabProviderIdentityFromRepo(repo)
        : null
  return normalizeTaskSourceContext({
    provider,
    projectId: setup?.projectId ?? project?.id ?? repo.id,
    hostId: setup?.hostId ?? getRepoExecutionHostId(repo),
    projectHostSetupId: setup?.id,
    repoId: repo.id,
    providerIdentity
  })
}

export type IssueRow = {
  id: string
  /** Numeric for github/gitlab; null for Linear (which uses a string identifier). */
  number: number | null
  /** Provider-agnostic display key, e.g. `#12` or `ENG-123`. */
  label: string
  title: string
  stateLabel: string
  stateTone: string
  updatedAt?: string
  url: string
  provider: RepoIssueProvider | 'jira'
  githubItem?: GitHubWorkItem
  gitlabItem?: GitLabWorkItem
  jiraItem?: JiraIssue
  linearItem?: LinearIssue
}

function gitlabStateTone(state: GitLabWorkItem['state']): string {
  if (state === 'closed') {
    return 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
  }
  if (state === 'merged') {
    return 'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300'
  }
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
}

function gitlabStateLabel(state: GitLabWorkItem['state']): string {
  if (state === 'closed') {
    return translate('auto.components.TaskPage.d09bf34db7', 'Closed')
  }
  if (state === 'merged') {
    return translate('auto.components.github.pr.merge.state.83ecdbb4a6', 'Merged')
  }
  if (state === 'draft') {
    return translate('auto.components.TaskPage.054bf695cc', 'Draft')
  }
  return translate('auto.components.TaskPage.606a85c774', 'Open')
}

export function toGitHubIssueRows(items: readonly GitHubWorkItem[]): IssueRow[] {
  return items
    .filter((item) => item.type === 'issue')
    .map((item) => ({
      id: item.id,
      number: item.number,
      label: `#${item.number}`,
      title: item.title,
      stateLabel: '',
      stateTone: '',
      updatedAt: item.updatedAt,
      url: item.url,
      provider: 'github' as const,
      githubItem: item
    }))
}

export function toGitLabIssueRows(items: readonly GitLabWorkItem[], repoId: string): IssueRow[] {
  return items.map((item) => ({
    id: item.id,
    number: item.number,
    label: `#${item.number}`,
    title: item.title,
    stateLabel: gitlabStateLabel(item.state),
    stateTone: gitlabStateTone(item.state),
    updatedAt: item.updatedAt,
    url: item.url,
    provider: 'gitlab' as const,
    gitlabItem: { ...item, repoId }
  }))
}

// Why: Linear identifies issues by a team-prefixed key (ENG-123), not a number,
// so rows carry the identifier as their label and leave `number` null.
function linearStateTone(state: LinearIssue['state']): string {
  const type = state?.type ?? ''
  if (type === 'completed') {
    return 'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300'
  }
  if (type === 'canceled') {
    return 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
  }
  if (type === 'started') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300'
  }
  if (type === 'backlog' || type === 'unstarted') {
    return 'border-border bg-muted/50 text-muted-foreground'
  }
  return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
}

export function toLinearIssueRows(items: readonly LinearIssue[]): IssueRow[] {
  return items
    .filter((item) => {
      const type = item.state?.type
      return type !== 'completed' && type !== 'canceled'
    })
    .map((item) => ({
      id: item.id,
      number: null,
      label: item.identifier,
      title: item.title,
      stateLabel: item.state?.name ?? '',
      stateTone: linearStateTone(item.state),
      updatedAt: item.updatedAt,
      url: item.url,
      provider: 'linear' as const,
      linearItem: item
    }))
}

/** Provider-agnostic issue body for AI prompts; missing on list payloads, present on detail. */
export function issueRowBody(row: IssueRow): string | undefined {
  if (row.provider === 'jira') {
    return row.jiraItem?.description
  }
  if (row.provider === 'linear') {
    return row.linearItem?.description ?? undefined
  }
  if (row.provider === 'github') {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: GitHubWorkItem only carries body on issue rows and callers gate on that.
    const body = (row.githubItem as { body?: string | null } | undefined)?.body
    return body ?? undefined
  }
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: GitLabWorkItem only carries description on issue rows and callers gate on that.
  const description = (row.gitlabItem as { description?: string | null } | undefined)?.description
  return description ?? undefined
}

export function toJiraIssueRows(items: readonly JiraIssue[]): IssueRow[] {
  return items.map((item) => ({
    id: item.id,
    number: null,
    label: item.key,
    title: item.title,
    stateLabel: item.status?.categoryName ?? item.status?.name ?? '',
    stateTone: linearStateTone({ name: '', type: 'completed', color: '' }),
    updatedAt: item.updatedAt,
    url: item.url,
    provider: 'jira',
    jiraItem: item
  }))
}
