import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth.store'
import { ItemsService } from '@/services/items.service'
import { useToast } from '@/hooks/use-toast'
import type { Item } from '@/types'

interface AddItemButtonProps {
  goalId: string
  items: Item[]
  onAddItem: (itemId: string, x: number, y: number) => void
}

export function AddItemButton({ goalId, items, onAddItem }: AddItemButtonProps) {
  const { user } = useAuthStore()
  const { toast } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!user || !text.trim()) return

    try {
      setLoading(true)

      const itemId = await ItemsService.createTextItem(
        goalId,
        text,
        user.id,
        'manual'
      )

      // Add to canvas at center
      onAddItem(itemId, 100, 100)

      toast({
        title: 'Success',
        description: 'Item added to canvas',
      })

      setText('')
      setDialogOpen(false)
    } catch (error) {
      console.error('Error adding item:', error)
      toast({
        title: 'Error',
        description: 'Failed to add item',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button
        onClick={() => setDialogOpen(true)}
        className="absolute bottom-6 right-6 h-14 w-14 rounded-full shadow-lg"
        size="icon"
      >
        <Plus className="h-6 w-6" />
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Add Item</DialogTitle>
              <DialogDescription>
                Add a text note to your canvas
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="text">Text</Label>
                <Input
                  id="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Enter your note..."
                  autoFocus
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading || !text.trim()}>
                {loading ? 'Adding...' : 'Add to Canvas'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

