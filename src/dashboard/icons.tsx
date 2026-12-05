/** Crisp 16×16 stroke icons for the dashboard — replaces generic emojis with a unified editorial line language. */
import type { SVGProps } from 'react'

const base: SVGProps<SVGSVGElement> = {
  width: 15,
  height: 15,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

export function IconAtlas(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <circle cx="4" cy="4.5" r="1.75" />
      <circle cx="12" cy="4" r="1.75" />
      <circle cx="8" cy="12" r="2" />
      <path d="M5.6 5.2L10.3 4.3M5 6L7.1 10.3M11 5.5L8.9 10.3" />
    </svg>
  )
}

export function IconFolder(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3l1.4 1.6h5.2A1.2 1.2 0 0 1 14 5.8v6A1.2 1.2 0 0 1 12.8 13H3.2A1.2 1.2 0 0 1 2 11.8V4.2Z" />
    </svg>
  )
}

export function IconShared(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <circle cx="6" cy="5.5" r="2.2" />
      <path d="M2.2 12.8c.5-2.1 2-3.2 3.8-3.2s3.3 1.1 3.8 3.2" />
      <circle cx="11.2" cy="6" r="1.7" />
      <path d="M11.6 9.8c1.3.2 2.3 1 2.7 2.6" />
    </svg>
  )
}

export function IconArchive(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="2.8" width="12" height="2.7" rx="0.8" />
      <path d="M3 5.5v6.5a1.2 1.2 0 0 0 1.2 1.2h7.6A1.2 1.2 0 0 0 13 12V5.5M6.5 8.5h3" />
    </svg>
  )
}

export function IconTrash(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M2.8 4.2h10.4M6 4.2V2.9c0-.4.3-.7.7-.7h2.6c.4 0 .7.3.7.7v1.3M4 4.2l.6 8.3c0 .6.5 1 1.1 1h4.6c.6 0 1-.4 1.1-1L12 4.2M6.7 7v3.8M9.3 7v3.8" />
    </svg>
  )
}

export function IconSearch(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <circle cx="7" cy="7" r="4.3" />
      <path d="m10.3 10.3 3.2 3.2" />
    </svg>
  )
}

export function IconPin(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M9.8 2.4 13.6 6.2l-1.5 1.5-.8-.3-2.4 2.4.4 2-1.1 1.1-2.5-2.5-2.9 2.9m6-10.9L7.4 4.8l-.3-.8-1.5 1.5" />
      <path d="M5.6 5.5 10.5 10.4" />
    </svg>
  )
}

export function IconPlus(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M8 3v10M3 8h10" />
    </svg>
  )
}

export function IconGrid(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <rect x="2.2" y="2.2" width="4.6" height="4.6" rx="1" />
      <rect x="9.2" y="2.2" width="4.6" height="4.6" rx="1" />
      <rect x="2.2" y="9.2" width="4.6" height="4.6" rx="1" />
      <rect x="9.2" y="9.2" width="4.6" height="4.6" rx="1" />
    </svg>
  )
}

export function IconList(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M5.5 4h8M5.5 8h8M5.5 12h8" />
      <circle cx="2.8" cy="4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="2.8" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="2.8" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function IconEye(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M1.6 8S4 3.6 8 3.6 14.4 8 14.4 8 12 12.4 8 12.4 1.6 8 1.6 8Z" />
      <circle cx="8" cy="8" r="1.9" />
    </svg>
  )
}

export function IconMore(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <circle cx="3.5" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="8" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function IconArrowUpRight(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" />
    </svg>
  )
}

export function IconSignOut(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...base} {...props}>
      <path d="M6.2 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v8.4a1.3 1.3 0 0 0 1.3 1.3h2.4M10.5 11l3-3-3-3M13.5 8H6.2" />
    </svg>
  )
}
