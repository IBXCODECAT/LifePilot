import { useState, useEffect, useRef } from 'react'
import type { CalendarEvent, Category } from './types'
import { minutesToTop, durationToHeight } from './utils'

function formatMinutes(m: number) {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export const CATEGORY_COLORS: Record<string, { bg: string; border: string; swatch: string }> = {
  blue:   { bg: 'bg-blue-600/80',   border: 'border-blue-400',   swatch: 'bg-blue-500' },
  green:  { bg: 'bg-green-600/80',  border: 'border-green-400',  swatch: 'bg-green-500' },
  purple: { bg: 'bg-purple-600/80', border: 'border-purple-400', swatch: 'bg-purple-500' },
  orange: { bg: 'bg-orange-600/80', border: 'border-orange-400', swatch: 'bg-orange-500' },
  red:    { bg: 'bg-red-600/80',    border: 'border-red-400',    swatch: 'bg-red-500' },
  yellow: { bg: 'bg-yellow-600/80', border: 'border-yellow-400', swatch: 'bg-yellow-500' },
  teal:   { bg: 'bg-teal-600/80',   border: 'border-teal-400',   swatch: 'bg-teal-500' },
  pink:   { bg: 'bg-pink-600/80',   border: 'border-pink-400',   swatch: 'bg-pink-500' },
  indigo: { bg: 'bg-indigo-600/80', border: 'border-indigo-400', swatch: 'bg-indigo-500' },
  rose:   { bg: 'bg-rose-600/80',   border: 'border-rose-400',   swatch: 'bg-rose-500' },
}

export const DEFAULT_COLOR = { bg: 'bg-gray-600/80', border: 'border-gray-400', swatch: 'bg-gray-500' }

interface EventBlockProps {
  event: CalendarEvent
  categories: Category[]
  hidden: boolean
  morningMinute: number
  eveningMinute: number
  effectiveStart: number
  effectiveEnd: number
  nowMinute: number
  todayIndex: number
  onChange: (updated: CalendarEvent) => void
  onDelete: (id: string) => void
  onResizeStart: (type: 'top' | 'bottom', id: string, e: React.MouseEvent) => void
  onUpdateNightHours: (morning: number, evening: number) => void
}

export default function EventBlock({
  event,
  categories,
  hidden,
  morningMinute,
  eveningMinute,
  effectiveStart,
  effectiveEnd,
  nowMinute,
  todayIndex,
  onChange,
  onDelete,
  onResizeStart,
  onUpdateNightHours,
}: EventBlockProps) {
  const [title, setTitle] = useState(event.title)
  const [warningHovered, setWarningHovered] = useState(false)
  const [warningExpanded, setWarningExpanded] = useState(false)
  const warningRef = useRef<HTMLDivElement>(null)

  // Close expanded tooltip on outside click
  useEffect(() => {
    if (!warningExpanded) return
    function onOutsideClick(e: MouseEvent) {
      if (warningRef.current && !warningRef.current.contains(e.target as Node)) {
        setWarningExpanded(false)
      }
    }
    document.addEventListener('mousedown', onOutsideClick)
    return () => document.removeEventListener('mousedown', onOutsideClick)
  }, [warningExpanded])

  // Visibility animation state
  const [isVisible, setIsVisible] = useState(!hidden)
  const [animClass, setAnimClass] = useState('')
  const prevHiddenRef = useRef(hidden)

  useEffect(() => {
    if (prevHiddenRef.current === hidden) return
    prevHiddenRef.current = hidden
    if (hidden) {
      setAnimClass('animate-pop-out')
    } else {
      setIsVisible(true)
      setAnimClass('animate-pop-in')
    }
  }, [hidden])

  function handleAnimationEnd(e: React.AnimationEvent) {
    if (e.target !== e.currentTarget) return
    if (e.animationName === 'pop-out') setIsVisible(false)
    if (e.animationName === 'pop-in' || e.animationName === 'pop-out' || e.animationName === 'category-assigned') {
      setAnimClass('')
    }
  }

  // Excitement animation on category assignment
  const prevCategoryIdRef = useRef(event.categoryId)
  useEffect(() => {
    if (prevCategoryIdRef.current === null && event.categoryId !== null) {
      setAnimClass('animate-category-assigned')
    }
    prevCategoryIdRef.current = event.categoryId
  }, [event.categoryId])

  const top = minutesToTop(effectiveStart)
  const height = durationToHeight(effectiveStart, effectiveEnd)

  const category = categories.find(c => c.id === event.categoryId)
  const colorEntry = category ? (CATEGORY_COLORS[category.color] ?? DEFAULT_COLOR) : DEFAULT_COLOR

  const isPast    = event.day < todayIndex || (event.day === todayIndex && effectiveEnd <= nowMinute)
  const isCurrent = event.day === todayIndex && !isPast && effectiveStart <= nowMinute && event.categoryId !== null

  // Conflict detection
  const startsInNight = event.startMinute < morningMinute
  const endsInNight   = event.endMinute > eveningMinute
  const conflictsNight = startsInNight || endsInNight
  const duration = event.endMinute - event.startMinute
  const canShift = duration <= (eveningMinute - morningMinute)

  const conflictLabel = startsInNight && endsInNight
    ? `Starts before wake (${formatMinutes(morningMinute)}) and extends past sleep (${formatMinutes(eveningMinute)})`
    : startsInNight
      ? `Starts before wake time (${formatMinutes(morningMinute)})`
      : `Extends past sleep time (${formatMinutes(eveningMinute)})`

  function closeWarning() {
    setWarningExpanded(false)
    setWarningHovered(false)
  }

  function handleTruncate() {
    onChange({
      ...event,
      startMinute: Math.max(event.startMinute, morningMinute),
      endMinute: Math.min(event.endMinute, eveningMinute),
    })
    closeWarning()
  }

  function handleShift() {
    const newStart = startsInNight ? morningMinute : eveningMinute - duration
    onChange({ ...event, startMinute: newStart, endMinute: newStart + duration })
    closeWarning()
  }

  function handleExtendNightHours() {
    onUpdateNightHours(
      Math.min(morningMinute, event.startMinute),
      Math.max(eveningMinute, event.endMinute),
    )
    closeWarning()
  }

  function handleBlur() {
    if (title !== event.title) {
      onChange({ ...event, title })
    }
  }

  return (
    <div
      className={`absolute left-0.5 right-0.5 rounded border ${colorEntry.bg} ${colorEntry.border} group select-none ${isCurrent ? 'animate-slow-pulse' : ''} ${isPast ? 'opacity-35' : ''} ${animClass}`}
      style={{ top, height, zIndex: 10, display: isVisible ? undefined : 'none', overflow: conflictsNight ? 'visible' : 'hidden' }}
      onAnimationEnd={handleAnimationEnd}
    >
      {/* Top resize handle */}
      <div
        className="absolute top-0 left-0 right-0 h-2 cursor-ns-resize"
        onMouseDown={e => { e.stopPropagation(); onResizeStart('top', event.id, e) }}
      />

      {/* Title input */}
      <input
        className="w-full bg-transparent text-white text-xs px-1.5 pt-2 pb-0.5 outline-none placeholder-white/50 cursor-text"
        placeholder="(no title)"
        value={title}
        onChange={e => setTitle(e.target.value)}
        onBlur={handleBlur}
        onMouseDown={e => e.stopPropagation()}
      />

      {/* Category dropdown */}
      <select
        className="bg-transparent text-white/80 text-xs w-full px-1.5 outline-none cursor-pointer"
        value={event.categoryId ?? ''}
        onChange={e => onChange({ ...event, categoryId: e.target.value || null })}
        onMouseDown={e => e.stopPropagation()}
      >
        <option value="">— no category —</option>
        {categories.map(c => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      {/* Time range */}
      <div className="px-1.5 text-white/70 text-xs leading-tight pointer-events-none">
        {formatMinutes(effectiveStart)}–{formatMinutes(effectiveEnd)}
      </div>

      {/* Delete button */}
      <button
        className="absolute top-1 right-1 text-white/60 hover:text-white text-xs leading-none opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={e => { e.stopPropagation(); onDelete(event.id) }}
        onMouseDown={e => e.stopPropagation()}
      >
        ×
      </button>

      {/* Night conflict warning */}
      {conflictsNight && (
        <div
          ref={warningRef}
          className="absolute top-1 left-1 z-50"
          onMouseEnter={() => setWarningHovered(true)}
          onMouseLeave={() => setWarningHovered(false)}
          onMouseDown={e => e.stopPropagation()}
        >
          {/* Warning icon — hover for info, click for actions */}
          <button
            className="w-4 h-4 rounded-full bg-yellow-400 text-gray-900 text-[10px] font-bold flex items-center justify-center cursor-pointer leading-none"
            onClick={e => { e.stopPropagation(); setWarningExpanded(v => !v) }}
          >
            !
          </button>

          {/* Tooltip — visible on hover or when expanded */}
          {(warningHovered || warningExpanded) && (
            <div className="absolute left-0 top-[18px] bg-gray-900 border border-yellow-500/50 rounded-lg p-2.5 shadow-xl z-50 w-52">
              <p className="text-yellow-400 text-[11px] font-medium leading-snug" style={{ marginBottom: warningExpanded ? '0.5rem' : 0 }}>
                {conflictLabel}
              </p>
              {warningExpanded && (
                <div className="flex flex-col gap-0.5">
                  <button
                    className="text-left text-[11px] text-gray-300 hover:text-white hover:bg-gray-800 rounded px-1.5 py-1 transition-colors"
                    onClick={handleTruncate}
                  >
                    Truncate to wake/sleep hours
                  </button>
                  {canShift && (
                    <button
                      className="text-left text-[11px] text-gray-300 hover:text-white hover:bg-gray-800 rounded px-1.5 py-1 transition-colors"
                      onClick={handleShift}
                    >
                      Shift to fit day hours
                    </button>
                  )}
                  <button
                    className="text-left text-[11px] text-gray-300 hover:text-white hover:bg-gray-800 rounded px-1.5 py-1 transition-colors"
                    onClick={handleExtendNightHours}
                  >
                    Extend wake/sleep hours to fit
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom resize handle */}
      <div
        className="absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize"
        onMouseDown={e => { e.stopPropagation(); onResizeStart('bottom', event.id, e) }}
      />
    </div>
  )
}
