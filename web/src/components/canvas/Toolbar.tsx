import { 
  MousePointer2, 
  Square, 
  Circle, 
  Minus, 
  ArrowRight, 
  Type,
  Pencil,
  StickyNote
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ToolType } from '@/types/canvas'
import { cn } from '@/lib/utils'

interface ToolbarProps {
  selectedTool: ToolType
  onToolSelect: (tool: ToolType) => void
}

export function Toolbar({ selectedTool, onToolSelect }: ToolbarProps) {
  const tools: { type: ToolType; icon: React.ReactNode; label: string }[] = [
    { type: 'select', icon: <MousePointer2 className="h-4 w-4" />, label: 'Select' },
    { type: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle' },
    { type: 'ellipse', icon: <Circle className="h-4 w-4" />, label: 'Ellipse' },
    { type: 'line', icon: <Minus className="h-4 w-4" />, label: 'Line' },
    { type: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow' },
    { type: 'text', icon: <Type className="h-4 w-4" />, label: 'Text' },
    { type: 'pen', icon: <Pencil className="h-4 w-4" />, label: 'Pen' },
    { type: 'item', icon: <StickyNote className="h-4 w-4" />, label: 'Note' },
  ]

  return (
    <div className="absolute left-4 top-1/2 -translate-y-1/2 z-10">
      <div className="flex flex-col gap-1 rounded-lg border bg-white p-2 shadow-lg">
        {tools.map((tool) => (
          <Button
            key={tool.type}
            variant="ghost"
            size="icon"
            className={cn(
              'h-10 w-10',
              selectedTool === tool.type && 'bg-blue-100 text-blue-600 hover:bg-blue-200'
            )}
            onClick={() => onToolSelect(tool.type)}
            title={tool.label}
          >
            {tool.icon}
          </Button>
        ))}
      </div>
    </div>
  )
}

