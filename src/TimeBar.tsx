interface TimeBarProps {
  label: string
  color: string   // CSS color value e.g. '#ef4444'
  top: number
  draggable?: boolean
  labelBelow?: boolean
  onMouseDown?: (e: React.MouseEvent) => void
}

export default function TimeBar({ label, color, top, draggable, labelBelow, onMouseDown }: TimeBarProps) {
  return (
    <div
      className={draggable ? 'absolute left-0 right-0 cursor-ns-resize' : 'absolute left-0 right-0 pointer-events-none'}
      style={{ top: draggable ? top - 5 : top, height: draggable ? 10 : 1, zIndex: draggable ? 25 : 20 }}
      onMouseDown={onMouseDown}
    >
      {/* Label floats above or below the line portion (starts after the 64px time column) */}
      {label && (
        <div className="absolute left-16 pointer-events-none" style={labelBelow ? { top: '100%', paddingTop: 2 } : { bottom: '100%', paddingBottom: 2 }}>
          <span className="text-[10px] font-medium select-none leading-none" style={{ color }}>{label}</span>
        </div>
      )}
      {/* Line with dot */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center">
        <div className="w-16 flex justify-end pr-1 shrink-0">
          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
        </div>
        <div className="flex-1 h-px" style={{ backgroundColor: color }} />
      </div>
    </div>
  )
}
