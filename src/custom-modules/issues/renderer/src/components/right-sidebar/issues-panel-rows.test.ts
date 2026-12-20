import type { JiraIssue } from '../../../../../../shared/jira/jira-types'
import { describe, expect, it } from 'vitest'
import type { GitHubWorkItem, GitLabWorkItem, LinearIssue } from '../../../../../../shared/types'
import {
  toJiraIssueRows,
  toGitHubIssueRows,
  toGitLabIssueRows,
  toLinearIssueRows
} from './issues-panel-rows'

describe('issues-panel-rows', () => {
  it('keeps only GitHub issues from mixed work-item lists', () => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: fixtures only carry the fields the mapper reads.
    const items = [
      {
        id: 'issue-1',
        type: 'issue',
        number: 1,
        title: 'Bug',
        state: 'open',
        url: 'https://github.com/a/b/issues/1',
        labels: [],
        updatedAt: '2026-01-01T00:00:00Z',
        author: null,
        repoId: 'repo-1'
      },
      {
        id: 'pr-2',
        type: 'pr',
        number: 2,
        title: 'PR',
        state: 'open',
        url: 'https://github.com/a/b/pull/2',
        labels: [],
        updatedAt: '2026-01-01T00:00:00Z',
        author: null,
        repoId: 'repo-1'
      }
    ] as GitHubWorkItem[]

    expect(toGitHubIssueRows(items)).toEqual([
      expect.objectContaining({ id: 'issue-1', number: 1, provider: 'github' })
    ])
  })

  it('stamps the renderer repo id on GitLab rows', () => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: fixtures only carry the fields the mapper reads.
    const items = [
      {
        id: 'gitlab-issue-1',
        type: 'issue',
        number: 9,
        title: 'Fix CI',
        state: 'opened',
        url: 'https://gitlab.com/a/b/-/issues/9',
        labels: [],
        updatedAt: '2026-01-01T00:00:00Z',
        author: null,
        repoId: 'stale'
      }
    ] as GitLabWorkItem[]

    expect(toGitLabIssueRows(items, 'repo-42')[0]).toMatchObject({
      provider: 'gitlab',
      number: 9,
      gitlabItem: { repoId: 'repo-42' }
    })
  })

  it('filters out completed (Done) and canceled Linear issues', () => {
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: fixtures only carry fields read by toLinearIssueRows.
    const items = [
      {
        id: 'lin-1',
        identifier: 'ENG-1',
        title: 'Active Issue',
        state: { id: 's1', name: 'In Progress', type: 'started' },
        updatedAt: '2026-01-01T00:00:00Z',
        url: 'https://linear.app/issue/ENG-1',
        workspaceId: 'w1'
      },
      {
        id: 'lin-2',
        identifier: 'ENG-2',
        title: 'Done Issue',
        state: { id: 's2', name: 'Done', type: 'completed' },
        updatedAt: '2026-01-01T00:00:00Z',
        url: 'https://linear.app/issue/ENG-2',
        workspaceId: 'w1'
      },
      {
        id: 'lin-3',
        identifier: 'ENG-3',
        title: 'Canceled Issue',
        state: { id: 's3', name: 'Canceled', type: 'canceled' },
        updatedAt: '2026-01-01T00:00:00Z',
        url: 'https://linear.app/issue/ENG-3',
        workspaceId: 'w1'
      }
    ] as unknown as LinearIssue[]

    const rows = toLinearIssueRows(items)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      label: 'ENG-1',
      title: 'Active Issue',
      provider: 'linear'
    })
  })
})

it('preserves Jira keys and status labels without numeric issue references', () => {
  const item: JiraIssue = {
    id: '123',
    key: 'APP-12',
    title: 'Fix parser',
    url: 'https://jira.example/browse/APP-12',
    project: { id: '1', key: 'APP', name: 'App' },
    issueType: { id: '2', name: 'Bug' },
    status: {
      id: '3',
      name: 'In progress',
      categoryKey: 'indeterminate',
      categoryName: 'In Progress'
    },
    labels: [],
    updatedAt: '2026-12-01T00:00:00Z',
    createdAt: '2026-12-01T00:00:00Z'
  }
  expect(toJiraIssueRows([item])[0]).toMatchObject({
    label: 'APP-12',
    provider: 'jira',
    number: null,
    stateLabel: 'In Progress'
  })
})
