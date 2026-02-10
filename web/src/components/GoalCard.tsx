import { Clock, Users } from 'lucide-react'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { GoalsService } from '@/services/goals.service'
import { getTimeRemaining, formatTime, getInitials } from '@/lib/utils'
import type { Goal } from '@/types'
import { useEffect, useState } from 'react'

dayjs.extend(relativeTime)

interface GoalCardProps {
  goal: Goal
  onClick: () => void
}

export function GoalCard({ goal, onClick }: GoalCardProps) {
  const status = GoalsService.getGoalStatus(goal)
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null)

  useEffect(() => {
    if (status === 'active' && goal.endsAt) {
      const updateTime = () => {
        setTimeRemaining(getTimeRemaining(goal.endsAt!.toDate()))
      }

      updateTime()
      const interval = setInterval(updateTime, 1000)

      return () => clearInterval(interval)
    }
  }, [status, goal.endsAt])

  return (
    <div
      onClick={onClick}
      className="group relative aspect-square cursor-pointer overflow-hidden rounded-lg border bg-white p-6 shadow-sm transition-all hover:shadow-md"
    >
      {/* Status Badge */}
      {status === 'active' && (
        <div className="absolute right-4 top-4">
          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />
            LIVE
          </span>
        </div>
      )}

      {/* Content */}
      <div className="flex h-full flex-col justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
            {goal.title}
          </h3>

          {/* Members */}
          <div className="mt-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-gray-400" />
            <div className="flex -space-x-2">
              {goal.members.slice(0, 3).map((memberId, index) => (
                <Avatar key={memberId} className="h-6 w-6 border-2 border-white">
                  <AvatarFallback className="text-xs">
                    {getInitials(`User ${index + 1}`)}
                  </AvatarFallback>
                </Avatar>
              ))}
              {goal.members.length > 3 && (
                <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gray-100 text-xs text-gray-600">
                  +{goal.members.length - 3}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="space-y-2">
          {status === 'active' && timeRemaining !== null && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="h-4 w-4" />
              <span className="font-mono">{formatTime(timeRemaining)}</span>
            </div>
          )}

          {status === 'upcoming' && (
            <div className="text-sm text-gray-500">
              Created {dayjs(goal.createdAt.toDate()).fromNow()}
            </div>
          )}

          {status === 'completed' && goal.endsAt && (
            <div className="text-sm text-gray-500">
              Completed {dayjs(goal.endsAt.toDate()).fromNow()}
            </div>
          )}

          <div className="text-xs text-gray-400">{goal.durationMin} min</div>
        </div>
      </div>
    </div>
  )
}

