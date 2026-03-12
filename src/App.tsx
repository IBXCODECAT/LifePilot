import { useState, useLayoutEffect, useRef } from 'react'
import Dashboard from './tabs/Dashboard'
import Scheduler from './tabs/Scheduler'
import Meals from './tabs/Meals'
import Tasks from './tabs/Tasks'
import Notes from './tabs/Notes'

type Tab = 'dashboard' | 'scheduler' | 'meals' | 'tasks' | 'notes'

const tabs: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'scheduler', label: 'Scheduler' },
  { id: 'meals', label: 'Meals' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'notes', label: 'Notes' },
]

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const tabIndex = tabs.findIndex(t => t.id === activeTab)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [indicator, setIndicator] = useState({ left: 0, width: 0 })

  useLayoutEffect(() => {
    const el = tabRefs.current[tabIndex]
    if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth })
  }, [tabIndex])

  return (
    <div className="h-screen bg-gray-900 flex flex-col">
      <header className="bg-gray-900 border-b border-gray-700 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">LifePilot</h1>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 bg-gray-800 border border-gray-700 rounded-lg hover:border-gray-500 hover:text-gray-200 transition-colors cursor-pointer">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
              <path fillRule="evenodd" d="M8 1a.75.75 0 0 1 .75.75v6.19l1.22-1.22a.75.75 0 1 1 1.06 1.06l-2.5 2.5a.75.75 0 0 1-1.06 0l-2.5-2.5a.75.75 0 1 1 1.06-1.06l1.22 1.22V1.75A.75.75 0 0 1 8 1ZM2.5 9.75A.75.75 0 0 1 3.25 9h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 2.5 9.75ZM3.25 12a.75.75 0 0 0 0 1.5h9.5a.75.75 0 0 0 0-1.5h-9.5ZM9.75 9a.75.75 0 0 0 0 1.5h.5a.75.75 0 0 0 0-1.5h-.5Z" clipRule="evenodd" />
              <path d="M8 1a.75.75 0 0 1 .75.75v6.19l1.22-1.22a.75.75 0 1 1 1.06 1.06l-2.5 2.5a.75.75 0 0 1-1.06 0l-2.5-2.5a.75.75 0 1 1 1.06-1.06l1.22 1.22V1.75A.75.75 0 0 1 8 1Z" />
            </svg>
            Import
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-400 bg-gray-800 border border-gray-700 rounded-lg hover:border-gray-500 hover:text-gray-200 transition-colors cursor-pointer">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
              <path fillRule="evenodd" d="M8 15a.75.75 0 0 1-.75-.75V8.06l-1.22 1.22a.75.75 0 0 1-1.06-1.06l2.5-2.5a.75.75 0 0 1 1.06 0l2.5 2.5a.75.75 0 1 1-1.06 1.06L8.75 8.06v6.19A.75.75 0 0 1 8 15ZM2.5 9.75A.75.75 0 0 1 3.25 9h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 2.5 9.75ZM3.25 12a.75.75 0 0 0 0 1.5h9.5a.75.75 0 0 0 0-1.5h-9.5ZM9.75 9a.75.75 0 0 0 0 1.5h.5a.75.75 0 0 0 0-1.5h-.5Z" clipRule="evenodd" />
            </svg>
            Export
          </button>
        </div>
      </header>

      <nav className="bg-gray-900 border-b border-gray-700">
        <div className="relative flex">
          {tabs.map((tab, i) => (
            <button
              key={tab.id}
              ref={el => { tabRefs.current[i] = el }}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === tab.id ? 'text-blue-400' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {/* Sliding underline */}
          <div
            className="absolute bottom-0 h-0.5 bg-blue-500 transition-all duration-200 ease-out"
            style={{ left: indicator.left, width: indicator.width }}
          />
        </div>
      </nav>

      {/* All panels stay mounted; the container slides to reveal the active one */}
      <main className="flex-1 overflow-hidden relative">
        <div
          className="flex h-full transition-transform duration-300 ease-out"
          style={{
            width: `${tabs.length * 100}%`,
            transform: `translateX(-${(tabIndex / tabs.length) * 100}%)`,
          }}
        >
          <div style={{ width: `${100 / tabs.length}%` }} className={`h-full overflow-auto ${tabIndex !== 0 ? 'pointer-events-none' : ''}`}>
            <Dashboard isActive={tabIndex === 0} />
          </div>
          <div style={{ width: `${100 / tabs.length}%` }} className={`h-full flex flex-col overflow-hidden ${tabIndex !== 1 ? 'pointer-events-none' : ''}`}>
            <Scheduler isActive={tabIndex === 1} />
          </div>
          <div style={{ width: `${100 / tabs.length}%` }} className={`h-full overflow-auto ${tabIndex !== 2 ? 'pointer-events-none' : ''}`}>
            <Meals />
          </div>
          <div style={{ width: `${100 / tabs.length}%` }} className={`h-full overflow-auto ${tabIndex !== 3 ? 'pointer-events-none' : ''}`}>
            <Tasks isActive={tabIndex === 3} />
          </div>
          <div style={{ width: `${100 / tabs.length}%` }} className={`h-full overflow-hidden ${tabIndex !== 4 ? 'pointer-events-none' : ''}`}>
            <Notes />
          </div>
        </div>
      </main>

      <footer className="bg-gray-900 border-t border-gray-700 px-6 py-2 text-center text-xs text-gray-600">
        Copyright &copy; 2026 Nathan Schmitt
      </footer>
    </div>
  )
}

export default App
