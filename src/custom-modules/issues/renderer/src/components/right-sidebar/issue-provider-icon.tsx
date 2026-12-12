/** Provider brand icon for an issue row: which tracker sourced this issue. */
import { Gitlab } from 'lucide-react'
import { GitHubIcon } from '@/components/icons/GitHubIcon'
import { JiraIcon } from '@/components/icons/JiraIcon'
import { LinearIcon } from '@/components/icons/LinearIcon'
import type { RepoIssueProvider } from './repo-issue-provider'

export function IssueProviderIcon({
  provider,
  className
}: {
  provider: RepoIssueProvider | 'jira'
  className?: string
}): React.JSX.Element | null {
  if (provider === 'jira') {
    return <JiraIcon className={className} />
  }
  if (provider === 'github') {
    return <GitHubIcon className={className} />
  }
  if (provider === 'gitlab') {
    return <Gitlab className={className} />
  }
  if (provider === 'linear') {
    return <LinearIcon className={className} />
  }
  return null
}
