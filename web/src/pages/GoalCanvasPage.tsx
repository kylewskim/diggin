import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Home, Menu, PanelRightOpen, PanelRightClose } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ExcalidrawCanvas } from '@/components/canvas/ExcalidrawCanvas'
import { InsightList } from '@/components/InsightList'
import { ClusterDialog } from '@/components/ClusterDialog'
import { useCanvasStore } from '@/stores/canvas.store'
import { GoalsService } from '@/services/goals.service'
import { ItemsService } from '@/services/items.service'
import { CanvasService } from '@/services/canvas.service'
import type { Goal, Item } from '@/types'

export function GoalCanvasPage() {
  const { goalId } = useParams<{ goalId: string }>()
  const navigate = useNavigate()
  const { splitView, toggleSplitView, mode, setMode } = useCanvasStore()
  const [goal, setGoal] = useState<Goal | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [clusterPreview, setClusterPreview] = useState<any>(null)

  console.log('GoalCanvasPage - splitView:', splitView)

  useEffect(() => {
    if (!goalId) return

    // Subscribe to goal
    const unsubscribeGoal = GoalsService.subscribeToGoal(goalId, (goal) => {
      setGoal(goal)
      setLoading(false)
    })

    // Subscribe to items
    const unsubscribeItems = ItemsService.subscribeToItems(goalId, (items) => {
      setItems(items)
    })

    return () => {
      unsubscribeGoal()
      unsubscribeItems()
    }
  }, [goalId])

  const handleClusterPreview = (numClusters: number) => {
    console.log('Cluster preview requested with', numClusters, 'clusters')
    setClusterPreview({ numClusters, items })
  }

  const handleClusterApply = async () => {
    if (!clusterPreview) return
    
    console.log('Applying cluster positions to Firestore...')
    // The canvas will handle applying the positions
    // Just clear the preview mode
    setClusterPreview(null)
  }

  const handleClusterCancel = () => {
    console.log('Cluster cancelled')
    setClusterPreview(null)
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-lg">Loading goal...</div>
      </div>
    )
  }

  if (!goal) {
    return (
      <div className="flex h-screen flex-col items-center justify-center">
        <div className="text-lg">Goal not found</div>
        <Button onClick={() => navigate('/')} className="mt-4">
          Go Home
        </Button>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <header className="flex items-center justify-between border-b bg-white px-4 py-3">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/')}
            title="Home"
          >
            <Home className="h-5 w-5" />
          </Button>
          
          {/* Hamburger menu for canvas mode */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setMode('team')}>
                <div className="flex items-center gap-2">
                  {mode === 'team' && <div className="h-2 w-2 rounded-full bg-blue-600" />}
                  <span>Team Canvas</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setMode('personal')}>
                <div className="flex items-center gap-2">
                  {mode === 'personal' && <div className="h-2 w-2 rounded-full bg-blue-600" />}
                  <span>Personal Canvas</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h1 className="text-lg font-semibold">{goal.title}</h1>

        <div className="flex items-center gap-2">
          {/* Cluster preview controls */}
          {clusterPreview ? (
            <>
              <div className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm text-blue-700">
                Preview Mode
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleClusterCancel}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleClusterApply}
              >
                Apply Clustering
              </Button>
            </>
          ) : (
            <>
              <ClusterDialog 
                goalId={goalId!} 
                onClusterPreview={handleClusterPreview}
                onClusterApply={handleClusterApply}
                onClusterCancel={handleClusterCancel}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  console.log('Toggle split view clicked, current:', splitView)
                  toggleSplitView()
                }}
                title={splitView ? 'Close panel' : 'Open panel'}
              >
                {splitView ? (
                  <PanelRightClose className="h-5 w-5" />
                ) : (
                  <PanelRightOpen className="h-5 w-5" />
                )}
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Canvas */}
        <div className={splitView ? 'w-1/2' : 'w-full'}>
          <ExcalidrawCanvas 
            goalId={goalId!} 
            items={items}
            clusterPreview={clusterPreview}
          />
        </div>

        {/* Split Panel - Insight List */}
        {splitView && (
          <div className="absolute right-0 top-0 bottom-0 w-1/2 border-l bg-white overflow-hidden shadow-2xl z-50">
            <InsightList goalId={goalId!} items={items} />
          </div>
        )}
      </div>
    </div>
  )
}

