export interface Category {
  id: string
  name: string
  color: string   // key into CATEGORY_COLORS palette
}

export interface CalendarEvent {
  id: string
  day: number          // 0=Monday … 6=Sunday
  startMinute: number  // minutes from midnight
  endMinute: number
  title: string
  categoryId: string | null   // replaces `color`
}

export interface TaskItem {
  id: string
  text: string
  done: boolean
}

export interface Task {
  id: string
  name: string
  description: string
  dueDate: string   // YYYY-MM-DD
  items: TaskItem[]
  createdAt: string
}

export type DragState =
  | { type: 'idle' }
  | { type: 'creating'; day: number; anchorMinute: number; currentMinute: number }
  | { type: 'resizing-bottom'; eventId: string; currentMinute: number }
  | { type: 'resizing-top'; eventId: string; currentMinute: number }
  | { type: 'dragging-morning-bar'; currentMinute: number }
  | { type: 'dragging-evening-bar'; currentMinute: number }
  | { type: 'dragging-notify-bar'; currentMinute: number }
