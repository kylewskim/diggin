import { useState } from 'react'
import { Trash2, FileText, Image as ImageIcon, ExternalLink } from 'lucide-react'
import dayjs from 'dayjs'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { ItemsService } from '@/services/items.service'
import { CanvasService } from '@/services/canvas.service'
import { useToast } from '@/hooks/use-toast'
import { truncateText, getInitials } from '@/lib/utils'
import type { Item } from '@/types'

interface InsightListProps {
  goalId: string
  items: Item[]
}

export function InsightList({ goalId, items }: InsightListProps) {
  const { toast } = useToast()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (itemId: string) => {
    try {
      setDeletingId(itemId)
      
      // Delete item
      await ItemsService.deleteItem(goalId, itemId)
      
      // Also delete any canvas elements associated with this item
      const canvasElements = await CanvasService.getElements(goalId)
      const elementsToDelete = canvasElements.filter(el => el.itemId === itemId)
      
      for (const element of elementsToDelete) {
        await CanvasService.deleteElement(goalId, element.id)
      }
      
      toast({
        title: 'Deleted',
        description: 'Item removed successfully',
      })
    } catch (error) {
      console.error('Error deleting item:', error)
      toast({
        title: 'Error',
        description: 'Failed to delete item',
        variant: 'destructive',
      })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b p-4">
        <h2 className="text-lg font-semibold">Insights</h2>
        <p className="text-sm text-gray-500">{items.length} items</p>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-center">
            <div className="text-sm text-gray-500">
              No items yet. Start capturing content!
            </div>
          </div>
        ) : (
          <div className="divide-y">
            {items.map((item) => (
              <div
                key={item.id}
                className="group p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {/* Icon */}
                  <div className="mt-1 flex-shrink-0">
                    {item.type === 'text' ? (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100">
                        <FileText className="h-4 w-4 text-blue-600" />
                      </div>
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100">
                        <ImageIcon className="h-4 w-4 text-purple-600" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {item.type === 'text' && item.text && (
                      <p className="text-sm text-gray-900 line-clamp-3">
                        {truncateText(item.text, 150)}
                      </p>
                    )}

                    {item.type === 'image' && (
                      <p className="text-sm text-gray-500 italic">
                        Image item
                      </p>
                    )}

                    {/* Metadata */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                      {item.sourceApp && (
                        <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5">
                          {item.sourceApp}
                        </span>
                      )}

                      {item.sourceURL && (
                        <a
                          href={item.sourceURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink className="h-3 w-3" />
                          Link
                        </a>
                      )}

                      <span className="inline-flex items-center gap-1">
                        <Avatar className="h-4 w-4">
                          <AvatarFallback className="text-[8px]">
                            {getInitials('User')}
                          </AvatarFallback>
                        </Avatar>
                        {item.addedVia}
                      </span>

                      <span>
                        {dayjs(item.createdAt.toDate()).format('MMM D, h:mm A')}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

