import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { THEME_COLOR } from './theme'
import type { ClusterTheme, WheelDirection, WheelSlot } from './types'
import './flashcards/flashcards.css'

/** A wheel pick: one of the four material directions, or the flashcards button just outside the ring. */
export type WheelChoice = WheelDirection | 'flashcards'

export const WHEEL_SLOTS: WheelSlot[] = [
  { id: 'ppt', direction: 'up', label: 'Slides', icon: '📊' },
  { id: 'photo', direction: 'right', label: 'Diagrams', icon: '🖼️' },
  { id: 'notes', direction: 'down', label: 'Notes', icon: '📝' },
  { id: 'shortcut', direction: 'left', label: 'Brief & AI', icon: '⚡' },
]

/** The five equal parts of the wheel, clockwise from the top: Flashcards sits right after Slides. */
const RING: { choice: WheelChoice; label: string; icon: string }[] = [
  { choice: 'up', label: 'Slides', icon: '📊' },
  { choice: 'flashcards', label: 'Flashcards', icon: '🃏' },
  { choice: 'right', label: 'Diagrams', icon: '🖼️' },
  { choice: 'down', label: 'Notes', icon: '📝' },
  { choice: 'left', label: 'Brief & AI', icon: '⚡' },
]
const PART = 360 / RING.length

/** Which part of the ring a point (relative to the hub) is in: 0 = top, counting clockwise. */
export function ringIndexAt(dx: number, dy: number): number {
  const fromTop = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360
  return Math.floor((fromTop + PART / 2) / PART) % RING.length
}

const KEY_DIR: Record<string, WheelDirection> = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
}

const RADIUS = 96
const EDGE_PAD = 175
const DEAD_ZONE = 30

export interface WheelTarget {
  /** 'node' = that node's own material; 'container' = all nodes in the box combined. */
  scope: 'node' | 'container'
  id: string
  label: string
  sublabel: string
  theme: ClusterTheme
}

interface Props {
  openAt: { x: number; y: number }
  target: WheelTarget
  /** 'hold' = opened by holding Shift, confirmed on release. 'click' = opened from the HUD button. */
  mode: 'hold' | 'click'
  onSelect: (choice: WheelChoice) => void
  onClose: () => void
}

export default function RadialWheel({ openAt, target, mode, onSelect, onClose }: Props) {
  const [selected, setSelected] = useState<WheelChoice | null>(null)
  const selectedRef = useRef<WheelChoice | null>(null)
  const cbRef = useRef({ onSelect, onClose })
  cbRef.current = { onSelect, onClose }

  // The hub sits under the cursor, clamped so the wheel stays on screen.
  const cx = Math.min(window.innerWidth - EDGE_PAD, Math.max(EDGE_PAD, openAt.x))
  const cy = Math.min(window.innerHeight - EDGE_PAD, Math.max(EDGE_PAD, openAt.y))

  useEffect(() => {
    const pick = (dir: WheelChoice | null) => {
      selectedRef.current = dir
      setSelected(dir)
    }
    const confirm = () => {
      if (selectedRef.current) cbRef.current.onSelect(selectedRef.current)
      cbRef.current.onClose()
    }
    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      if (Math.hypot(dx, dy) < DEAD_ZONE) return pick(null)
      pick(RING[ringIndexAt(dx, dy)].choice)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        pick('flashcards')
      } else if (KEY_DIR[e.key]) {
        e.preventDefault()
        pick(KEY_DIR[e.key])
      } else if (e.key === 'Enter') {
        e.preventDefault()
        confirm()
      } else if (e.key === 'Escape') {
        cbRef.current.onClose()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (mode === 'hold' && e.key === 'Shift') confirm()
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [cx, cy, mode])

  const style = {
    left: cx,
    top: cy,
    '--wheel': THEME_COLOR[target.theme],
  } as CSSProperties

  return (
    <div
      className="wheel-overlay"
      style={{ '--cx': `${cx}px`, '--cy': `${cy}px` } as CSSProperties}
      onMouseDown={() => cbRef.current.onClose()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`wheel scope-${target.scope}`} style={style} onMouseDown={(e) => e.stopPropagation()}>
        <div className="wheel-ring" />
        {selected && <div className="wheel-sector" style={{ transform: `rotate(${RING.findIndex((r) => r.choice === selected) * PART}deg)` }} />}
        <div className="wheel-hub">
          <span className="wheel-hub-scope">{target.scope === 'container' ? 'Box · combined' : 'Node'}</span>
          <span className="wheel-hub-label">{target.label}</span>
          <span className="wheel-hub-sub">{target.sublabel}</span>
        </div>
        {RING.map((slot, i) => {
          const a = ((i * PART - 90) * Math.PI) / 180
          return (
            <button
              key={slot.choice}
              type="button"
              className={`wheel-bubble ${selected === slot.choice ? 'is-selected' : ''}`}
              style={{ left: Math.cos(a) * RADIUS, top: Math.sin(a) * RADIUS }}
              onMouseEnter={() => {
                selectedRef.current = slot.choice
                setSelected(slot.choice)
              }}
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onSelect(slot.choice)
                onClose()
              }}
            >
              <span className="wheel-icon">{slot.icon}</span>
              <span className="wheel-label">{slot.label}</span>
            </button>
          )
        })}
      </div>
      <div className="wheel-help" style={{ left: cx, top: cy + RADIUS + 78 }}>
        {mode === 'hold' ? 'Point or use WASD (F = flashcards) · release Shift to open' : 'Click an option · Esc to close'}
      </div>
    </div>
  )
}
