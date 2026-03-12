import { useState, useEffect } from 'react'
import type { CalendarEvent, Category, Task } from '../types'
import { CATEGORY_COLORS, DEFAULT_COLOR } from '../EventBlock'
import { getDaysLeft, getProgress, TtlBadge, ProgressBar } from './Tasks'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const
type Meal = typeof MEALS[number]
type MealPlan = Record<string, Record<Meal, string>>

// ── Widget registry ───────────────────────────────────────────────────────────

type WidgetId = 'happening-now' | 'up-next' | 'graph-of-life' | 'meals' | 'today-schedule' | 'category-chart' | 'tasks-upcoming' | 'tasks-overdue'
// 6-column grid: 2 = one-third, 3 = one-half, 6 = full width
type WidgetCols = 2 | 3 | 6

interface WidgetPlacement {
  id: WidgetId
  cols: WidgetCols
}

interface WidgetDef {
  id: WidgetId
  label: string
  description: string
  defaultCols: WidgetCols
}

const WIDGET_REGISTRY: WidgetDef[] = [
  { id: 'happening-now',  label: 'Happening Now',     description: 'Current event on your schedule',       defaultCols: 3 },
  { id: 'up-next',        label: 'Up Next',            description: 'Next upcoming event today',            defaultCols: 3 },
  { id: 'graph-of-life',  label: 'Graph of Life',      description: 'Weekly sleep / committed / free time', defaultCols: 6 },
  { id: 'meals',          label: "Today's Meals",      description: 'Breakfast, lunch, and dinner',         defaultCols: 6 },
  { id: 'today-schedule', label: "Today's Schedule",   description: "Timeline bar of today's events",       defaultCols: 3 },
  { id: 'category-chart', label: 'Time by Category',   description: "This week's hours per category",       defaultCols: 3 },
  { id: 'tasks-upcoming', label: 'Upcoming Tasks',     description: 'Next tasks by due date with progress', defaultCols: 3 },
  { id: 'tasks-overdue',  label: 'Overdue Tasks',      description: 'Tasks past their deadline',            defaultCols: 3 },
]

const DEFAULT_LAYOUT: WidgetPlacement[] = WIDGET_REGISTRY.map(w => ({ id: w.id, cols: w.defaultCols }))
const LAYOUT_KEY = 'lifepilot-dashboard-layout'

function loadLayout(): WidgetPlacement[] {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      // Support both old format (WidgetId[]) and new format (WidgetPlacement[])
      if (Array.isArray(parsed)) {
        if (typeof parsed[0] === 'string') {
          // Old format: migrate
          return (parsed as WidgetId[]).map(id => {
            const def = WIDGET_REGISTRY.find(w => w.id === id)
            return { id, cols: def?.defaultCols ?? 3 }
          })
        }
        return parsed as WidgetPlacement[]
      }
    }
  } catch {}
  return DEFAULT_LAYOUT
}

const COL_LABELS: Record<WidgetCols, string> = { 2: '1/3', 3: '1/2', 6: '1/1' }
const COL_CYCLE: WidgetCols[] = [2, 3, 6]

// ── Data loaders ──────────────────────────────────────────────────────────────

function loadEvents(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem('lifepilot-events')
    if (!raw) return []
    return JSON.parse(raw).map((ev: any) => ({ ...ev, categoryId: ev.categoryId ?? null }))
  } catch { return [] }
}

function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem('lifepilot-categories')
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function loadNightHours(): { morning: number; evening: number } {
  try {
    const raw = localStorage.getItem('lifepilot-night-hours')
    if (raw) {
      const { morning, evening } = JSON.parse(raw)
      return { morning: morning ?? 360, evening: evening ?? 1320 }
    }
  } catch {}
  return { morning: 360, evening: 1320 }
}

function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem('lifepilot-tasks')
    if (raw !== null) return JSON.parse(raw)
  } catch {}
  return []
}

function loadMeals(): MealPlan {
  try {
    const raw = localStorage.getItem('lifepilot-meals')
    if (raw) return JSON.parse(raw)
  } catch {}
  const empty: MealPlan = {}
  for (const day of DAYS) empty[day] = { Breakfast: '', Lunch: '', Dinner: '' }
  return empty
}

function getTodayIndex() {
  const d = new Date().getDay()
  return d === 0 ? 6 : d - 1
}

function getNowMinute() {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

function formatMinutes(m: number) {
  const h = Math.floor(m / 60)
  const min = m % 60
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

// ── Sub-components ────────────────────────────────────────────────────────────

function EventCard({ label, event, categories }: { label: string; event: CalendarEvent | null; categories: Category[] }) {
  const category = event ? categories.find(c => c.id === event.categoryId) : null
  const colors = category ? (CATEGORY_COLORS[category.color] ?? DEFAULT_COLOR) : DEFAULT_COLOR

  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 flex flex-col gap-2 min-h-[96px]">
      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</span>
      {event ? (
        <div className="flex items-start gap-3">
          <div className={`w-1 self-stretch rounded-full ${colors.border.replace('border-', 'bg-')}`} />
          <div>
            <p className="text-gray-100 font-medium leading-tight">{event.title || '(no title)'}</p>
            <p className="text-gray-400 text-xs mt-0.5">
              {formatMinutes(event.startMinute)}–{formatMinutes(event.endMinute)}
              {category && <span className="ml-2 text-gray-500">{category.name}</span>}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-gray-600 text-sm italic">Nothing scheduled</p>
      )}
    </div>
  )
}

function MealCard({ meal, value }: { meal: string; value: string }) {
  const mealIcons: Record<string, string> = { Breakfast: '🌅', Lunch: '☀️', Dinner: '🌙' }
  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 flex-1">
      <div className="flex items-center gap-1.5 mb-2">
        <span className="text-base leading-none">{mealIcons[meal]}</span>
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{meal}</span>
      </div>
      <p className={`text-sm leading-snug ${value ? 'text-gray-200' : 'text-gray-600 italic'}`}>
        {value || 'Not planned'}
      </p>
    </div>
  )
}

function CategoryChart({ events, categories }: { events: CalendarEvent[]; categories: Category[] }) {
  const totals: Record<string, number> = {}
  let uncategorized = 0
  for (const ev of events) {
    const dur = ev.endMinute - ev.startMinute
    if (ev.categoryId) {
      totals[ev.categoryId] = (totals[ev.categoryId] ?? 0) + dur
    } else {
      uncategorized += dur
    }
  }

  type Row = { label: string; minutes: number; colorClass: string }
  const rows: Row[] = categories
    .filter(c => totals[c.id])
    .map(c => ({
      label: c.name,
      minutes: totals[c.id],
      colorClass: (CATEGORY_COLORS[c.color] ?? DEFAULT_COLOR).swatch,
    }))
    .sort((a, b) => b.minutes - a.minutes)

  if (uncategorized > 0) {
    rows.push({ label: 'Uncategorized', minutes: uncategorized, colorClass: DEFAULT_COLOR.swatch })
  }

  const max = rows[0]?.minutes ?? 1

  if (rows.length === 0) {
    return <p className="text-gray-600 text-sm italic">No events this week yet.</p>
  }

  return (
    <div className="flex flex-col gap-2.5">
      {rows.map(row => (
        <div key={row.label} className="flex items-center gap-3">
          <div className="w-24 shrink-0 text-right text-xs text-gray-400 truncate">{row.label}</div>
          <div className="flex-1 h-5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${row.colorClass} transition-all duration-500`}
              style={{ width: `${(row.minutes / max) * 100}%` }}
            />
          </div>
          <div className="w-12 shrink-0 text-xs text-gray-400 tabular-nums">{formatDuration(row.minutes)}</div>
        </div>
      ))}
    </div>
  )
}

function TodayTimeline({ events, categories, nowMinute, todayIndex }: {
  events: CalendarEvent[]
  categories: Category[]
  nowMinute: number
  todayIndex: number
}) {
  const todayEvents = events
    .filter(ev => ev.day === todayIndex)
    .sort((a, b) => a.startMinute - b.startMinute)

  if (todayEvents.length === 0) {
    return <p className="text-gray-600 text-sm italic">No events today.</p>
  }

  const dayStart = 0
  const dayEnd = 24 * 60
  const span = dayEnd - dayStart

  return (
    <div className="relative h-8 bg-gray-700 rounded-full overflow-hidden">
      {todayEvents.map(ev => {
        const category = categories.find(c => c.id === ev.categoryId)
        const colorClass = (category ? (CATEGORY_COLORS[category.color] ?? DEFAULT_COLOR) : DEFAULT_COLOR).swatch
        const left = ((ev.startMinute - dayStart) / span) * 100
        const width = ((ev.endMinute - ev.startMinute) / span) * 100
        return (
          <div
            key={ev.id}
            className={`absolute top-0 h-full ${colorClass} opacity-80`}
            style={{ left: `${left}%`, width: `${Math.max(width, 0.5)}%` }}
            title={`${ev.title || '(no title)'} ${formatMinutes(ev.startMinute)}–${formatMinutes(ev.endMinute)}`}
          />
        )
      })}
      {nowMinute >= dayStart && nowMinute <= dayEnd && (
        <div
          className="absolute top-0 h-full w-0.5 bg-red-400 z-10"
          style={{ left: `${((nowMinute - dayStart) / span) * 100}%` }}
        />
      )}
    </div>
  )
}

function GraphOfLife({ events, morningMinute, eveningMinute }: {
  events: CalendarEvent[]
  morningMinute: number
  eveningMinute: number
}) {
  const WEEK_MINUTES = 7 * 24 * 60
  const sleepPerDay = morningMinute + (24 * 60 - eveningMinute)
  const totalSleep = sleepPerDay * 7

  let committed = 0
  for (const ev of events) {
    const start = Math.max(ev.startMinute, morningMinute)
    const end = Math.min(ev.endMinute, eveningMinute)
    if (end > start) committed += end - start
  }

  const uncommitted = WEEK_MINUTES - totalSleep - committed
  const sleepPct  = (totalSleep  / WEEK_MINUTES) * 100
  const commitPct = (committed   / WEEK_MINUTES) * 100
  const freeePct  = (uncommitted / WEEK_MINUTES) * 100

  const r = 70
  const cx = 90
  const cy = 90
  const circumference = 2 * Math.PI * r

  function arc(startPct: number, pct: number) {
    const offset = circumference - (startPct / 100) * circumference
    const dash = (pct / 100) * circumference
    return { strokeDasharray: `${dash} ${circumference - dash}`, strokeDashoffset: offset }
  }

  const segments = [
    { label: 'Asleep',      pct: sleepPct,  color: '#4338ca', minutes: totalSleep  },
    { label: 'Committed',   pct: commitPct, color: '#3b82f6', minutes: committed   },
    { label: 'Uncommitted', pct: freeePct,  color: '#374151', minutes: uncommitted },
  ]

  let cumulative = 0
  const arcs = segments.map(seg => {
    const result = { ...seg, startPct: cumulative }
    cumulative += seg.pct
    return result
  })

  return (
    <div className="flex items-center gap-8">
      <svg width="180" height="180" className="shrink-0">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1f2937" strokeWidth="22" />
        {arcs.map(seg => (
          <circle
            key={seg.label}
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth="22"
            strokeLinecap="butt"
            style={arc(seg.startPct, seg.pct)}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        ))}
        <text x={cx} y={cy - 8} textAnchor="middle" fill="#f9fafb" fontSize="13" fontWeight="600">168h</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="#6b7280" fontSize="10">per week</text>
      </svg>

      <div className="flex flex-col gap-4 flex-1">
        {arcs.map(seg => (
          <div key={seg.label} className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-gray-300 font-medium">{seg.label}</span>
                <span className="text-xs text-gray-500 tabular-nums">{formatDuration(seg.minutes)}</span>
              </div>
              <div className="mt-1 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                />
              </div>
              <div className="text-[11px] text-gray-600 mt-0.5">{seg.pct.toFixed(1)}% of the week</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function Dashboard({ isActive }: { isActive: boolean }) {
  const [nowMinute, setNowMinute] = useState(getNowMinute)
  const todayIndex = getTodayIndex()
  const todayName = DAYS[todayIndex]

  const events = loadEvents()
  const categories = loadCategories()
  const meals = loadMeals()
  const { morning: morningMinute, evening: eveningMinute } = loadNightHours()
  const tasks = loadTasks()

  const [layout, setLayout] = useState<WidgetPlacement[]>(loadLayout)
  const [flyoutOpen, setFlyoutOpen] = useState(false)
  const [animKey, setAnimKey] = useState(0)
  const [dragOver, setDragOver] = useState<WidgetId | '__end__' | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNowMinute(getNowMinute()), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    if (isActive) setAnimKey(k => k + 1)
  }, [isActive])

  useEffect(() => {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
  }, [layout])

  const todayEvents = events.filter(ev => ev.day === todayIndex)
  const currentEvent = todayEvents.find(ev => ev.startMinute <= nowMinute && ev.endMinute > nowMinute) ?? null
  const upNextEvent = todayEvents
    .filter(ev => ev.startMinute > nowMinute)
    .sort((a, b) => a.startMinute - b.startMinute)[0] ?? null

  const todayMeals = meals[todayName] ?? { Breakfast: '', Lunch: '', Dinner: '' }

  const activeIds = layout.map(p => p.id)

  function setWidgetCols(id: WidgetId, cols: WidgetCols) {
    setLayout(prev => prev.map(p => p.id === id ? { ...p, cols } : p))
  }

  function toggleWidget(id: WidgetId) {
    if (activeIds.includes(id)) {
      setLayout(prev => prev.filter(p => p.id !== id))
    } else {
      const def = WIDGET_REGISTRY.find(w => w.id === id)!
      setLayout(prev => [...prev, { id, cols: def.defaultCols }])
    }
  }

  function handleDrop(targetId: WidgetId | '__end__', e: React.DragEvent) {
    e.preventDefault()
    const source = e.dataTransfer.getData('source')
    const widgetId = e.dataTransfer.getData('widgetId') as WidgetId
    setDragOver(null)

    if (source === 'flyout') {
      if (activeIds.includes(widgetId)) return
      const def = WIDGET_REGISTRY.find(w => w.id === widgetId)!
      const placement: WidgetPlacement = { id: widgetId, cols: def.defaultCols }
      setLayout(prev => {
        if (targetId === '__end__') return [...prev, placement]
        const idx = prev.findIndex(p => p.id === targetId)
        const next = [...prev]
        next.splice(idx, 0, placement)
        return next
      })
    } else if (source === 'dashboard') {
      if (widgetId === targetId) return
      setLayout(prev => {
        const item = prev.find(p => p.id === widgetId)!
        const without = prev.filter(p => p.id !== widgetId)
        if (targetId === '__end__') return [...without, item]
        const idx = without.findIndex(p => p.id === targetId)
        without.splice(idx, 0, item)
        return without
      })
    }
  }

  function renderWidget(id: WidgetId) {
    switch (id) {
      case 'happening-now':
        return <EventCard label="Happening Now" event={currentEvent} categories={categories} />
      case 'up-next':
        return <EventCard label="Up Next" event={upNextEvent} categories={categories} />
      case 'graph-of-life':
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-5 h-full">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-4">Graph of Life</h3>
            <GraphOfLife events={events} morningMinute={morningMinute} eveningMinute={eveningMinute} />
          </div>
        )
      case 'meals':
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 h-full">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Today's Meals</h3>
            <div className="flex gap-3">
              {MEALS.map(meal => (
                <MealCard key={meal} meal={meal} value={todayMeals[meal]} />
              ))}
            </div>
          </div>
        )
      case 'today-schedule':
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 h-full">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Today's Schedule</h3>
            <TodayTimeline events={events} categories={categories} nowMinute={nowMinute} todayIndex={todayIndex} />
            <div className="flex justify-between text-[10px] text-gray-600 mt-1.5 px-0.5">
              <span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>12am</span>
            </div>
          </div>
        )
      case 'category-chart':
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 h-full">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">This Week by Category</h3>
            <CategoryChart events={events} categories={categories} />
          </div>
        )
      case 'tasks-upcoming': {
        const upcoming = tasks
          .filter(t => !(getProgress(t.items) === 100 && t.items.length > 0))
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
          .slice(0, 5)
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 h-full flex flex-col gap-3">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Upcoming Tasks</h3>
            {upcoming.length === 0 ? (
              <p className="text-gray-600 text-sm italic">All caught up!</p>
            ) : (
              <div className="flex flex-col gap-3">
                {upcoming.map(t => {
                  const progress = getProgress(t.items)
                  return (
                    <div key={t.id} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-gray-200 font-medium truncate">{t.name}</span>
                        <TtlBadge dueDate={t.dueDate} />
                      </div>
                      <ProgressBar progress={progress} hasItems={t.items.length > 0} />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      }
      case 'tasks-overdue': {
        const overdue = tasks
          .filter(t => getDaysLeft(t.dueDate) < 0 && !(getProgress(t.items) === 100 && t.items.length > 0))
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        return (
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-4 h-full flex flex-col gap-3">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Overdue Tasks</h3>
            {overdue.length === 0 ? (
              <p className="text-gray-600 text-sm italic">Nothing overdue.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {overdue.map(t => {
                  const progress = getProgress(t.items)
                  return (
                    <div key={t.id} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-gray-200 font-medium truncate">{t.name}</span>
                        <TtlBadge dueDate={t.dueDate} />
                      </div>
                      <ProgressBar progress={progress} hasItems={t.items.length > 0} />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      }
    }
  }

  return (
    <div className="p-6 h-full overflow-auto">
      <div className="flex flex-col gap-5">

        {/* Header */}
        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-3">
            <h2 className="text-xl font-bold text-gray-100">Dashboard</h2>
            <span className="text-sm text-gray-500">{todayName} · {formatMinutes(nowMinute)}</span>
          </div>
          <button
            onClick={() => setFlyoutOpen(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 bg-gray-800 border border-gray-700 rounded-lg hover:border-gray-500 hover:text-gray-200 transition-colors cursor-pointer"
          >
            ☰ Customize
          </button>
        </div>

        {/* Widget grid — 6-column base */}
        <div className="grid grid-cols-6 gap-4">
          {layout.map((placement, index) => (
            <div
              key={`${placement.id}-${animKey}`}
              draggable
              onDragStart={e => {
                e.dataTransfer.setData('source', 'dashboard')
                e.dataTransfer.setData('widgetId', placement.id)
              }}
              onDragOver={e => { e.preventDefault(); setDragOver(placement.id) }}
              onDragLeave={() => setDragOver(null)}
              onDrop={e => handleDrop(placement.id, e)}
              className="group/widget relative cursor-grab active:cursor-grabbing"
              style={{
                gridColumn: `span ${placement.cols}`,
                animation: 'dash-fade-up 0.35s ease-out forwards',
                animationDelay: `${index * 55}ms`,
                opacity: 0,
                borderTop: dragOver === placement.id ? '2px solid #3b82f6' : '2px solid transparent',
              }}
            >
              <button
                className="absolute top-3 right-3 z-10 w-5 h-5 flex items-center justify-center text-gray-500 bg-gray-700 rounded-full opacity-0 group-hover/widget:opacity-100 hover:bg-gray-600 hover:text-gray-200 transition-all cursor-pointer"
                onClick={() => setLayout(prev => prev.filter(p => p.id !== placement.id))}
                title="Remove widget"
              >
                ×
              </button>
              {renderWidget(placement.id)}
            </div>
          ))}

          {/* End drop zone */}
          <div
            className={`col-span-6 h-8 rounded-lg border-2 border-dashed transition-colors ${
              dragOver === '__end__' ? 'border-blue-500 bg-blue-900/10' : 'border-transparent'
            }`}
            onDragOver={e => { e.preventDefault(); setDragOver('__end__') }}
            onDragLeave={() => setDragOver(null)}
            onDrop={e => handleDrop('__end__', e)}
          />
        </div>
      </div>

      {/* Flyout panel */}
      <div
        className="fixed top-0 left-0 h-full w-72 bg-gray-900 border-r border-gray-700 z-50 shadow-2xl flex flex-col transition-transform duration-300"
        style={{ transform: flyoutOpen ? 'translateX(0)' : 'translateX(-100%)' }}
      >
        {/* Flyout header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
          <span className="font-semibold text-gray-200 text-sm">Widgets</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLayout(DEFAULT_LAYOUT)}
              className="text-[11px] text-gray-500 hover:text-gray-300 transition-colors cursor-pointer px-1.5 py-0.5 rounded border border-gray-700 hover:border-gray-500"
              title="Reset to default layout"
            >
              Reset
            </button>
            <button
              onClick={() => setFlyoutOpen(false)}
              className="text-gray-500 hover:text-gray-200 transition-colors cursor-pointer text-lg leading-none"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Widget list */}
        <div className="flex flex-col gap-2 p-3 overflow-y-auto flex-1">
          {WIDGET_REGISTRY.map(w => {
            const active = activeIds.includes(w.id)
            const placement = layout.find(p => p.id === w.id)
            return (
              <div
                key={w.id}
                className={`rounded-lg border transition-all ${
                  active
                    ? 'border-blue-500/50 bg-blue-900/20'
                    : 'border-gray-700 bg-gray-800 hover:border-gray-500'
                }`}
              >
                {/* Toggle row */}
                <div
                  draggable={!active}
                  onDragStart={e => {
                    e.dataTransfer.setData('source', 'flyout')
                    e.dataTransfer.setData('widgetId', w.id)
                  }}
                  onClick={() => toggleWidget(w.id)}
                  className="p-3 cursor-pointer select-none"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-200">{w.label}</span>
                    {active
                      ? <span className="text-[10px] text-blue-400">active</span>
                      : <span className="text-[10px] text-gray-600">click to add</span>
                    }
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{w.description}</p>
                </div>

                {/* Width controls — only shown when active */}
                {active && placement && (
                  <div className="px-3 pb-3 flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                    <span className="text-[10px] text-gray-600 mr-1">Width:</span>
                    {COL_CYCLE.map(c => (
                      <button
                        key={c}
                        onClick={() => setWidgetCols(w.id, c)}
                        className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                          placement.cols === c
                            ? 'border-blue-500 bg-blue-900/40 text-blue-300'
                            : 'border-gray-700 text-gray-500 hover:border-gray-500 hover:text-gray-300'
                        }`}
                      >
                        {COL_LABELS[c]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Backdrop */}
      {flyoutOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setFlyoutOpen(false)} />
      )}
    </div>
  )
}
