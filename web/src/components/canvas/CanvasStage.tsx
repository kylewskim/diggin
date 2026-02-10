import { useRef, useEffect, useState } from 'react'
import { Stage, Layer, Rect, Text, Image as KonvaImage } from 'react-konva'
import { CanvasElement } from './CanvasElement'
import { AddItemButton } from './AddItemButton'
import { useCanvasStore } from '@/stores/canvas.store'
import { CanvasService } from '@/services/canvas.service'
import type { Item } from '@/types'

interface CanvasStageProps {
  goalId: string
  items: Item[]
}

export function CanvasStage({ goalId, items }: CanvasStageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  const { elements, mode } = useCanvasStore()

  // Update dimensions on mount and resize
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        })
      }
    }

    updateDimensions()
    window.addEventListener('resize', updateDimensions)
    return () => window.removeEventListener('resize', updateDimensions)
  }, [])

  const handleElementDragEnd = async (elementId: string, x: number, y: number) => {
    try {
      await CanvasService.updateElementPosition(goalId, elementId, x, y)
    } catch (error) {
      console.error('Error updating element position:', error)
    }
  }

  const handleAddItem = async (itemId: string, x: number, y: number) => {
    try {
      await CanvasService.createElement(goalId, itemId, 'item', x, y, 200, 150)
    } catch (error) {
      console.error('Error adding item to canvas:', error)
    }
  }

  // Filter elements by mode
  const visibleElements = elements.filter((el) => {
    // For now, show all elements in team mode
    // In personal mode, filter by current user (would need to implement)
    return mode === 'team'
  })

  return (
    <div ref={containerRef} className="relative h-full w-full bg-gray-100">
      <Stage width={dimensions.width} height={dimensions.height}>
        <Layer>
          {/* Grid background */}
          <Rect
            x={0}
            y={0}
            width={dimensions.width}
            height={dimensions.height}
            fill="#f9fafb"
          />

          {/* Canvas elements */}
          {visibleElements.map((element) => {
            const item = items.find((i) => i.id === element.itemId)
            return (
              <CanvasElement
                key={element.id}
                element={element}
                item={item}
                onDragEnd={handleElementDragEnd}
              />
            )
          })}
        </Layer>
      </Stage>

      {/* Add Item Button */}
      <AddItemButton
        goalId={goalId}
        items={items}
        onAddItem={handleAddItem}
      />
    </div>
  )
}

