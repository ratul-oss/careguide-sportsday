import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { sportColor } from '../lib/types'

const BASE = import.meta.env.BASE_URL

/**
 * Care Guide lighthouse logo. Uses /careguide-logo.png if it is in /public,
 * otherwise a vector drawing of the same mark.
 */
export function LogoMark({ className = '', withText = true }: { className?: string; withText?: boolean }) {
  const [png, setPng] = useState(true)
  if (png)
    return <img src={`${BASE}careguide-logo.png`} alt="Care Guide" className={className} onError={() => setPng(false)} draggable={false} />
  return <LogoSvg className={className} withText={withText} />
}

export function LogoSvg({ className = '', withText = true }: { className?: string; withText?: boolean }) {
  return (
    <svg viewBox={withText ? '0 0 200 236' : '0 0 200 200'} className={className} role="img" aria-label="Care Guide">
      <defs>
        <clipPath id="cg-c"><circle cx="100" cy="92" r="88" /></clipPath>
      </defs>
      <g clipPath="url(#cg-c)">
        <rect x="0" y="0" width="200" height="200" fill="#3d4c7e" />
        <path d="M100 74 L-10 52 L-10 92 Z M100 74 L210 52 L210 92 Z" fill="#fff" />
        {[[40, 40], [58, 50], [150, 30], [160, 70], [45, 98], [35, 120], [140, 120]].map(([x, y], i) => (
          <path key={i} transform={`translate(${x} ${y}) scale(0.55)`} d="M0 -8 L2.4 -2.5 L8 -2.5 L3.5 1.3 L5.2 7 L0 3.6 L-5.2 7 L-3.5 1.3 L-8 -2.5 L-2.4 -2.5 Z" fill="#fff" />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x="0" y={140 + i * 7} width="200" height="3.4" fill="#fff" />
        ))}
      </g>
      {/* tower */}
      <path d="M82 84 L118 84 L124 182 L76 182 Z" fill="#fff" />
      <clipPath id="cg-t"><path d="M85 88 L115 88 L120 179 L80 179 Z" /></clipPath>
      <g clipPath="url(#cg-t)">
        <rect x="70" y="84" width="60" height="100" fill="#f58c45" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M70 ${112 + i * 22} L130 ${88 + i * 22} L130 ${100 + i * 22} L70 ${124 + i * 22} Z`} fill="#13234a" />
        ))}
      </g>
      {/* lantern */}
      <path d="M100 34 L128 56 L72 56 Z" fill="#fff" />
      <path d="M100 40 L119 54 L81 54 Z" fill="#13234a" />
      <rect x="78" y="56" width="44" height="16" fill="#fff" />
      <rect x="81" y="58" width="38" height="12" fill="#13234a" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={85 + i * 8} y="59" width="4.5" height="10" fill="#fff" />)}
      <rect x="74" y="72" width="52" height="13" fill="#fff" />
      <rect x="77" y="74" width="46" height="9" fill="#13234a" />
      <rect x="66" y="184" width="68" height="7" fill="#13234a" />
      {withText && (
        <text x="100" y="226" textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight="800" fontSize="27" fill="#3d4c7e" letterSpacing="1">CARE GUIDE</text>
      )}
    </svg>
  )
}

/** The logo always sits on a white rounded tile, never directly on navy. */
export function LogoTile({ size = 56, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-[22%] bg-white shadow-[0_10px_30px_-8px_rgba(0,0,0,.55)] ${className}`}
      style={{ width: size, height: size, padding: size * 0.1 }}
    >
      <LogoMark className="h-full w-full object-contain" />
    </div>
  )
}

export function Stars({ count = 50, seed = 7 }: { count?: number; seed?: number }) {
  const stars = useMemo(() => {
    let s = seed
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    return Array.from({ length: count }, () => ({ x: r() * 100, y: r() * 100, d: r() * 4, z: r() > 0.85 ? 3 : r() > 0.5 ? 2 : 1.4 }))
  }, [count, seed])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {stars.map((st, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white animate-twinkle"
          style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.z, height: st.z, animationDelay: `${st.d}s` }}
        />
      ))}
    </div>
  )
}

export function Stripes({ className = '', large = false, moving = false }: { className?: string; large?: boolean; moving?: boolean }) {
  return <div aria-hidden className={`${large ? 'stripes stripes-lg' : 'stripes'} ${moving ? 'stripes-move' : ''} ${className}`} />
}

/** Simple sport glyphs (stroke icons in the Lucide style). */
export function SportIcon({ id, className = 'h-5 w-5' }: { id: string; className?: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (id) {
    case 'BD': // shuttlecock
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <g transform="rotate(35 12 12)">
            <path d="M12 21.5a3 3 0 0 0 3-3h-6a3 3 0 0 0 3 3z" fill="currentColor" />
            <path d="M9 18.5 6.5 3h11L15 18.5" />
            <path d="M12 18.5V3M10.4 18.5 9.3 3M13.6 18.5 14.7 3M7.2 8h9.6" />
          </g>
        </svg>
      )
    case 'TT': // paddle
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <circle cx="10" cy="10" r="6.5" />
          <path d="M14.6 14.6 20 20" strokeWidth={3} />
          <circle cx="19" cy="6" r="1.6" fill="currentColor" />
        </svg>
      )
    case 'BL': // 8-ball
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="11" r="3.6" />
          <path d="M12 9.6a1 1 0 1 0 0 .01M12 12.8a1.2 1.2 0 1 0 0 .01" />
        </svg>
      )
    case 'CR': // bat + ball
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <path d="M4 20l2-2M6 18l9.5-9.5 2.5 2.5L8.5 20.5z" />
          <path d="M15.5 8.5 19 5" />
          <circle cx="7" cy="7" r="2.3" />
        </svg>
      )
    default: // football
      return (
        <svg viewBox="0 0 24 24" className={className} {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5l3.8 2.8-1.4 4.4H9.6l-1.4-4.4z" />
          <path d="M12 3v4.5M15.8 10.3l4.6-1.6M14.4 14.7l2.8 4.1M9.6 14.7l-2.8 4.1M8.2 10.3 3.6 8.7" />
        </svg>
      )
  }
}

export function SportChip({ id, name, small = false }: { id: string; name: string; small?: boolean }) {
  const c = sportColor(id)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-head font-bold ${small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'} uppercase tracking-wider`}
      style={{ background: `${c}26`, color: c === '#F58C45' ? '#ffb27d' : lighten(c), boxShadow: `inset 0 0 0 1px ${c}55` }}
    >
      <SportIcon id={id} className={small ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {name}
    </span>
  )
}

export function lighten(hex: string, amt = 0.35) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const f = (v: number) => Math.round(v + (255 - v) * amt)
  return `rgb(${f(r)},${f(g)},${f(b)})`
}

const initials = (name: string) =>
  name.replace(/[^A-Za-z .]/g, '').split(/[\s.]+/).filter((w) => w && !/^md$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

export function photoUrl(photo?: string) {
  if (!photo) return null
  return /^(data:|https?:)/.test(photo) ? photo : `${BASE}${photo}`
}

export function Avatar({ name, photo, size = 36, color = '#27407F', ring = true }: { name: string; photo?: string; size?: number; color?: string; ring?: boolean }) {
  const [broken, setBroken] = useState(false)
  const src = photoUrl(photo)
  return (
    <span
      className="relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-head font-extrabold text-white"
      style={{
        width: size, height: size, fontSize: size * 0.36,
        background: `linear-gradient(140deg, ${color}, #13234a)`,
        boxShadow: ring ? `0 0 0 2px rgba(11,21,48,1), 0 0 0 3.5px ${color}` : undefined,
      }}
      title={name}
    >
      {src && !broken ? (
        <img src={src} alt={name} className="h-full w-full object-cover" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        initials(name)
      )}
    </span>
  )
}

export function AvatarStack({ names, players, size = 30, color }: { names: string[]; players: Record<string, { photo?: string }>; size?: number; color?: string }) {
  return (
    <span className="flex -space-x-2">
      {names.map((n) => (
        <Avatar key={n} name={n} photo={players[n]?.photo} size={size} color={color} />
      ))}
    </span>
  )
}

export function SectionTitle({ kicker, title, right, id }: { kicker: string; title: string; right?: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-6 flex scroll-mt-28 flex-wrap items-end justify-between gap-3">
      <div>
        <motion.p initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">
          {kicker}
        </motion.p>
        <motion.h2 initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.05 }} className="font-display text-4xl uppercase leading-none sm:text-5xl">
          {title}
        </motion.h2>
      </div>
      {right}
    </div>
  )
}
