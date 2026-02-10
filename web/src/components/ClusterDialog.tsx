import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import type { ClusterResult } from '@/utils/clustering'

interface ClusterDialogProps {
  goalId: string
  onClusterPreview: (clusters: ClusterResult[]) => void
  onClusterApply: () => void
  onClusterCancel: () => void
}

export function ClusterDialog({ 
  goalId, 
  onClusterPreview, 
  onClusterApply, 
  onClusterCancel 
}: ClusterDialogProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [numClusters, setNumClusters] = useState('3')
  const [criteria, setCriteria] = useState('')
  const [loading, setLoading] = useState(false)

  const handlePreview = async () => {
    const clusters = parseInt(numClusters)
    if (isNaN(clusters) || clusters < 2 || clusters > 10) {
      toast({
        title: 'Invalid number',
        description: 'Please enter a number between 2 and 10',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)

    // Call parent to handle clustering preview
    setTimeout(() => {
      onClusterPreview(clusters as any) // Pass number of clusters
      setLoading(false)
      setOpen(false)
      toast({
        title: 'Preview ready',
        description: 'Review the clustering on canvas. Click Apply or Cancel in the top bar.',
      })
    }, 500)
  }

  const handleCancel = () => {
    setNumClusters('3')
    setCriteria('')
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Sparkles className="mr-2 h-4 w-4" />
          Cluster
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Cluster Items</DialogTitle>
          <DialogDescription>
            Group similar items together and arrange them on the canvas
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="clusters">Number of Clusters</Label>
            <Input
              id="clusters"
              type="number"
              min="2"
              max="10"
              value={numClusters}
              onChange={(e) => setNumClusters(e.target.value)}
            />
            <p className="text-xs text-gray-500">Between 2 and 10</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="criteria">Criteria (Optional)</Label>
            <Input
              id="criteria"
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              placeholder="e.g., by topic, by source, by time..."
            />
            <p className="text-xs text-gray-500">
              Describe how you want items grouped
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handlePreview} disabled={loading}>
            {loading ? 'Processing...' : 'Preview on Canvas'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

