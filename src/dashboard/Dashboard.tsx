import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import knotIcon from '../assets/knot-icon.svg'
import { useT } from '../i18n/useT'
import type { StringKey } from '../i18n'
import { useAuth } from '../auth/AuthProvider'
import type { Folder, KanvasApi, Project, ProjectType, Workspace } from '../shared/api'
import type { BoardSnapshot, Id } from '../shared/types'
import { can } from '../settings/permissions'
import { ProjectSettingsDialog } from '../settings/ProjectSettingsDialog'
import { ShareDialog } from '../settings/ShareDialog'
import { apiErrorKey } from '../ui/apiErrorKey'
import { ExpandCard } from '../ui/ExpandCard'
import type { Rect } from '../ui/expandMath'
import { ThemeSwitch } from '../ui/ThemeSwitch'
import { ContextMenu, useContextMenu, type MenuItem } from '../ui/ContextMenu'
import { MoveDialog, NameDialog, NewProjectDialog } from './dialogs'
import {
  IconArchive,
  IconArrowUpRight,
  IconAtlas,
  IconFolder,
  IconGrid,
  IconList,
  IconPlus,
  IconShared,
  IconSignOut,
  IconTrash,
} from './icons'
import {
  buildFolderTree,
  dropZone,
  folderOptions,
  folderPath,
  initials,
  pinnedProjects,
  planFolderDrop,
  recentProjects,
  upcomingDates,
  type DropZone,
  type FolderNode,
} from './model'
import { agoLabel, MapConstellation, MasteryRing, ProjectCard, type CardAction } from './ProjectCard'
import { SearchBox } from './SearchBox'
import { useBoardIndex } from './useBoardIndex'
import { ProjectPreview } from './ProjectPreview'
import { applyTemplate, BLANK, TEMPLATES, templateBatch } from './templates'
import { boardTemplateBatch } from './boardTemplate'
import './dashboard.css'
import { boardPath, navigate } from '../app/router'

type View = { kind: 'folder'; id: Id | null } | { kind: 'archive' } | { kind: 'trash' } | { kind: 'shared' }
type Drag = { type: 'folder' | 'project'; id: Id } | null
type CtxTarget = { kind: 'project'; project: Project } | { kind: 'folder'; folder: Folder } | { kind: 'blank' }
type TypeFilter = 'all' | ProjectType
type LayoutMode = 'grid' | 'list'
type DialogState =
  | { kind: 'newProject'; defaultType?: ProjectType; defaultTemplate?: string }
  | { kind: 'newFolder' }
  | { kind: 'rename'; folder: Folder }
  | { kind: 'moveProject'; project: Project }
  | { kind: 'moveFolder'; folder: Folder }
  | { kind: 'settings'; project: Project }
  | { kind: 'share'; project: Project }
  | null

const newId = (prefix: string) => `${prefix}_${globalThis.crypto.randomUUID()}`

function ResumeStage({
  api,
  project,
  onOpen,
  onPreview,
}: {
  api: KanvasApi
  project: Project
  onOpen: (boardId: Id) => void
  onPreview: () => void
}) {
  const t = useT()
  const [board, setBoard] = useState<{ id: Id; snapshot: BoardSnapshot } | null>(null)

  useEffect(() => {
    let live = true
    api.boards
      .list(project.id)
      .then((bs) => (bs[0] ? api.boards.get(bs[0].id) : null))
      .then((b) => live && b && setBoard({ id: b.id, snapshot: b.snapshot }))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [api, project.id, project.updatedAt])

  const open = async (e?: { metaKey?: boolean; ctrlKey?: boolean }) => {
    const newTab = !!(e && (e.metaKey || e.ctrlKey))
    const id = board?.id ?? (await api.boards.list(project.id))[0]?.id
    if (!id) return
    if (newTab) window.open(boardPath(id), '_blank', 'noopener')
    else onOpen(id)
  }

  const percent = Math.round(project.progress * 100)
  const nodes = board?.snapshot.nodes.length ?? 0
  const boxes = board?.snapshot.clusters.length ?? 0

  return (
    <div className="resume-card">
      <button type="button" id="dashboard-resume-open" className="resume-main" onClick={(e) => void open(e)}>
        <div className="resume-copy">
          <div className="resume-eyebrow">
            <span className="resume-dot" aria-hidden="true" />
            <span>{t('dashboard.resume.eyebrow')}</span>
            <span className={`proj-chip is-${project.type}`}>
              {project.type === 'study' ? t('dashboard.project.study') : t('dashboard.project.work')}
            </span>
          </div>

          <h2 className="resume-title">{project.name}</h2>

          <div className="resume-stats">
            <div className="resume-ring">
              <MasteryRing percent={percent} type={project.type} />
              <span>{t(project.type === 'study' ? 'dashboard.project.covered' : 'dashboard.project.done', { percent })}</span>
            </div>
            {board && (nodes > 0 || boxes > 0) && (
              <span className="resume-mono">
                {[t('preview.boxes', { count: boxes }), t('preview.nodes', { count: nodes })].join(' · ')}
              </span>
            )}
            <span className="resume-time">{t('dashboard.time.edited', { when: agoLabel(t, project.updatedAt) })}</span>
          </div>

          <div className="resume-cta-row">
            <span className="resume-cta">
              <span>{t('dashboard.resume.cta')}</span>
              <IconArrowUpRight />
            </span>
          </div>
        </div>

        <div className="resume-map-wrap">
          <MapConstellation snapshot={board?.snapshot ?? null} url={project.thumbnailUrl} width={340} height={190} />
        </div>
      </button>

      <button type="button" className="resume-preview-btn" onClick={onPreview}>
        {t('preview.menu')}
      </button>
    </div>
  )
}

export function Dashboard({ api, onOpenBoard }: { api: KanvasApi; onOpenBoard: (boardId: Id, nodeId?: Id) => void }) {
  const t = useT()
  const { session, signOut, busy } = useAuth()
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [view, setView] = useState<View>({ kind: 'folder', id: null })
  const [folders, setFolders] = useState<Folder[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [shared, setShared] = useState<Project[]>([])
  const [extra, setExtra] = useState<{ folders: Folder[]; projects: Project[] }>({ folders: [], projects: [] })
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<StringKey | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [hint, setHint] = useState<{ id: Id | 'root'; zone: DropZone } | null>(null)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [layout, setLayout] = useState<LayoutMode>('grid')
  const drag = useRef<Drag>(null)
  const searchable = useMemo(() => [...projects, ...shared], [projects, shared])
  const index = useBoardIndex(api, searchable)
  const [preview, setPreview] = useState<{ projectId: Id; from: Rect | null } | null>(null)
  const ctx = useContextMenu<CtxTarget>()

  const viewKey = view.kind === 'folder' ? 'folder' : view.kind
  const load = useCallback(async () => {
    try {
      const all = await api.workspaces.list()
      const ws = workspace ?? all.find((w) => w.role === 'owner') ?? null
      if (!ws) return
      setWorkspace(ws)
      const include = viewKey === 'archive' ? 'archived' : viewKey === 'trash' ? 'trashed' : undefined
      const [fs, ps, xf, xp, sh] = await Promise.all([
        api.folders.list(ws.id),
        api.projects.list(ws.id),
        include ? api.folders.list(ws.id, include) : [],
        include ? api.projects.list(ws.id, { include }) : [],
        Promise.all(all.filter((w) => w.id !== ws.id).map((w) => api.projects.list(w.id))).then((l) => l.flat()),
      ])
      setShared(sh)
      setFolders(fs)
      setProjects(ps)
      setExtra({ folders: xf, projects: xp })
      setLoaded(true)
    } catch (e) {
      setError(apiErrorKey(e))
      setLoaded(true)
    }
  }, [api, workspace, viewKey])
  useEffect(() => {
    void load()
  }, [load])

  /** Run a change, report failures, and refresh. */
  const act = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(apiErrorKey(e))
    }
    await load()
  }

  const currentId = view.kind === 'folder' ? view.id : null
  const path = folderPath(folders, currentId)
  const tree = buildFolderTree(folders)
  const subfolders = folders.filter((f) => f.parentId === currentId).sort((a, b) => a.order - b.order)
  const here = projects.filter((p) => p.folderId === currentId)
  const countIn = (id: Id) => projects.filter((p) => p.folderId === id).length + folders.filter((f) => f.parentId === id).length

  // ---- drag and drop
  const startDrag = (type: 'folder' | 'project', id: Id) => () => {
    drag.current = { type, id }
  }
  const endDrag = () => {
    drag.current = null
    setHint(null)
  }

  const dropOnFolder = (targetId: Id | null, zone: DropZone) => {
    const d = drag.current
    endDrag()
    if (!d) return
    if (d.type === 'project') {
      void act(() => api.projects.update(d.id, { folderId: targetId }))
    } else if (targetId === null) {
      const top = folders.filter((f) => f.parentId === null && f.id !== d.id)
      void act(() => api.folders.update(d.id, { parentId: null, order: Math.max(-1, ...top.map((f) => f.order)) + 1 }))
    } else {
      const plan = planFolderDrop(folders, d.id, targetId, zone)
      if (plan?.length) {
        void act(async () => {
          for (const u of plan) await api.folders.update(u.id, { parentId: u.parentId, order: u.order })
        })
      }
    }
  }
  const over = (id: Id | 'root', allowZones: boolean) => (e: DragEvent<HTMLElement>) => {
    if (!drag.current) return
    e.preventDefault()
    const r = e.currentTarget.getBoundingClientRect()
    const zone: DropZone = allowZones && drag.current.type === 'folder' ? dropZone(e.clientY - r.top, r.height) : 'inside'
    setHint((h) => (h?.id === id && h.zone === zone ? h : { id, zone }))
  }

  // ---- rows
  const renderNode = (n: FolderNode) => {
    const cnt = countIn(n.folder.id)
    return (
      <li key={n.folder.id}>
        <div
          className={`nav-row${view.kind === 'folder' && view.id === n.folder.id ? ' active' : ''}${hint?.id === n.folder.id ? ` drop-${hint.zone}` : ''}`}
          style={{ paddingLeft: 10 + n.depth * 14 }}
          draggable
          onDragStart={startDrag('folder', n.folder.id)}
          onDragEnd={endDrag}
          onDragOver={over(n.folder.id, true)}
          onDragLeave={() => setHint(null)}
          onDrop={(e) => {
            e.preventDefault()
            dropOnFolder(n.folder.id, hint?.id === n.folder.id ? hint.zone : 'inside')
          }}
          onContextMenu={ctx.onContextMenu({ kind: 'folder', folder: n.folder })}
          onKeyDown={ctx.onKeyDown({ kind: 'folder', folder: n.folder })}
        >
          <button type="button" onClick={() => setView({ kind: 'folder', id: n.folder.id })}>
            <span className="nav-label">
              <IconFolder />
              <span>{n.folder.name}</span>
            </span>
            {cnt > 0 && <span className="nav-badge">{cnt}</span>}
          </button>
        </div>
        {n.children.length > 0 && <ul>{n.children.map(renderNode)}</ul>}
      </li>
    )
  }

  /** Grow the preview out of the project's card, like Quick Look. */
  const openPreview = (p: Project) => {
    const r = document.querySelector(`[data-project-id="${CSS.escape(p.id)}"]`)?.getBoundingClientRect()
    setPreview({ projectId: p.id, from: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null })
  }

  const duplicateAsTemplate = async (p: Project) => {
    if (!workspace || !session) return
    await act(async () => {
      const [src] = await api.boards.list(p.id)
      if (!src) return
      const snapshot = (await api.boards.get(src.id)).snapshot
      const copy = await api.projects.create({
        workspaceId: workspace.id,
        folderId: currentId,
        name: t('dashboard.project.templateCopyName', { name: p.name }),
        type: p.type,
      })
      const [dest] = await api.boards.list(copy.id)
      if (!dest) return
      await applyTemplate(api, boardTemplateBatch(snapshot, dest.id, session.user.id, newId))
      onOpenBoard(dest.id)
    })
  }

  const projectActions = (p: Project): CardAction[] => {
    const out: CardAction[] = []
    if (view.kind === 'folder' || view.kind === 'shared') {
      out.push({ label: t('preview.menu'), run: () => openPreview(p) })
      if (can(p.role, 'edit')) {
        out.push({
          label: p.pinned ? t('dashboard.project.unpin') : t('dashboard.project.pin'),
          run: () => void act(() => api.projects.update(p.id, { pinned: !p.pinned })),
        })
      }
      if (can(p.role, 'edit') && view.kind === 'folder') {
        out.push({ label: t('dashboard.project.move'), run: () => setDialog({ kind: 'moveProject', project: p }) })
      }
      if (workspace) out.push({ label: t('dashboard.project.saveAsTemplate'), run: () => void duplicateAsTemplate(p) })
      out.push({ label: t('dashboard.project.settings'), run: () => setDialog({ kind: 'settings', project: p }) })
      out.push({ label: t('dashboard.project.share'), run: () => setDialog({ kind: 'share', project: p }) })
      if (can(p.role, 'manage')) {
        out.push({ label: t('dashboard.project.archive'), run: () => void act(() => api.projects.archive(p.id)) })
        out.push({ label: t('dashboard.project.trash'), danger: true, run: () => void act(() => api.projects.trash(p.id)) })
      }
    } else if (can(p.role, 'manage')) {
      out.push({ label: t('common.restore'), run: () => void act(() => api.projects.restore(p.id)) })
    }
    return out
  }

  const onRoot = view.kind === 'folder' && view.id === null
  const matchesFilter = (p: Project) => typeFilter === 'all' || p.type === typeFilter

  const mostRecentOverall = useMemo(() => recentProjects(projects, 1)[0] ?? null, [projects])
  const pinned = useMemo(() => pinnedProjects(projects).filter(matchesFilter), [projects, typeFilter])
  const upcoming = useMemo(() => upcomingDates(projects, Date.now()), [projects])

  const openProject = async (p: Project) => {
    const [b] = await api.boards.list(p.id)
    if (b) onOpenBoard(b.id)
  }
  const when = (days: number) =>
    days < 0
      ? t('dashboard.today.when.overdue', { count: -days })
      : days === 0
        ? t('dashboard.today.when.today')
        : days === 1
          ? t('dashboard.today.when.tomorrow')
          : t('dashboard.today.when.inDays', { count: days })

  const activeView = view.kind === 'folder' || view.kind === 'shared'
  const card = (p: Project, key = p.id) => (
    <ProjectCard
      key={key}
      api={api}
      project={p}
      layout={layout}
      draggable={view.kind === 'folder' && can(p.role, 'edit')}
      actions={projectActions(p)}
      onOpen={onOpenBoard}
      onPreview={activeView ? () => openPreview(p) : undefined}
      onDragStart={startDrag('project', p.id)}
      onDragEnd={endDrag}
      onContextMenu={ctx.onContextMenu({ kind: 'project', project: p })}
      onKeyDown={ctx.onKeyDown({ kind: 'project', project: p })}
    />
  )

  const folderMenu = (f: Folder): MenuItem[] => {
    if (view.kind !== 'folder') {
      return [{ id: 'restore', label: t('common.restore'), onSelect: () => void act(() => api.folders.restore(f.id)) }]
    }
    const leave = () => {
      if (currentId === f.id) setView({ kind: 'folder', id: f.parentId })
    }
    return [
      { id: 'open', label: t('dashboard.menu.open'), onSelect: () => setView({ kind: 'folder', id: f.id }) },
      { id: 'rename', label: t('dashboard.folder.rename'), onSelect: () => setDialog({ kind: 'rename', folder: f }) },
      { id: 'move', label: t('dashboard.folder.move'), onSelect: () => setDialog({ kind: 'moveFolder', folder: f }) },
      {
        id: 'archive',
        label: t('dashboard.folder.archive'),
        separatorBefore: true,
        onSelect: () =>
          void act(async () => {
            await api.folders.archive(f.id)
            leave()
          }),
      },
      {
        id: 'trash',
        label: t('dashboard.folder.trash'),
        danger: true,
        onSelect: () =>
          void act(async () => {
            await api.folders.trash(f.id)
            leave()
          }),
      },
    ]
  }

  const menuItems = (target: CtxTarget): MenuItem[] => {
    if (target.kind === 'folder') return folderMenu(target.folder)
    if (target.kind === 'blank') {
      return [
        { id: 'new-project', label: t('dashboard.newProject'), onSelect: () => setDialog({ kind: 'newProject' }) },
        { id: 'new-folder', label: t('dashboard.newFolder'), onSelect: () => setDialog({ kind: 'newFolder' }) },
      ]
    }
    const p = target.project
    const acts = projectActions(p).map((a, i): MenuItem => ({
      id: `a${i}`,
      label: a.label,
      danger: a.danger,
      onSelect: a.run,
      separatorBefore: !!a.danger || a.label === t('dashboard.project.archive'),
    }))
    return [...(activeView ? [{ id: 'open', label: t('dashboard.menu.open'), onSelect: () => void openProject(p) }] : []), ...acts]
  }

  const rawProjects = view.kind === 'folder' ? here : view.kind === 'shared' ? shared : extra.projects
  const shownProjects = useMemo(
    () => [...rawProjects].filter(matchesFilter).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [rawProjects, typeFilter],
  )
  const shownFolders = view.kind === 'folder' ? subfolders : view.kind === 'shared' ? [] : extra.folders
  const empty = loaded && !rawProjects.length && !shownFolders.length
  const filteredEmpty = loaded && !empty && !shownProjects.length && !shownFolders.length

  const previewCandidates = useMemo(() => {
    const map = new Map<Id, Project>()
    for (const p of [...projects, ...shared, ...extra.projects]) map.set(p.id, p)
    return [...map.values()]
  }, [projects, shared, extra.projects])

  const userName = session?.user.name || session?.user.email?.split('@')[0] || ''
  const userEmail = session?.user.email ?? ''

  return (
    <div className="dash">
      <aside className="dash-side">
        <div className="brand-row">
          <div className="brand">
            <img className="brand-logo" src={knotIcon} alt="" />
            <span className="brand-name">KNOT</span>
          </div>
          <ThemeSwitch />
        </div>

        {view.kind === 'folder' && (
          <button
            type="button"
            id="dashboard-sidebar-new-project"
            className="side-create-btn"
            onClick={() => setDialog({ kind: 'newProject' })}
          >
            <IconPlus />
            <span>{t('dashboard.newProject')}</span>
          </button>
        )}

        <nav className="dash-nav" aria-label={t('dashboard.nav.label')}>
          <div className="nav-group-label">{t('dashboard.nav.library')}</div>
          <div
            className={`nav-row${view.kind === 'folder' && view.id === null ? ' active' : ''}${hint?.id === 'root' ? ' drop-inside' : ''}`}
            onDragOver={over('root', false)}
            onDragLeave={() => setHint(null)}
            onDrop={(e) => {
              e.preventDefault()
              dropOnFolder(null, 'inside')
            }}
          >
            <button type="button" id="nav-all-projects" onClick={() => setView({ kind: 'folder', id: null })}>
              <span className="nav-label">
                <IconAtlas />
                <span>{t('dashboard.nav.all')}</span>
              </span>
              <span className="nav-badge">{projects.length}</span>
            </button>
          </div>

          {shared.length > 0 && (
            <div className={`nav-row${view.kind === 'shared' ? ' active' : ''}`}>
              <button type="button" id="nav-shared" onClick={() => setView({ kind: 'shared' })}>
                <span className="nav-label">
                  <IconShared />
                  <span>{t('dashboard.nav.shared')}</span>
                </span>
                <span className="nav-badge">{shared.length}</span>
              </button>
            </div>
          )}

          <div className="nav-group-head">
            <span className="nav-group-label">{t('dashboard.nav.collections')}</span>
            {view.kind === 'folder' && (
              <button
                type="button"
                id="sidebar-new-folder"
                className="nav-inline-add"
                title={t('dashboard.newFolder')}
                aria-label={t('dashboard.newFolder')}
                onClick={() => setDialog({ kind: 'newFolder' })}
              >
                <IconPlus />
              </button>
            )}
          </div>

          {tree.length > 0 ? (
            <ul className="folder-tree">{tree.map(renderNode)}</ul>
          ) : (
            <p className="nav-hint">{t('dashboard.folder.dropHint')}</p>
          )}

          <div className="nav-sep" />

          <div className={`nav-row${view.kind === 'archive' ? ' active' : ''}`}>
            <button type="button" id="nav-archive" onClick={() => setView({ kind: 'archive' })}>
              <span className="nav-label">
                <IconArchive />
                <span>{t('dashboard.nav.archive')}</span>
              </span>
            </button>
          </div>
          <div className={`nav-row${view.kind === 'trash' ? ' active' : ''}`}>
            <button type="button" id="nav-trash" onClick={() => setView({ kind: 'trash' })}>
              <span className="nav-label">
                <IconTrash />
                <span>{t('dashboard.nav.trash')}</span>
              </span>
            </button>
          </div>
        </nav>

        <div className="side-foot">
          <button type="button" id="dashboard-open-profile" className="profile-dock" title={t('profile.open')} onClick={() => navigate('/profile')}>
            <span className="profile-avatar">
              {session?.user.avatarUrl ? <img src={session.user.avatarUrl} alt="" /> : initials(userName || userEmail)}
            </span>
            <span className="profile-meta">
              <strong className="profile-name">{userName || userEmail}</strong>
              {userName && <span className="profile-email">{userEmail}</span>}
            </span>
          </button>
          <button
            type="button"
            id="dashboard-sign-out"
            className="signout-icon-btn"
            disabled={busy}
            title={t('auth.signOut')}
            aria-label={t('auth.signOut')}
            onClick={() => void signOut()}
          >
            <IconSignOut />
          </button>
        </div>
      </aside>

      <main className="dash-main" onContextMenu={view.kind === 'folder' ? ctx.onContextMenu({ kind: 'blank' }) : undefined}>
        <div className="dash-container">
          <header className="dash-head">
            <div className="dash-title-group">
              {view.kind === 'folder' && path.length > 0 && (
                <nav className="crumbs" aria-label={t('dashboard.breadcrumb.label')}>
                  <button type="button" onClick={() => setView({ kind: 'folder', id: null })}>
                    {t('dashboard.nav.all')}
                  </button>
                  {path.slice(0, -1).map((f) => (
                    <span key={f.id}>
                      {' / '}
                      <button type="button" onClick={() => setView({ kind: 'folder', id: f.id })}>
                        {f.name}
                      </button>
                    </span>
                  ))}
                </nav>
              )}
              <div className="dash-title-row">
                <h1>
                  {view.kind === 'archive'
                    ? t('dashboard.nav.archive')
                    : view.kind === 'trash'
                      ? t('dashboard.nav.trash')
                      : view.kind === 'shared'
                        ? t('dashboard.nav.shared')
                        : path.length
                          ? path[path.length - 1].name
                          : t('dashboard.title')}
                </h1>
                {loaded && <span className="count-pill">{t('dashboard.projectCount', { count: shownProjects.length })}</span>}
              </div>
            </div>

            <div className="dash-toolbar">
              {/* Type filter and grid/list switch sit left of the search box. */}
              {loaded && !empty && (
                <div className="dash-filters">
                  <div className="seg-tabs" role="tablist" aria-label={t('dashboard.dialog.type')}>
                {(['all', 'study', 'project'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={typeFilter === k}
                    className={typeFilter === k ? 'on' : ''}
                    onClick={() => setTypeFilter(k)}
                  >
                    {t(k === 'all' ? 'dashboard.filter.all' : k === 'study' ? 'dashboard.filter.study' : 'dashboard.filter.work')}
                  </button>
                ))}
              </div>

              <div className="layout-switch" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={layout === 'grid' ? 'on' : ''}
                  title={t('dashboard.layout.grid')}
                  aria-label={t('dashboard.layout.grid')}
                  aria-pressed={layout === 'grid'}
                  onClick={() => setLayout('grid')}
                >
                  <IconGrid />
                </button>
                <button
                  type="button"
                  className={layout === 'list' ? 'on' : ''}
                  title={t('dashboard.layout.list')}
                  aria-label={t('dashboard.layout.list')}
                  aria-pressed={layout === 'list'}
                  onClick={() => setLayout('list')}
                >
                  <IconList />
                </button>
              </div>
                </div>
              )}
              <SearchBox docs={index.docs} loading={index.loading} onFirstUse={() => void index.ensure()} onPick={onOpenBoard} />

              {view.kind === 'folder' && (
                <div className="head-actions">
                  {currentId && (
                    <>
                      <button type="button" className="ui-btn" onClick={() => setDialog({ kind: 'rename', folder: path[path.length - 1] })}>
                        {t('dashboard.folder.rename')}
                      </button>
                      <button type="button" className="ui-btn" onClick={() => setDialog({ kind: 'moveFolder', folder: path[path.length - 1] })}>
                        {t('dashboard.folder.move')}
                      </button>
                      <button
                        type="button"
                        className="ui-btn"
                        onClick={() =>
                          void act(async () => {
                            await api.folders.archive(currentId)
                            setView({ kind: 'folder', id: path[path.length - 1].parentId })
                          })
                        }
                      >
                        {t('dashboard.folder.archive')}
                      </button>
                      <button
                        type="button"
                        className="ui-btn"
                        onClick={() =>
                          void act(async () => {
                            await api.folders.trash(currentId)
                            setView({ kind: 'folder', id: path[path.length - 1].parentId })
                          })
                        }
                      >
                        {t('dashboard.folder.trash')}
                      </button>
                    </>
                  )}
                  <button type="button" id="header-new-folder" className="ui-btn" onClick={() => setDialog({ kind: 'newFolder' })}>
                    {t('dashboard.newFolder')}
                  </button>
                  <button type="button" id="header-new-project" className="ui-btn primary" onClick={() => setDialog({ kind: 'newProject' })}>
                    <IconPlus />
                    <span>{t('dashboard.newProject')}</span>
                  </button>
                </div>
              )}
            </div>
          </header>

          {error && (
            <div className="banner" role="alert">
              <span>{t(error)}</span>
              <button type="button" className="ui-icon-btn" aria-label={t('common.dismiss')} onClick={() => setError(null)}>
                ×
              </button>
            </div>
          )}

          {!loaded && <p className="loading" role="status">{t('common.loading')}</p>}

          {/* Editorial stage on root: Continue Mapping + Upcoming Horizon */}
          {onRoot && loaded && (mostRecentOverall || upcoming.length > 0) && (
            <section className="stage-band" aria-label={t('dashboard.resume.eyebrow')}>
              {mostRecentOverall && (
                <ResumeStage
                  api={api}
                  project={mostRecentOverall}
                  onOpen={onOpenBoard}
                  onPreview={() => openPreview(mostRecentOverall)}
                />
              )}

              <div className="horizon-panel" aria-labelledby="sec-today">
                <div className="horizon-head">
                  <h2 id="sec-today">{t('dashboard.section.today')}</h2>
                </div>
                {upcoming.length ? (
                  <ul className="today">
                    {upcoming.slice(0, 5).map((u) => (
                      <li key={`${u.project.id}-${u.kind}`}>
                        <button type="button" onClick={() => void openProject(u.project)}>
                          <span className="today-name">
                            <i className={`today-dot is-${u.kind}`} aria-hidden="true" />
                            <span>{t(u.kind === 'exam' ? 'dashboard.today.exam' : 'dashboard.today.deadline', { name: u.project.name })}</span>
                          </span>
                          <span className={u.days < 0 ? 'when late' : u.days <= 2 ? 'when soon' : 'when'}>{when(u.days)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="horizon-calm">
                    <p className="today-empty">{t('dashboard.today.empty')}</p>
                    <div className="quick-starters">
                      <span className="quick-starters-label">{t('dashboard.starter.heading')}</span>
                      <div className="quick-starter-chips">
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'newProject', defaultType: 'study', defaultTemplate: 'studyGuide' })}
                        >
                          + {t('template.studyGuide')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'newProject', defaultType: 'project', defaultTemplate: 'sprint' })}
                        >
                          + {t('template.sprint')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Empty state with 1-click template cards */}
          {empty && (
            <div className="empty-state">
              <p className="empty-copy">
                {t(
                  view.kind === 'archive'
                    ? 'dashboard.empty.archive'
                    : view.kind === 'trash'
                      ? 'dashboard.empty.trash'
                      : view.kind === 'shared'
                        ? 'dashboard.empty.shared'
                        : 'dashboard.empty',
                )}
              </p>
              {view.kind === 'folder' && (
                <div className="starter-strip">
                  <button
                    type="button"
                    className="starter-tile"
                    onClick={() => setDialog({ kind: 'newProject', defaultType: 'study', defaultTemplate: BLANK })}
                  >
                    <strong>{t('template.blank')}</strong>
                    <span>{t('dashboard.starter.blank.desc')}</span>
                  </button>
                  <button
                    type="button"
                    className="starter-tile"
                    onClick={() => setDialog({ kind: 'newProject', defaultType: 'study', defaultTemplate: 'studyGuide' })}
                  >
                    <strong>{t('template.studyGuide')}</strong>
                    <span>{t('dashboard.starter.study.desc')}</span>
                  </button>
                  <button
                    type="button"
                    className="starter-tile"
                    onClick={() => setDialog({ kind: 'newProject', defaultType: 'project', defaultTemplate: 'sprint' })}
                  >
                    <strong>{t('template.sprint')}</strong>
                    <span>{t('dashboard.starter.sprint.desc')}</span>
                  </button>
                </div>
              )}
            </div>
          )}


          {onRoot && loaded && pinned.length > 0 && (
            <section className="section" aria-labelledby="sec-pinned">
              <h2 id="sec-pinned">{t('dashboard.section.pinned')}</h2>
              <div className={layout === 'list' ? 'list-stack' : 'grid'}>{pinned.map((p) => card(p, `pin-${p.id}`))}</div>
            </section>
          )}

          {loaded && !empty && (
            <section className="section" aria-labelledby="sec-all">
              {onRoot && pinned.length > 0 && <h2 id="sec-all">{t('dashboard.section.all')}</h2>}

              {shownFolders.length > 0 && (
                <div className="folder-grid">
                  {shownFolders.map((f) => (
                    <div
                      key={f.id}
                      className={`folder-tile${hint?.id === f.id ? ' drop-inside' : ''}`}
                      onDragOver={view.kind === 'folder' ? over(f.id, false) : undefined}
                      onDragLeave={() => setHint(null)}
                      onDrop={(e) => {
                        e.preventDefault()
                        dropOnFolder(f.id, 'inside')
                      }}
                      onContextMenu={ctx.onContextMenu({ kind: 'folder', folder: f })}
                      onKeyDown={ctx.onKeyDown({ kind: 'folder', folder: f })}
                    >
                      <button type="button" onClick={() => view.kind === 'folder' && setView({ kind: 'folder', id: f.id })}>
                        <span className="folder-tile-icon">
                          <IconFolder />
                        </span>
                        <span className="folder-tile-copy">
                          <strong>{f.name}</strong>
                          <small>{t('dashboard.folder.itemCount', { count: countIn(f.id) })}</small>
                        </span>
                      </button>
                      {view.kind !== 'folder' && (
                        <button type="button" className="ui-btn" onClick={() => void act(() => api.folders.restore(f.id))}>
                          {t('common.restore')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {filteredEmpty && <p className="empty-filter">{t('dashboard.filter.empty')}</p>}

              {shownProjects.length > 0 && (
                <div className={layout === 'list' ? 'list-stack' : 'grid'}>{shownProjects.map((p) => card(p))}</div>
              )}
            </section>
          )}
        </div>
      </main>

      {preview &&
        (() => {
          const list = shownProjects.length ? shownProjects : previewCandidates
          const i = list.findIndex((p) => p.id === preview.projectId)
          const current = list[i] ?? previewCandidates.find((p) => p.id === preview.projectId)
          if (!current) return null
          return (
            <ExpandCard
              key={current.id}
              from={preview.from}
              label={current.name}
              onClose={() => setPreview(null)}
              returnFocus={() => document.querySelector<HTMLElement>(`[data-project-id="${CSS.escape(current.id)}"] .card-main`)}
              onPrev={i > 0 ? () => openPreview(list[i - 1]) : undefined}
              onNext={i >= 0 && i < list.length - 1 ? () => openPreview(list[i + 1]) : undefined}
            >
              <ProjectPreview
                api={api}
                project={current}
                onOpen={(boardId) => {
                  setPreview(null)
                  onOpenBoard(boardId)
                }}
              />
            </ExpandCard>
          )
        })()}
      {ctx.menu && <ContextMenu x={ctx.menu.x} y={ctx.menu.y} label={t('dashboard.menu.label')} items={menuItems(ctx.menu.target)} onClose={ctx.close} />}

      {dialog?.kind === 'newProject' && workspace && (
        <NewProjectDialog
          initialType={dialog.defaultType}
          initialTemplate={dialog.defaultTemplate}
          onClose={() => setDialog(null)}
          onSubmit={(input, templateId) => {
            setDialog(null)
            void act(async () => {
              const p = await api.projects.create({ workspaceId: workspace.id, folderId: currentId, ...input })
              const [b] = await api.boards.list(p.id)
              if (!b) return
              const tpl = templateId === BLANK ? null : TEMPLATES.find((x) => x.id === templateId)
              if (tpl && session) await applyTemplate(api, templateBatch(tpl, b.id, session.user.id, newId, t))
              onOpenBoard(b.id)
            })
          }}
        />
      )}
      {dialog?.kind === 'newFolder' && workspace && (
        <NameDialog
          title={t('dashboard.dialog.newFolder')}
          submitLabel={t('common.create')}
          onClose={() => setDialog(null)}
          onSubmit={(name) => {
            setDialog(null)
            void act(() => api.folders.create({ workspaceId: workspace.id, parentId: currentId, name }))
          }}
        />
      )}
      {dialog?.kind === 'moveProject' && (
        <MoveDialog
          title={t('dashboard.dialog.move', { name: dialog.project.name })}
          options={folderOptions(folders, t('dashboard.dialog.moveTop'))}
          current={dialog.project.folderId}
          onClose={() => setDialog(null)}
          onPick={(target) => {
            const id = dialog.project.id
            setDialog(null)
            void act(() => api.projects.update(id, { folderId: target }))
          }}
        />
      )}
      {dialog?.kind === 'moveFolder' && (
        <MoveDialog
          title={t('dashboard.dialog.move', { name: dialog.folder.name })}
          options={folderOptions(folders, t('dashboard.dialog.moveTop'), dialog.folder.id)}
          current={dialog.folder.parentId}
          onClose={() => setDialog(null)}
          onPick={(target) => {
            const f = dialog.folder
            setDialog(null)
            const siblings = folders.filter((k) => k.parentId === target && k.id !== f.id)
            void act(async () => {
              await api.folders.update(f.id, { parentId: target, order: Math.max(-1, ...siblings.map((k) => k.order)) + 1 })
              if (currentId === f.id) setView({ kind: 'folder', id: target })
            })
          }}
        />
      )}
      {dialog?.kind === 'settings' && (
        <ProjectSettingsDialog api={api} project={dialog.project} onClose={() => setDialog(null)} onSaved={() => void load()} />
      )}
      {dialog?.kind === 'share' && (
        <ShareDialog api={api} project={dialog.project} onClose={() => setDialog(null)} onChanged={() => void load()} />
      )}
      {dialog?.kind === 'rename' && (
        <NameDialog
          title={t('dashboard.dialog.renameFolder')}
          initial={dialog.folder.name}
          submitLabel={t('common.rename')}
          onClose={() => setDialog(null)}
          onSubmit={(name) => {
            const id = dialog.folder.id
            setDialog(null)
            void act(() => api.folders.update(id, { name }))
          }}
        />
      )}
    </div>
  )
}
