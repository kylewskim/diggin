import { Users, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCanvasStore } from '@/stores/canvas.store'

export function CanvasModeToggle() {
  const { mode, setMode } = useCanvasStore()

  return (
    <div className="flex items-center gap-1 rounded-lg border bg-gray-50 p-1">
      <Button
        variant={mode === 'team' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setMode('team')}
        className="h-7"
      >
        <Users className="mr-1 h-3 w-3" />
        Team
      </Button>
      <Button
        variant={mode === 'personal' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setMode('personal')}
        className="h-7"
      >
        <User className="mr-1 h-3 w-3" />
        Personal
      </Button>
    </div>
  )
}

