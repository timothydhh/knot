import { useEffect, useState } from 'react'
import { useT } from '../i18n/useT'
import type { KanvasApi, Project } from '../shared/api'
import type { BoardSnapshot, Id } from '../shared/types'
import { IconArrowUpRight } from './icons'
import { formatCalendarDay, initials, thumbnail } from './model'
import { MasteryRing } from './ProjectCard'

const FILL: Record<string, string> = {
  emerald: '#30d158',
  amber: '#fbbf24',
  indigo: '#38bdf8',
  teal: '#2dd4bf',
}

/** The big view of a project inside an ExpandCard: a large map, the facts, and a way in. */
export function ProjectPreview({ api, project, onOpen }: { api: KanvasApi; project: Project; onOpen: (boardId: Id) => void }) {
  const t = useT()
  const [board, setBoard] = useState<{ id: Id; snapshot: BoardSnapshot } | null | 'none'>(null)

  useEffect(() => {
    let live = true
    setBoard(null)
    api.boards
      .list(project.id)
      .then((bs) => (bs[0] ? api.boards.get(bs[0].id) : null))
      .then((b) => live && setBoard(b ? { id: b.id, snapshot: b.snapshot } : 'none'))
      .catch(() => live && setBoard('none'))
    return () => {
      live = false
    }
  }, [api, project.id])

  const th = board && board !== 'none' ? thumbnail(board.snapshot, 720, 400, 20) : null
  const day = project.type === 'study' ? project.examDate : project.deadline
  const percent = Math.round(project.progress * 100)

  return (
    <article className="preview">
      <header className="preview-head">
        <div>
          <div className="preview-eyebrow">
            <span className={`proj-chip is-${project.type}`}>
              {project.type === 'study' ? t('dashboard.project.study') : t('dashboard.project.work')}
            </span>
            {day && (
              <span className="preview-date">
                {t(project.type === 'study' ? 'preview.exam' : 'preview.deadline', { date: formatCalendarDay(day) })}
              </span>
            )}
          </div>
          <h2>{project.name}</h2>
        </div>

        <div className="preview-ring-stat">
          <MasteryRing percent={percent} type={project.type} />
          <span>{t(project.type === 'study' ? 'dashboard.project.covered' : 'dashboard.project.done', { percent })}</span>
        </div>
      </header>

      <div className="preview-map">
        {th && (th.boxes.length || th.dots.length) ? (
          <svg viewBox={`0 0 ${th.width} ${th.height}`} role="img" aria-label={t('preview.mapLabel', { name: project.name })}>
            {th.boxes.map((b, i) => (
              <rect
                key={`b-${i}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={10}
                fill={FILL[b.theme] ?? '#64748b'}
                fillOpacity={0.11}
                stroke={FILL[b.theme] ?? '#64748b'}
                strokeWidth={1.1}
                strokeOpacity={0.48}
              />
            ))}
            {th.edges.map((e, i) => (
              <line
                key={`e-${i}`}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeWidth={1.3}
              />
            ))}
            {th.dots.map((d, i) => (
              <g key={`d-${i}`}>
                <circle cx={d.x} cy={d.y} r={7} fill="currentColor" fillOpacity={0.12} />
                <circle cx={d.x} cy={d.y} r={3.6} fill="currentColor" fillOpacity={0.9} />
              </g>
            ))}
          </svg>
        ) : (
          <p className="preview-empty">{board === null ? t('common.loading') : t('dashboard.project.empty')}</p>
        )}
      </div>

      <dl className="preview-facts">
        <div>
          <dt>{t('preview.members')}</dt>
          <dd>
            {project.members.map((m) => (
              <span key={m.userId} className="preview-member">
                <b>{initials(m.name)}</b>
                {m.name}
              </span>
            ))}
          </dd>
        </div>
        {board && board !== 'none' && (
          <div>
            <dt>{t('preview.contents')}</dt>
            <dd className="preview-mono">
              {[t('preview.boxes', { count: board.snapshot.clusters.length }), t('preview.nodes', { count: board.snapshot.nodes.length })].join(' · ')}
            </dd>
          </div>
        )}
        <div>
          <dt>{t('preview.role')}</dt>
          <dd>
            {t(`share.role.${project.role === 'owner' ? 'editor' : project.role}` as 'share.role.editor')}
            {project.role === 'owner' ? ` (${t('share.owner')})` : ''}
          </dd>
        </div>
      </dl>

      <footer>
        <button
          type="button"
          className="ui-btn primary preview-open-btn"
          disabled={!board || board === 'none'}
          onClick={() => board && board !== 'none' && onOpen(board.id)}
        >
          <span>{t('preview.open')}</span>
          <IconArrowUpRight />
        </button>
        <span className="preview-hint">{t('preview.hint')}</span>
      </footer>
    </article>
  )
}
