import type { Item } from '@/types'

export interface ClusterResult {
  clusterId: number
  items: Item[]
  centroid: { x: number; y: number }
  color: string
}

const CLUSTER_COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#8b5cf6', // purple
  '#ef4444', // red
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
]

// Simple TF-IDF based text clustering
export function clusterItems(items: Item[], numClusters: number, criteria?: string): ClusterResult[] {
  if (items.length === 0) return []
  
  // Filter text items only for now
  const textItems = items.filter(item => item.type === 'text' && item.text)
  
  if (textItems.length === 0) return []

  // Simple clustering: group by similarity in text content
  const clusters: ClusterResult[] = []
  
  // Calculate number of items per cluster (roughly equal distribution)
  const itemsPerCluster = Math.ceil(textItems.length / numClusters)
  
  // Split items into clusters (for now, just divide sequentially)
  // TODO: Implement proper TF-IDF or embeddings-based clustering
  for (let i = 0; i < numClusters; i++) {
    const start = i * itemsPerCluster
    const end = Math.min((i + 1) * itemsPerCluster, textItems.length)
    const clusterItems = textItems.slice(start, end)
    
    if (clusterItems.length === 0) continue
    
    clusters.push({
      clusterId: i,
      items: clusterItems,
      centroid: { x: 0, y: 0 }, // Will be calculated during layout
      color: CLUSTER_COLORS[i % CLUSTER_COLORS.length],
    })
  }
  
  return clusters
}

export function calculateClusterLayout(
  clusters: ClusterResult[],
  canvasWidth: number,
  canvasHeight: number
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  
  const padding = 50
  const itemWidth = 250
  const itemHeight = 150
  const itemSpacing = 20
  
  // Calculate grid layout for clusters
  const cols = Math.ceil(Math.sqrt(clusters.length))
  const clusterWidth = (canvasWidth - padding * 2) / cols
  const clusterHeight = (canvasHeight - padding * 2) / Math.ceil(clusters.length / cols)
  
  clusters.forEach((cluster, clusterIndex) => {
    const col = clusterIndex % cols
    const row = Math.floor(clusterIndex / cols)
    
    const clusterX = padding + col * clusterWidth
    const clusterY = padding + row * clusterHeight
    
    // Layout items within cluster
    cluster.items.forEach((item, itemIndex) => {
      const itemsPerRow = Math.floor(clusterWidth / (itemWidth + itemSpacing))
      const itemCol = itemIndex % itemsPerRow
      const itemRow = Math.floor(itemIndex / itemsPerRow)
      
      const x = clusterX + itemCol * (itemWidth + itemSpacing) + 20
      const y = clusterY + itemRow * (itemHeight + itemSpacing) + 20
      
      positions.set(item.id, { x, y })
    })
    
    // Update centroid
    if (cluster.items.length > 0) {
      const avgX = cluster.items.reduce((sum, item) => {
        const pos = positions.get(item.id)!
        return sum + pos.x
      }, 0) / cluster.items.length
      
      const avgY = cluster.items.reduce((sum, item) => {
        const pos = positions.get(item.id)!
        return sum + pos.y
      }, 0) / cluster.items.length
      
      cluster.centroid = { x: avgX, y: avgY }
    }
  })
  
  return positions
}

