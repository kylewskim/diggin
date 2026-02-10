import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GoalCard } from '@/components/GoalCard'
import { CreateGoalDialog } from '@/components/CreateGoalDialog'
import { useAuthStore } from '@/stores/auth.store'
import { AuthService } from '@/services/auth.service'
import { GoalsService } from '@/services/goals.service'
import { useToast } from '@/hooks/use-toast'
import type { Goal } from '@/types'

export function HomePage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { toast } = useToast()
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  useEffect(() => {
    if (!user) return

    console.log('Subscribing to goals for user:', user.id)

    const unsubscribe = GoalsService.subscribeToUserGoals(user.id, (goals) => {
      console.log('Goals received:', goals)
      setGoals(goals)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [user])

  const handleSignOut = async () => {
    try {
      await AuthService.signOut()
    } catch (error) {
      console.error('Sign out error:', error)
      toast({
        title: 'Error',
        description: 'Failed to sign out',
        variant: 'destructive',
      })
    }
  }

  const handleCreateGoal = () => {
    setCreateDialogOpen(true)
  }

  const handleGoalClick = (goalId: string) => {
    navigate(`/goals/${goalId}`)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Diggin</h1>
              <p className="text-sm text-gray-500">
                Welcome back, {user?.displayName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={handleCreateGoal}>
                <Plus className="mr-2 h-4 w-4" />
                New Goal
              </Button>
              <Button variant="ghost" size="icon" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Goals Grid */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-lg text-gray-500">Loading goals...</div>
          </div>
        ) : goals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-gray-900">
                No goals yet
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Create your first goal to start capturing content
              </p>
              <Button onClick={handleCreateGoal} className="mt-4">
                <Plus className="mr-2 h-4 w-4" />
                Create Goal
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {goals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onClick={() => handleGoalClick(goal.id)}
              />
            ))}
          </div>
        )}
      </main>

      <CreateGoalDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  )
}

