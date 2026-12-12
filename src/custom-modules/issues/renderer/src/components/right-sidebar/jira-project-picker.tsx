/**
 * Jira project chooser for the Issues panel. Mirrors the Linear picker: shows
 * a connect hint when Jira is offline, a site selector when several sites are
 * configured, and a searchable project dropdown that saves the repo binding
 * on selection.
 */
import React, { useCallback, useEffect, useState } from 'react'
import { Check, ChevronsUpDown, FolderKanban, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAppStore } from '@/store'
import { useActiveWorktree } from '@/store/workspaces/selection/use-selected-worktree'
import { useRepoById } from '@/store/repos/use-repository-catalog'
import { translate } from '@/i18n/i18n'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { JiraConnectionStatus, JiraProject } from '../../../../../../shared/jira/jira-types'

type Props = { onAttached: () => void }

export function JiraProjectPicker({ onAttached }: Props): React.JSX.Element {
  const updateRepo = useAppStore((s) => s.updateRepo)
  const activeWorktree = useActiveWorktree()
  const activeRepo = useRepoById(activeWorktree?.repoId ?? null)

  const [status, setStatus] = useState<JiraConnectionStatus | null>(null)
  const [siteId, setSiteId] = useState<string | undefined>(undefined)
  const [projects, setProjects] = useState<JiraProject[]>([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [savingProjectId, setSavingProjectId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void window.api.jira
      .status()
      .then((next) => {
        if (cancelled) {
          return
        }
        setStatus(next)
        // Why: preselect the active site so a single-site connection needs no
        // selection step, matching the Linear team preselect.
        setSiteId(next.activeSiteId ?? next.sites?.[0]?.id)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const sites = status?.sites ?? []

  useEffect(() => {
    if (!status?.connected || !projectOpen) {
      return
    }
    let cancelled = false
    setProjectsLoading(true)
    void window.api.jira
      .listProjects(siteId ? { siteId } : undefined)
      .then((list) => {
        if (!cancelled) {
          setProjects(list)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProjects([])
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProjectsLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [status?.connected, projectOpen, siteId])

  const attach = useCallback(
    async (project: JiraProject) => {
      if (!activeRepo) {
        return
      }
      const resolvedSiteId = project.siteId ?? siteId
      if (!resolvedSiteId) {
        toast.error(
          translate('auto.components.right.sidebar.issuesPanel.jiraNoSite', 'No Jira site selected')
        )
        return
      }
      setSavingProjectId(project.id)
      try {
        await updateRepo(
          activeRepo.id,
          {
            defaultJiraProject: {
              id: project.id,
              key: project.key,
              name: project.name,
              siteId: resolvedSiteId
            }
          },
          { hostId: getRepoExecutionHostId(activeRepo) }
        )
        toast.success(
          translate(
            'auto.components.right.sidebar.issuesPanel.jiraProjectAttached',
            'Jira project connected'
          )
        )
        onAttached()
      } finally {
        setSavingProjectId(null)
      }
    },
    [activeRepo, onAttached, siteId, updateRepo]
  )

  if (!status?.connected) {
    return (
      <div className="flex flex-col gap-2 p-4 text-sm">
        <p className="text-muted-foreground">
          {translate(
            'auto.components.right.sidebar.issuesPanel.jiraNotConnected',
            'Connect Jira in Settings → Integrations to browse Jira issues here.'
          )}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 p-4 text-sm">
      {sites.length > 1 ? (
        <div className="flex items-center gap-2">
          <FolderKanban className="size-3.5 text-muted-foreground" />
          <Select value={siteId} onValueChange={setSiteId}>
            <SelectTrigger className="h-8 flex-1">
              <SelectValue
                placeholder={translate(
                  'auto.components.right.sidebar.issuesPanel.jiraSite',
                  'Site'
                )}
              />
            </SelectTrigger>
            <SelectContent>
              {sites.map((site) => (
                <SelectItem key={site.id} value={site.id}>
                  {site.displayName}
                  <span className="ml-2 text-xs text-muted-foreground">{site.siteUrl}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <Popover open={projectOpen} onOpenChange={setProjectOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="justify-between font-normal">
            <span className="flex items-center gap-2 truncate">
              <FolderKanban className="size-3.5 text-muted-foreground" />
              {translate(
                'auto.components.right.sidebar.issuesPanel.jiraPickProject',
                'Pick a project'
              )}
            </span>
            <ChevronsUpDown className="size-3.5 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command>
            <CommandInput
              placeholder={translate(
                'auto.components.right.sidebar.issuesPanel.jiraSearchProjects',
                'Search projects…'
              )}
            />
            <CommandList>
              {projectsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
                </div>
              ) : null}
              {!projectsLoading && projects.length === 0 ? (
                <CommandEmpty>
                  {translate(
                    'auto.components.right.sidebar.issuesPanel.jiraNoProjects',
                    'No projects found'
                  )}
                </CommandEmpty>
              ) : null}
              <CommandGroup>
                {projects.map((project) => (
                  <CommandItem
                    key={project.key}
                    value={project.key}
                    onSelect={() => {
                      setProjectOpen(false)
                      void attach(project)
                    }}
                  >
                    {savingProjectId === project.id ? (
                      <LoaderCircle className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5 opacity-0" />
                    )}
                    <span className="truncate">
                      {project.name} ({project.key})
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
