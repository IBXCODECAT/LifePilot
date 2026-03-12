import { useState } from 'react'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const
type Meal = typeof MEALS[number]

type MealPlan = Record<string, Record<Meal, string>>

const STORAGE_KEY = 'lifepilot-meals'

function loadMeals(): MealPlan {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  const empty: MealPlan = {}
  for (const day of DAYS) {
    empty[day] = { Breakfast: '', Lunch: '', Dinner: '' }
  }
  return empty
}

function saveMeals(plan: MealPlan) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
}

function Cell({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value)

  function handleBlur() {
    if (draft !== value) onChange(draft)
  }

  // Keep draft in sync if value changes externally (e.g. clear)
  if (draft !== value && document.activeElement?.tagName !== 'TEXTAREA') {
    setDraft(value)
  }

  return (
    <textarea
      className="w-full h-full bg-transparent text-gray-200 text-sm px-3 py-2 outline-none resize-none placeholder-gray-600 leading-snug"
      placeholder="—"
      value={draft}
      rows={2}
      onChange={e => setDraft(e.target.value)}
      onBlur={handleBlur}
    />
  )
}

export default function Meals() {
  const [plan, setPlan] = useState<MealPlan>(loadMeals)

  function handleChange(day: string, meal: Meal, value: string) {
    setPlan(prev => {
      const next = { ...prev, [day]: { ...prev[day], [meal]: value } }
      saveMeals(next)
      return next
    })
  }

  function handleClearDay(day: string) {
    setPlan(prev => {
      const next = { ...prev, [day]: { Breakfast: '', Lunch: '', Dinner: '' } }
      saveMeals(next)
      return next
    })
  }

  return (
    <div className="p-6 h-full overflow-auto">
      <h2 className="text-xl font-bold text-gray-100 mb-4">Meal Planner</h2>
      <div className="rounded-lg border border-gray-700 overflow-hidden">
        {/* Header row */}
        <div className="grid grid-cols-[140px_repeat(3,1fr)] bg-gray-800 border-b border-gray-700">
          <div className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide" />
          {MEALS.map(meal => (
            <div key={meal} className="px-4 py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wide border-l border-gray-700">
              {meal}
            </div>
          ))}
        </div>

        {/* Day rows */}
        {DAYS.map((day, i) => {
          const isWeekend = i >= 5
          return (
            <div
              key={day}
              className={`grid grid-cols-[140px_repeat(3,1fr)] border-b border-gray-700 last:border-b-0 group ${isWeekend ? 'bg-gray-800/30' : ''}`}
            >
              {/* Day label */}
              <div className="flex items-start justify-between px-4 py-3 border-r border-gray-700">
                <span className={`text-sm font-semibold ${isWeekend ? 'text-gray-400' : 'text-gray-300'}`}>
                  {day}
                </span>
                <button
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-600 hover:text-red-400 text-xs mt-0.5"
                  title={`Clear ${day}`}
                  onClick={() => handleClearDay(day)}
                >
                  ×
                </button>
              </div>

              {/* Meal cells */}
              {MEALS.map(meal => (
                <div key={meal} className="border-l border-gray-700 min-h-[56px]">
                  <Cell
                    value={plan[day]?.[meal] ?? ''}
                    onChange={v => handleChange(day, meal, v)}
                  />
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
