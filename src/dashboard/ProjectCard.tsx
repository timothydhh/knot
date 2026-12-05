import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n/useT'
import type { KanvasApi, Project } from '../shared/api'
import type { BoardSnapshot, Id } from '../shared/types'
import { boardPath } from '../app/router'
import { IconEye, IconMore, IconPin } from './icons'
import { initials, needsSnapshot, relativeTime, thumbnail } from './model'

const THEME_FILL: Record<string, string> = {
  emerald: '#30d158',
  amber: '#fbbf24',
  indigo: '#38bdf8',
  teal: '#2dd4bf',
}

export interface CardAction {
  label: string
  run: () => void
  /** Shown in red (destructive). */
  danger?: boolean
}

export function MapConstellation({
  snapshot,
  url,
  onImageError,
  width = 240,
  height = 136,
}: {
  snapshot: BoardSnapshot | null
  url?: string
  onImageError?: () => void
  width?: number
  height?: number
}) {
  const t = useT()
  const th = snapshot ? thumbnail(snapshot, width, height, 12) : null
  if (url) {
    return (
      <div className="card-thumb">
        <img src={url} alt="" loading="lazy" onError={onImageError} />
      </div>
    )
  }
  return (
    <div className="card-thumb">
      {th && (th.boxes.length || th.dots.length) ? (
        <svg viewBox={`0 0 ${th.width} ${th.height}`} aria-hidden="true">
          {th.boxes.map((b, i) => {
            const c = THEME_FILL[b.theme] ?? '#64748b'
            return (
              <rect
                key={`b-${i}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={5}
                fill={c}
                fillOpacity={0.09}
                stroke={c}
                strokeWidth={0.9}
                strokeOpacity={0.38}
              />
            )
          })}
          {th.edges.map((e, i) => (
            <line
              key={`e-${i}`}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke="currentColor"
              strokeOpacity={0.26}
              strokeWidth={1}
            />
          ))}
          {th.dots.map((d, i) => (
            <g key={`d-${i}`}>
              <circle cx={d.x} cy={d.y} r={4.2} fill="currentColor" fillOpacity={0.12} />
              <circle cx={d.x} cy={d.y} r={2.2} fill="currentColor" fillOpacity={0.85} />
            </g>
          ))}
        </svg>
      ) : (
        snapshot && <span className="card-thumb-empty">{t('dashboard.project.empty')}</span>
      )}
    </div>
  )
}

export function MasteryRing({ percent, type }: { percent: number; type: Project['type'] }) {
  const r = 9.5
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(100, percent))
  const offset = c - (clamped / 100) * c
  return (
    <span className={`mastery-ring is-${type}`} aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r={r} className="ring-track" strokeWidth="2.1" fill="none" />
        <circle
          cx="12"
          cy="12"
          r={r}
          className="ring-fill"
          strokeWidth="2.1"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 12 12)"
        />
      </svg>
    </span>
  )
}

export function agoLabel(t: ReturnType<typeof useT>, iso: string) {
  const r = relativeTime(iso, Date.now())
  if (r.unit === 'now') return t('dashboard.time.now')
  if (r.unit === 'date') return new Date(iso).toLocaleDateString()
  return t(`dashboard.time.${r.unit}` as 'dashboard.time.day', { count: r.count })
}

export function ProjectCard({
  api,
  project,
  actions,
  layout = 'grid',
  draggable,
  onOpen,
  onPreview,
  onDragStart,
  onDragEnd,
  onContextMenu,
  onKeyDown,
}: {
  api: KanvasApi
  project: Project
  actions: CardAction[]
  layout?: 'grid' | 'list'
  draggable?: boolean
  onOpen: (boardId: Id) => void
  onPreview?: () => void
  onDragStart?: () => void
  onDragEnd?: () => void
  /** Right-click on the card (see `useContextMenu`). */
  onContextMenu?: (e: React.MouseEvent) => void
  onKeyDown?: (e: React.KeyboardEvent) => void
}) {
  const t = useT()
  const [board, setBoard] = useState<{ id: Id; snapshot: BoardSnapshot } | null>(null)
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  /** The server thumbnail that failed to load, if any: then we draw our own from the board. */
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const wantSnapshot = needsSnapshot(project.thumbnailUrl, failedUrl)
  const serverThumb = wantSnapshot ? undefined : project.thumbnailUrl

  useEffect(() => {
    if (!wantSnapshot) return // the server drew it: no board fetch per card
    let live = true
    api.boards
      .list(project.id)
      .then((bs) => (bs[0] ? api.boards.get(bs[0].id) : null))
      .then((b) => live && b && setBoard({ id: b.id, snapshot: b.snapshot }))
      .catch(() => {}) // the thumbnail is decoration; the card still works without it
    return () => {
      live = false
    }
  }, [api, project.id, project.updatedAt, wantSnapshot])

  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onEsc)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onEsc)
    }
  }, [menu])

  const open = async (e?: { metaKey?: boolean; ctrlKey?: boolean }) => {
    // U10: ⌘/Ctrl-click opens the project's board in a new browser tab.
    const newTab = !!(e && (e.metaKey || e.ctrlKey))
    const id = board?.id ?? (await api.boards.list(project.id))[0]?.id
    if (!id) return
    if (newTab) window.open(boardPath(id), '_blank', 'noopener')
    else onOpen(id)
  }

  const percent = Math.round(project.progress * 100)
  const members = project.members.map((m) => m.name)
  const nodeCount = board?.snapshot.nodes.length

  return (
    <article
      className={`card is-${layout}`}
      data-project-id={project.id}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', project.id)
        onDragStart?.()
      }}
      onDragEnd={onDragEnd}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        className="card-main"
        title={t('dashboard.project.open', { name: project.name })}
        aria-label={t('dashboard.project.open', { name: project.name })}
        onClick={(e) => void open(e)}
      >
        <MapConstellation
          snapshot={board?.snapshot ?? null}
          url={serverThumb}
          onImageError={() => setFailedUrl(project.thumbnailUrl ?? null)}
          width={layout === 'list' ? 140 : 240}
          height={layout === 'list' ? 76 : 136}
        />

        <div className="card-info">
          <div className="card-top-meta">
            <span className={`proj-chip is-${project.type}`}>
              {project.type === 'study' ? t('dashboard.project.study') : t('dashboard.project.work')}
            </span>
            {nodeCount !== undefined && nodeCount > 0 && (
              <span className="card-stat-mono">{t('preview.nodes', { count: nodeCount })}</span>
            )}
            {project.pinned && (
              <span className="card-pin-badge" title={t('dashboard.project.pinned')}>
                <IconPin />
              </span>
            )}
          </div>

          <h3>{project.name}</h3>

          <div className="card-foot">
            <div className="card-progress-wrap">
              <MasteryRing percent={percent} type={project.type} />
              <div className="card-progress-copy">
                <span className="card-percent">
                  {t(project.type === 'study' ? 'dashboard.project.covered' : 'dashboard.project.done', { percent })}
                </span>
                <span className="card-edited">{t('dashboard.time.edited', { when: agoLabel(t, project.updatedAt) })}</span>
              </div>
            </div>

            <span className="avatars" title={t('dashboard.project.members', { names: members.join(', ') })}>
              {project.members.slice(0, 3).map((m) => (
                <b key={m.userId}>{initials(m.name)}</b>
              ))}
              {project.members.length > 3 && <b>+{project.members.length - 3}</b>}
            </span>
          </div>
        </div>
      </button>

      {(onPreview || actions.length > 0) && (
        <div className={`card-controls${menu ? ' is-open' : ''}`} ref={menuRef}>
          {onPreview && (
            <button
              type="button"
              className="card-ctrl-btn"
              title={t('preview.menu')}
              aria-label={t('preview.menu')}
              onClick={onPreview}
            >
              <IconEye />
            </button>
          )}
          {actions.length > 0 && (
            <div className="card-menu">
              <button
                type="button"
                className="card-ctrl-btn"
                aria-label={t('dashboard.project.menu')}
                aria-expanded={menu}
                onClick={() => setMenu((v) => !v)}
              >
                <IconMore />
              </button>
              {menu && (
                <ul role="menu">
                  {actions.map((a) => (
                    <li key={a.label} role="none">
                      <button
                        type="button"
                        role="menuitem"
                        className={a.danger ? 'danger' : undefined}
                        onClick={() => {
                          setMenu(false)
                          a.run()
                        }}
                      >
                        {a.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  )
}
