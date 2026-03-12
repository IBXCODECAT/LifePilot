import { useState, useRef, useEffect } from 'react'
import type { Task, TaskItem } from '../types'

// ── Storage & defaults ────────────────────────────────────────────────────────

const STORAGE_KEY = 'lifepilot-tasks'

function makeDefaultTask(): Task {
  const due = new Date()
  due.setDate(due.getDate() + 30)
  return {
    id: 'welcome-task',
    name: 'Welcome to Tasks!',
    description: 'Create tasks with deadlines, break them into steps, and track your progress.',
    dueDate: due.toISOString().slice(0, 10),
    items: [
      { id: 'w1', text: 'Create your first task using "+ New Task"', done: false },
      { id: 'w2', text: 'Add checklist items to break it into steps', done: false },
      { id: 'w3', text: 'Check off items as you complete them', done: false },
      { id: 'w4', text: 'Watch the progress bar fill up', done: false },
    ],
    createdAt: new Date().toISOString(),
  }
}

function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    // null = never saved → seed default. '[]' = user cleared → stay empty.
    if (raw !== null) return JSON.parse(raw)
  } catch {}
  return [makeDefaultTask()]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function getDaysLeft(dueDate: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueDate + 'T00:00:00')
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export function getProgress(items: TaskItem[]): number {
  if (items.length === 0) return 0
  return Math.round((items.filter(i => i.done).length / items.length) * 100)
}

function defaultDueDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
}

// ── TTL badge ─────────────────────────────────────────────────────────────────

export function TtlBadge({ dueDate }: { dueDate: string }) {
  const days = getDaysLeft(dueDate)
  let label: string
  let cls: string

  if (days < 0) {
    label = `${Math.abs(days)}d overdue`
    cls = 'bg-red-900/40 text-red-400 border-red-700/50'
  } else if (days === 0) {
    label = 'Due today'
    cls = 'bg-orange-900/40 text-orange-400 border-orange-700/50'
  } else if (days === 1) {
    label = 'Due tomorrow'
    cls = 'bg-orange-900/30 text-orange-300 border-orange-700/40'
  } else if (days <= 7) {
    label = `${days}d left`
    cls = 'bg-yellow-900/30 text-yellow-400 border-yellow-700/40'
  } else {
    label = `${days}d left`
    cls = 'bg-green-900/30 text-green-400 border-green-700/40'
  }

  return (
    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${cls}`}>
      {label}
    </span>
  )
}

// ── Progress bar ──────────────────────────────────────────────────────────────

export function ProgressBar({ progress, hasItems }: { progress: number; hasItems: boolean }) {
  const barColor =
    progress === 100 ? 'bg-green-500' :
    progress >= 50   ? 'bg-blue-500'  :
    progress > 0     ? 'bg-blue-600'  : 'bg-gray-600'

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <span className="text-[11px] text-gray-500 tabular-nums w-8 text-right shrink-0">
        {hasItems ? `${progress}%` : '—'}
      </span>
    </div>
  )
}

// ── Task card ─────────────────────────────────────────────────────────────────

const BURST_PARTICLES: { tx: string; ty: string; size: number; delay: number; color: string }[] = [
  { tx: '-62px', ty: '-36px', size: 8,  delay: 0,  color: '#4ade80' },
  { tx: '-20px', ty: '-68px', size: 6,  delay: 40, color: '#86efac' },
  { tx: '28px',  ty: '-66px', size: 9,  delay: 0,  color: '#22c55e' },
  { tx: '65px',  ty: '-38px', size: 6,  delay: 60, color: '#4ade80' },
  { tx: '72px',  ty: '14px',  size: 8,  delay: 20, color: '#bbf7d0' },
  { tx: '58px',  ty: '58px',  size: 6,  delay: 0,  color: '#86efac' },
  { tx: '14px',  ty: '74px',  size: 9,  delay: 50, color: '#22c55e' },
  { tx: '-36px', ty: '64px',  size: 6,  delay: 30, color: '#4ade80' },
  { tx: '-68px', ty: '28px',  size: 8,  delay: 10, color: '#bbf7d0' },
  { tx: '-68px', ty: '-24px', size: 6,  delay: 40, color: '#86efac' },
  { tx: '42px',  ty: '-60px', size: 5,  delay: 20, color: '#22c55e' },
  { tx: '-44px', ty: '-56px', size: 5,  delay: 60, color: '#4ade80' },
]

function TaskCard({ task, onChange, onDelete }: {
  task: Task
  onChange: (t: Task) => void
  onDelete: (id: string) => void
}) {
  const [addingItem, setAddingItem] = useState(false)
  const [newItemText, setNewItemText] = useState('')
  const [completing, setCompleting] = useState(false)
  const newItemRef = useRef<HTMLInputElement>(null)
  const progress = getProgress(task.items)
  const done = progress === 100 && task.items.length > 0

  useEffect(() => {
    if (addingItem) newItemRef.current?.focus()
  }, [addingItem])

  function handleComplete() {
    setCompleting(true)
    setTimeout(() => onDelete(task.id), 720)
  }

  function toggleItem(id: string) {
    onChange({ ...task, items: task.items.map(i => i.id === id ? { ...i, done: !i.done } : i) })
  }

  function deleteItem(id: string) {
    onChange({ ...task, items: task.items.filter(i => i.id !== id) })
  }

  function commitNewItem() {
    const text = newItemText.trim()
    if (!text) { setAddingItem(false); return }
    onChange({ ...task, items: [...task.items, { id: crypto.randomUUID(), text, done: false }] })
    setNewItemText('')
  }

  return (
    <div
      className={`relative bg-gray-800 rounded-xl border p-4 flex flex-col gap-3 overflow-visible ${
        completing ? '' : `transition-colors ${done ? 'border-green-700/40' : 'border-gray-700'}`
      }`}
      style={completing ? { animation: 'task-complete-card 0.72s ease-out forwards' } : undefined}
    >
      {/* Burst particles */}
      {completing && BURST_PARTICLES.map((p, i) => (
        <div
          key={i}
          className="absolute rounded-full pointer-events-none z-20"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            top: '50%',
            left: '50%',
            marginTop: -p.size / 2,
            marginLeft: -p.size / 2,
            animation: `task-complete-particle 0.65s ease-out ${p.delay}ms forwards`,
            ['--tx' as string]: p.tx,
            ['--ty' as string]: p.ty,
          }}
        />
      ))}

      {/* Checkmark overlay */}
      {completing && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 rounded-xl"
          style={{ animation: 'task-complete-check 0.72s ease-out forwards' }}
        >
          <span
            className="text-green-400 text-6xl font-black select-none"
            style={{ textShadow: '0 0 32px rgba(34,197,94,0.9), 0 0 64px rgba(34,197,94,0.4)' }}
          >
            ✓
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`font-semibold text-gray-100 leading-tight ${done ? 'line-through text-gray-500' : ''}`}>
            {task.name}
          </span>
          <TtlBadge dueDate={task.dueDate} />
        </div>
        {!completing && (
          <button
            onClick={() => onDelete(task.id)}
            className="text-gray-600 hover:text-red-400 transition-colors shrink-0 cursor-pointer mt-0.5"
            title="Delete task"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
              <path fillRule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.075l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 0 1-1.498-.075l.275-5.5A.75.75 0 0 1 9.95 6Z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>

      {/* Description */}
      {task.description && (
        <p className="text-sm text-gray-400 leading-relaxed">{task.description}</p>
      )}

      {/* Progress bar */}
      <ProgressBar progress={progress} hasItems={task.items.length > 0} />

      {/* Checklist */}
      {(task.items.length > 0 || addingItem) && (
        <div className="flex flex-col gap-1.5">
          {task.items.map(item => (
            <div key={item.id} className="flex items-center gap-2 group/item">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => toggleItem(item.id)}
                className="w-4 h-4 rounded accent-blue-500 shrink-0 cursor-pointer"
              />
              <span className={`text-sm flex-1 leading-snug ${item.done ? 'line-through text-gray-600' : 'text-gray-300'}`}>
                {item.text}
              </span>
              <button
                onClick={() => deleteItem(item.id)}
                className="opacity-0 group-hover/item:opacity-100 text-gray-600 hover:text-red-400 transition-all cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}

          {addingItem && (
            <div className="flex items-center gap-2 mt-0.5">
              <div className="w-4 h-4 shrink-0" />
              <input
                ref={newItemRef}
                value={newItemText}
                onChange={e => setNewItemText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); commitNewItem() }
                  if (e.key === 'Escape') { setAddingItem(false); setNewItemText('') }
                }}
                onBlur={() => { commitNewItem(); setAddingItem(false) }}
                placeholder="Item text…"
                className="flex-1 bg-gray-700 text-sm text-gray-200 placeholder-gray-600 rounded px-2 py-0.5 outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* Footer: add item + done button */}
      {!completing && (
        <div className="flex items-center justify-between gap-3 pt-1">
          {!addingItem ? (
            <button
              onClick={() => setAddingItem(true)}
              className="text-xs text-gray-600 hover:text-gray-400 transition-colors cursor-pointer"
            >
              + Add item
            </button>
          ) : <div />}

          <button
            onClick={handleComplete}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition-all
              bg-green-900/25 border border-green-800/50 text-green-500
              hover:bg-green-800/40 hover:border-green-600/70 hover:text-green-300
              hover:shadow-[0_0_16px_rgba(34,197,94,0.2)]
              active:scale-95"
          >
            <span>✓</span>
            <span>It's Done!</span>
          </button>
        </div>
      )}
    </div>
  )
}

// ── New task form ─────────────────────────────────────────────────────────────

function NewTaskForm({ onSave, onCancel }: {
  onSave: (t: Task) => void
  onCancel: () => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(defaultDueDate)
  const [items, setItems] = useState<TaskItem[]>([])
  const [newItemText, setNewItemText] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const newItemRef = useRef<HTMLInputElement>(null)

  useEffect(() => { nameRef.current?.focus() }, [])

  function addItem() {
    const text = newItemText.trim()
    if (!text) return
    setItems(prev => [...prev, { id: crypto.randomUUID(), text, done: false }])
    setNewItemText('')
    newItemRef.current?.focus()
  }

  function removeItem(id: string) {
    setItems(prev => prev.filter(i => i.id !== id))
  }

  function handleSubmit(e: React.SyntheticEvent) {
    e.preventDefault()
    if (!name.trim() || !dueDate) return
    onSave({
      id: crypto.randomUUID(),
      name: name.trim(),
      description: description.trim(),
      dueDate,
      items,
      createdAt: new Date().toISOString(),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-gray-800 rounded-xl border border-gray-600 p-5 flex flex-col gap-4">
      <h3 className="text-sm font-semibold text-gray-200">New Task</h3>

      <div className="flex gap-3">
        <div className="flex-1 flex flex-col gap-1">
          <label className="text-xs text-gray-500">Name <span className="text-red-500">*</span></label>
          <input
            ref={nameRef}
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Task name…"
            required
            className="bg-gray-700 text-sm text-gray-100 placeholder-gray-600 rounded-lg px-3 py-2 outline-none border border-gray-600 focus:border-blue-500 transition-colors"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500">Due date <span className="text-red-500">*</span></label>
          <input
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
            required
            className="bg-gray-700 text-sm text-gray-100 rounded-lg px-3 py-2 outline-none border border-gray-600 focus:border-blue-500 transition-colors [color-scheme:dark]"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500">Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Optional notes…"
          rows={2}
          className="bg-gray-700 text-sm text-gray-100 placeholder-gray-600 rounded-lg px-3 py-2 outline-none border border-gray-600 focus:border-blue-500 transition-colors resize-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs text-gray-500">Checklist items</label>
        {items.length > 0 && (
          <div className="flex flex-col gap-1.5 mb-1">
            {items.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2 group/formitem">
                <span className="text-gray-600 text-xs w-4 text-right shrink-0">{idx + 1}.</span>
                <span className="text-sm text-gray-300 flex-1">{item.text}</span>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="opacity-0 group-hover/formitem:opacity-100 text-gray-600 hover:text-red-400 transition-all cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            ref={newItemRef}
            value={newItemText}
            onChange={e => setNewItemText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addItem() } }}
            placeholder="Add a checklist item…"
            className="flex-1 bg-gray-700 text-sm text-gray-100 placeholder-gray-600 rounded-lg px-3 py-1.5 outline-none border border-gray-600 focus:border-blue-500 transition-colors"
          />
          <button
            type="button"
            onClick={addItem}
            className="px-3 py-1.5 text-xs text-gray-400 bg-gray-700 border border-gray-600 rounded-lg hover:border-gray-500 hover:text-gray-200 transition-colors cursor-pointer"
          >
            + Add
          </button>
        </div>
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors cursor-pointer"
        >
          Create Task
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function Tasks({ isActive }: { isActive: boolean }) {
  const [tasks, setTasks] = useState<Task[]>(loadTasks)
  const [creating, setCreating] = useState(false)
  const [animKey, setAnimKey] = useState(0)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    if (isActive) setAnimKey(k => k + 1)
  }, [isActive])

  function handleSave(task: Task) {
    setTasks(prev => [...prev, task])
    setCreating(false)
  }

  function handleChange(updated: Task) {
    setTasks(prev => prev.map(t => t.id === updated.id ? updated : t))
  }

  function handleDelete(id: string) {
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  const sorted = [...tasks].sort((a, b) => {
    const doneA = getProgress(a.items) === 100 && a.items.length > 0
    const doneB = getProgress(b.items) === 100 && b.items.length > 0
    if (doneA !== doneB) return doneA ? 1 : -1
    return a.dueDate.localeCompare(b.dueDate)
  })

  return (
    <div className="p-6 h-full overflow-auto">
      <div className="flex flex-col gap-5 max-w-2xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-100">Tasks</h2>
          {!creating && (
            <button
              onClick={() => setCreating(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 bg-gray-800 border border-gray-700 rounded-lg hover:border-gray-500 hover:text-gray-200 transition-colors cursor-pointer"
            >
              + New Task
            </button>
          )}
        </div>

        {/* Creation form */}
        {creating && (
          <div
            style={{
              animation: 'dash-fade-up 0.25s ease-out forwards',
              opacity: 0,
            }}
          >
            <NewTaskForm onSave={handleSave} onCancel={() => setCreating(false)} />
          </div>
        )}

        {/* Task list */}
        {sorted.length === 0 && !creating ? (
          <div className="text-center py-16">
            <p className="text-gray-600 text-sm">No tasks yet.</p>
            <button
              onClick={() => setCreating(true)}
              className="mt-3 text-sm text-blue-500 hover:text-blue-400 transition-colors cursor-pointer"
            >
              Create your first task
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sorted.map((task, index) => (
              <div
                key={`${task.id}-${animKey}`}
                style={animKey > 0 ? {
                  animation: 'dash-fade-up 0.35s ease-out forwards',
                  animationDelay: `${index * 60}ms`,
                  opacity: 0,
                } : undefined}
              >
                <TaskCard task={task} onChange={handleChange} onDelete={handleDelete} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
