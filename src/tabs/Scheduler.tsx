import { useState, useEffect, useRef } from 'react'
import { START_HOUR, END_HOUR, ROW_HEIGHT, TOTAL_HEIGHT } from '../constants'
import { yToMinutes, minutesToTop, durationToHeight } from '../utils'
import type { CalendarEvent, Category, DragState } from '../types'
import EventBlock, { CATEGORY_COLORS, DEFAULT_COLOR } from '../EventBlock'
import TimeBar from '../TimeBar'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR)
const STORAGE_KEY = 'lifepilot-events'
const CATEGORIES_KEY = 'lifepilot-categories'
const HIDDEN_KEY = 'lifepilot-hidden-categories'
const NIGHT_KEY = 'lifepilot-night-hours'
const NOTIFY_KEY = 'lifepilot-notify-minute'

function loadNightHours(): { morning: number; evening: number } {
  try {
    const raw = localStorage.getItem(NIGHT_KEY)
    if (raw) {
      const { morning, evening } = JSON.parse(raw)
      return { morning: morning ?? 360, evening: evening ?? 1320 }
    }
  } catch {}
  return { morning: 360, evening: 1320 }
}

function saveNightHours(morning: number, evening: number) {
  localStorage.setItem(NIGHT_KEY, JSON.stringify({ morning, evening }))
}

function loadNotifyOffset(): number | null {
  try {
    const raw = localStorage.getItem(NOTIFY_KEY)
    if (raw) {
      const saved = parseInt(raw, 10)
      if (!isNaN(saved) && saved > 0) return saved
    }
  } catch {}
  return null
}

function saveNotifyOffset(offset: number | null) {
  if (offset === null) localStorage.removeItem(NOTIFY_KEY)
  else localStorage.setItem(NOTIFY_KEY, String(offset))
}

function formatMinutes(m: number) {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

function loadHiddenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(HIDDEN_KEY)
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch { return new Set() }
}

function saveHiddenIds(ids: Set<string>) {
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(Array.from(ids)))
}

function formatHour(h: number) {
  return `${String(h).padStart(2, '0')}:00`
}

function getNowOffset() {
  const now = new Date()
  const totalMinutes = (now.getHours() - START_HOUR) * 60 + now.getMinutes()
  return (totalMinutes / 60) * ROW_HEIGHT
}

function isToday(dayIndex: number) {
  const today = new Date().getDay()
  const mapped = today === 0 ? 6 : today - 1
  return mapped === dayIndex
}

function loadFromStorage(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return parsed.map((ev: any) => ({
      ...ev,
      categoryId: ev.categoryId ?? null,
      color: undefined,
    }))
  } catch { return [] }
}

function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function getEffectiveStart(ev: CalendarEvent, drag: DragState): number {
  if (drag.type === 'resizing-top' && drag.eventId === ev.id)
    return Math.min(drag.currentMinute, ev.endMinute - 15)
  return ev.startMinute
}

function getEffectiveEnd(ev: CalendarEvent, drag: DragState): number {
  if (drag.type === 'resizing-bottom' && drag.eventId === ev.id)
    return Math.max(drag.currentMinute, ev.startMinute + 15)
  return ev.endMinute
}

interface CategoryPanelProps {
  categories: Category[]
  hiddenCategoryIds: Set<string>
  onToggle: (id: string) => void
  onAdd: (cat: Category) => void
  onDelete: (id: string) => void
}

function CategoryPanel({ categories, hiddenCategoryIds, onToggle, onAdd, onDelete }: CategoryPanelProps) {
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [selectedColor, setSelectedColor] = useState(Object.keys(CATEGORY_COLORS)[0])

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    onAdd({ id: crypto.randomUUID(), name, color: selectedColor })
    setNewName('')
    setSelectedColor(Object.keys(CATEGORY_COLORS)[0])
    setAdding(false)
  }

  return (
    <div className="border-t border-gray-700 bg-gray-900 px-4 py-2 flex items-center gap-3 flex-wrap">
      <span className="text-xs text-gray-500 shrink-0">Categories:</span>

      {categories.map(cat => {
        const hidden = hiddenCategoryIds.has(cat.id)
        return (
          <div key={cat.id} className={`flex items-center gap-1 rounded px-2 py-0.5 text-xs cursor-pointer select-none transition-opacity ${hidden ? 'bg-gray-800/40 opacity-50' : 'bg-gray-800'} text-gray-200`}
            onClick={() => onToggle(cat.id)}
            title={hidden ? 'Click to show' : 'Click to hide'}
          >
            <div className={`w-2.5 h-2.5 rounded-full ${(CATEGORY_COLORS[cat.color] ?? DEFAULT_COLOR).swatch}`} />
            <span>{cat.name}</span>
            {hidden && <span className="text-gray-500 text-[10px] ml-0.5">hidden</span>}
            <button onClick={e => { e.stopPropagation(); onDelete(cat.id) }} className="text-gray-500 hover:text-red-400 ml-1">×</button>
          </div>
        )
      })}

      {!adding ? (
        <button
          onClick={() => setAdding(true)}
          className="text-xs text-gray-500 hover:text-gray-300 border border-dashed border-gray-600 rounded px-2 py-0.5"
        >
          + New category
        </button>
      ) : (
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            autoFocus
            placeholder="Name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="bg-gray-800 text-xs text-white rounded px-2 py-0.5 outline-none w-28"
          />
          <div className="flex gap-1">
            {Object.keys(CATEGORY_COLORS).map(key => (
              <button
                type="button"
                key={key}
                className={`w-4 h-4 rounded-full ${CATEGORY_COLORS[key].swatch} ${selectedColor === key ? 'ring-2 ring-white' : ''}`}
                onClick={() => setSelectedColor(key)}
              />
            ))}
          </div>
          <button type="submit" className="text-xs text-blue-400 hover:text-blue-300">Add</button>
          <button type="button" onClick={() => setAdding(false)} className="text-xs text-gray-500 hover:text-gray-300">Cancel</button>
        </form>
      )}
    </div>
  )
}

export default function Scheduler({ isActive }: { isActive: boolean }) {
  const [nowOffset, setNowOffset] = useState(getNowOffset)
  const [events, setEvents] = useState<CalendarEvent[]>(loadFromStorage)
  const [categories, setCategories] = useState<Category[]>(loadCategories)
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<Set<string>>(
    () => new Set(loadCategories().map(c => c.id))
  )
  const [morningMinute, setMorningMinute] = useState(() => loadNightHours().morning)
  const [eveningMinute, setEveningMinute] = useState(() => loadNightHours().evening)
  const morningRef = useRef(morningMinute)
  const eveningRef = useRef(eveningMinute)
  morningRef.current = morningMinute
  eveningRef.current = eveningMinute
  const nowMinuteRef = useRef(0)
  const [notifyOffset, setNotifyOffset] = useState<number | null>(loadNotifyOffset)
  const [drag, setDrag] = useState<DragState>({ type: 'idle' })
  const scrollRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState>({ type: 'idle' })

  useEffect(() => {
    const tick = () => setNowOffset(getNowOffset())
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = Math.max(0, nowOffset - 120)
    }
  }, [])

  // Staggered intro: reveal non-user-hidden categories one by one, replaying each time the tab becomes active
  useEffect(() => {
    if (!isActive) return
    const userHidden = loadHiddenIds()
    const toReveal = categories.filter(c => !userHidden.has(c.id))
    // Hide all first so the reveal always animates from scratch
    setHiddenCategoryIds(new Set(categories.map(c => c.id)))
    const timers = toReveal.map((cat, i) =>
      setTimeout(() => {
        setHiddenCategoryIds(prev => {
          const next = new Set(prev)
          next.delete(cat.id)
          return next
        })
      }, i * 120)
    )
    return () => timers.forEach(clearTimeout)
  }, [isActive]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events))
  }, [events])

  useEffect(() => {
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories))
  }, [categories])

  const nowVisible = nowOffset >= 0 && nowOffset <= TOTAL_HEIGHT
  const nowMinute = (nowOffset / ROW_HEIGHT) * 60 + START_HOUR * 60
  nowMinuteRef.current = nowMinute
  const todayIndex = (() => { const d = new Date().getDay(); return d === 0 ? 6 : d - 1 })()

  function handleColumnMouseDown(day: number, e: React.MouseEvent) {
    if (e.button !== 0) return
    e.preventDefault()
    const rect = scrollRef.current!.getBoundingClientRect()
    const yInGrid = e.clientY - rect.top + scrollRef.current!.scrollTop
    const minute = yToMinutes(yInGrid)
    if (minute < morningRef.current || minute >= eveningRef.current) return
    const newDrag: DragState = { type: 'creating', day, anchorMinute: minute, currentMinute: minute }
    setDrag(newDrag)
    dragRef.current = newDrag
  }

  function handleNotifyBarMouseDown(e: React.MouseEvent) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const rect = scrollRef.current!.getBoundingClientRect()
    const yInGrid = e.clientY - rect.top + scrollRef.current!.scrollTop
    const rawMinute = Math.max(0, Math.min(24 * 60, (yInGrid / ROW_HEIGHT) * 60))
    const newDrag: DragState = { type: 'dragging-notify-bar', currentMinute: rawMinute }
    setDrag(newDrag)
    dragRef.current = newDrag
  }

  function handleNightBarMouseDown(which: 'morning' | 'evening', e: React.MouseEvent) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const rect = scrollRef.current!.getBoundingClientRect()
    const yInGrid = e.clientY - rect.top + scrollRef.current!.scrollTop
    const minute = yToMinutes(yInGrid)
    const type = which === 'morning' ? 'dragging-morning-bar' : 'dragging-evening-bar'
    const newDrag: DragState = { type, currentMinute: minute }
    setDrag(newDrag)
    dragRef.current = newDrag
  }

  function handleResizeStart(type: 'top' | 'bottom', eventId: string, e: React.MouseEvent) {
    if (e.button !== 0) return
    e.preventDefault()
    const rect = scrollRef.current!.getBoundingClientRect()
    const yInGrid = e.clientY - rect.top + scrollRef.current!.scrollTop
    const minute = yToMinutes(yInGrid)
    const dragType = type === 'top' ? 'resizing-top' : 'resizing-bottom'
    const newDrag: DragState = { type: dragType, eventId, currentMinute: minute }
    setDrag(newDrag)
    dragRef.current = newDrag
  }

  useEffect(() => {
    if (drag.type === 'idle') return

    function onMove(e: MouseEvent) {
      const rect = scrollRef.current!.getBoundingClientRect()
      const yInGrid = e.clientY - rect.top + scrollRef.current!.scrollTop
      const minute = dragRef.current.type === 'dragging-notify-bar'
        ? Math.max(0, Math.min(24 * 60, (yInGrid / ROW_HEIGHT) * 60))
        : yToMinutes(yInGrid)
      setDrag(prev => {
        const next = { ...prev, currentMinute: minute } as DragState
        dragRef.current = next
        return next
      })
    }

    function onUp() {
      const d = dragRef.current
      const morning = morningRef.current
      const evening = eveningRef.current
      if (d.type === 'creating') {
        const rawStart = Math.min(d.anchorMinute, d.currentMinute)
        const rawEnd = Math.max(d.anchorMinute, d.currentMinute)
        const start = Math.max(rawStart, morning)
        const end = Math.min(rawEnd, evening)
        if (end - start >= 15) {
          setEvents(prev => {
            const newEv: CalendarEvent = {
              id: crypto.randomUUID(),
              day: d.day,
              startMinute: start,
              endMinute: end,
              title: '',
              categoryId: null,
            }
            return [...prev, newEv]
          })
        }
      } else if (d.type === 'resizing-bottom') {
        setEvents(prev => prev.map(ev =>
          ev.id === d.eventId
            ? { ...ev, endMinute: Math.min(Math.max(d.currentMinute, ev.startMinute + 15), evening) }
            : ev
        ))
      } else if (d.type === 'resizing-top') {
        setEvents(prev => prev.map(ev =>
          ev.id === d.eventId
            ? { ...ev, startMinute: Math.max(Math.min(d.currentMinute, ev.endMinute - 15), morning) }
            : ev
        ))
      } else if (d.type === 'dragging-morning-bar') {
        const clamped = Math.min(Math.max(d.currentMinute, 0), evening - 60)
        setMorningMinute(clamped)
        saveNightHours(clamped, evening)
      } else if (d.type === 'dragging-evening-bar') {
        const clamped = Math.max(Math.min(d.currentMinute, 24 * 60), morning + 60)
        setEveningMinute(clamped)
        saveNightHours(morning, clamped)
      } else if (d.type === 'dragging-notify-bar') {
        const offset = Math.round((d.currentMinute - nowMinuteRef.current) / 5) * 5
        const newOffset = offset > 0 ? offset : null
        setNotifyOffset(newOffset)
        saveNotifyOffset(newOffset)
      }
      setDrag({ type: 'idle' })
      dragRef.current = { type: 'idle' }
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [drag.type])

  function handleEventChange(updated: CalendarEvent) {
    setEvents(prev => prev.map(ev => ev.id === updated.id ? updated : ev))
  }

  function handleEventDelete(id: string) {
    setEvents(prev => prev.filter(ev => ev.id !== id))
  }

  function handleUpdateNightHours(morning: number, evening: number) {
    setMorningMinute(morning)
    setEveningMinute(evening)
    saveNightHours(morning, evening)
  }

  function handleCategoryAdd(cat: Category) {
    setCategories(prev => [...prev, cat])
  }

  function handleCategoryDelete(id: string) {
    setCategories(prev => prev.filter(c => c.id !== id))
    setEvents(prev => prev.map(ev => ev.categoryId === id ? { ...ev, categoryId: null } : ev))
    setHiddenCategoryIds(prev => {
      const next = new Set(prev)
      next.delete(id)
      saveHiddenIds(next)
      return next
    })
  }

  function handleCategoryToggle(id: string) {
    setHiddenCategoryIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      saveHiddenIds(next)
      return next
    })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Day headers */}
      <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-gray-700 bg-gray-900 sticky top-0 z-10">
        <div className="border-r border-gray-700" />
        {DAYS.map((day, i) => (
          <div
            key={day}
            className={`relative py-3 text-center text-sm font-semibold border-r border-gray-700 last:border-r-0 group/header ${
              isToday(i) ? 'text-blue-400' : 'text-gray-400'
            }`}
          >
            {day}
            <button
              className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/header:opacity-100 transition-opacity text-red-500 hover:text-red-400 p-0.5"
              title={`Clear all ${day} events`}
              onClick={() => setEvents(prev => prev.filter(ev => ev.day !== i))}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
                <path fillRule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.075l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 0 1-1.498-.075l.275-5.5A.75.75 0 0 1 9.95 6Z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      {/* Time grid */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto relative">
        {/* Night zone overlays */}
        {(() => {
          const displayMorning = drag.type === 'dragging-morning-bar' ? drag.currentMinute : morningMinute
          const displayEvening = drag.type === 'dragging-evening-bar' ? drag.currentMinute : eveningMinute
          return (
            <>
              <div className="absolute inset-x-0 top-0 pointer-events-none z-10 bg-indigo-950/55"
                style={{ height: minutesToTop(displayMorning) }} />
              <div className="absolute inset-x-0 pointer-events-none z-10 bg-indigo-950/55"
                style={{ top: minutesToTop(displayEvening), height: TOTAL_HEIGHT - minutesToTop(displayEvening) }} />

              {/* Morning bar */}
              <div
                className="absolute inset-x-0 z-30 cursor-ns-resize group/bar"
                style={{ top: minutesToTop(displayMorning) - 5, height: 10 }}
                onMouseDown={e => handleNightBarMouseDown('morning', e)}
              >
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-indigo-400/50 group-hover/bar:bg-indigo-300/80 transition-colors" />
                <div className="absolute left-16 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-gray-900 border border-indigo-500/30 group-hover/bar:border-indigo-400/60 rounded text-[10px] text-indigo-400/70 group-hover/bar:text-indigo-300 select-none transition-colors">
                  {formatMinutes(displayMorning)} wake
                </div>
              </div>

              {/* Evening bar */}
              <div
                className="absolute inset-x-0 z-30 cursor-ns-resize group/bar"
                style={{ top: minutesToTop(displayEvening) - 5, height: 10 }}
                onMouseDown={e => handleNightBarMouseDown('evening', e)}
              >
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-indigo-400/50 group-hover/bar:bg-indigo-300/80 transition-colors" />
                <div className="absolute left-16 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-gray-900 border border-indigo-500/30 group-hover/bar:border-indigo-400/60 rounded text-[10px] text-indigo-400/70 group-hover/bar:text-indigo-300 select-none transition-colors">
                  {formatMinutes(displayEvening)} sleep
                </div>
              </div>
            </>
          )
        })()}

        {/* Now bar — draggable when no notify bar exists (drag down to create one) */}
        {nowVisible && (
          <TimeBar
            label={`now ${formatMinutes(nowMinute)}`}
            color="#ef4444"
            top={nowOffset}
            draggable={notifyOffset === null && drag.type !== 'dragging-notify-bar'}
            onMouseDown={notifyOffset === null ? handleNotifyBarMouseDown : undefined}
          />
        )}

        {/* Notify bar — shown when set, or while dragging to create/remove */}
        {(() => {
          if (drag.type !== 'dragging-notify-bar' && notifyOffset === null) return null
          const offset = drag.type === 'dragging-notify-bar'
            ? Math.round((drag.currentMinute - nowMinute) / 5) * 5
            : null
          const displayOffset = offset !== null ? Math.max(offset, 0) : notifyOffset!
          const displayMinute = nowMinute + displayOffset
          const h = Math.floor(displayOffset / 60)
          const m = displayOffset % 60
          const notifyLabel = displayOffset > 0 ? `+${h}:${String(m).padStart(2, '0')}` : ''
          return (
            <TimeBar
              label={notifyLabel}
              color={offset !== null && offset <= 0 ? '#86efac' : '#22c55e'}
              top={minutesToTop(displayMinute)}
              draggable
              labelBelow={displayOffset < 30}
              onMouseDown={handleNotifyBarMouseDown}
            />
          )
        })()}

        {/* Hour rows — visual only */}
        <div className="pointer-events-none">
          {HOURS.map((hour) => {
            const hourMinute = hour * 60
            const isNight = hourMinute < morningMinute || hourMinute >= eveningMinute
            return (
            <div key={hour} className="grid grid-cols-[64px_repeat(7,1fr)]">
              <div className={`border-r border-b border-gray-700 text-xs pr-2 pt-1 text-right select-none ${isNight ? 'text-gray-600' : 'text-gray-500'}`} style={{ height: ROW_HEIGHT }}>
                {formatHour(hour)}
              </div>
              {DAYS.map((day, i) => (
                <div
                  key={day}
                  className={`border-r border-b border-gray-700 last:border-r-0 ${
                    isToday(i) ? 'bg-gray-800' : ''
                  }`}
                  style={{ height: ROW_HEIGHT }}
                />
              ))}
            </div>
            )
          })}
        </div>

        {/* Column overlay — interactive layer */}
        <div className="absolute top-0 left-0 right-0 grid grid-cols-[64px_repeat(7,1fr)]">
          <div /> {/* time label spacer */}
          {DAYS.map((day, i) => (
            <div
              key={day}
              className="relative border-r border-gray-700 last:border-r-0"
              style={{ height: TOTAL_HEIGHT }}
              onMouseDown={e => handleColumnMouseDown(i, e)}
            >
              {/* Ghost block during creation */}
              {drag.type === 'creating' && drag.day === i && (() => {
                const start = Math.min(drag.anchorMinute, drag.currentMinute)
                const end = Math.max(drag.anchorMinute, drag.currentMinute)
                return (
                  <div
                    className="absolute left-0.5 right-0.5 bg-blue-500/40 border border-blue-400/60 rounded pointer-events-none"
                    style={{ top: minutesToTop(start), height: durationToHeight(start, end), zIndex: 10 }}
                  />
                )
              })()}

              {/* Event blocks */}
              {events.filter(ev => ev.day === i).map(ev => (
                <EventBlock
                  key={ev.id}
                  event={ev}
                  categories={categories}
                  hidden={ev.categoryId !== null && hiddenCategoryIds.has(ev.categoryId)}
                  morningMinute={morningMinute}
                  eveningMinute={eveningMinute}
                  effectiveStart={getEffectiveStart(ev, drag)}
                  effectiveEnd={getEffectiveEnd(ev, drag)}
                  nowMinute={nowMinute}
                  todayIndex={todayIndex}
                  onChange={handleEventChange}
                  onDelete={handleEventDelete}
                  onResizeStart={handleResizeStart}
                  onUpdateNightHours={handleUpdateNightHours}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Category panel */}
      <CategoryPanel
        categories={categories}
        hiddenCategoryIds={hiddenCategoryIds}
        onToggle={handleCategoryToggle}
        onAdd={handleCategoryAdd}
        onDelete={handleCategoryDelete}
      />
    </div>
  )
}
