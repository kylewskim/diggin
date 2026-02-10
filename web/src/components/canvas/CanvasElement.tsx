import { useState, useEffect } from 'react'
import { Group, Rect, Text } from 'react-konva'
import { ItemsService } from '@/services/items.service'
import type { CanvasElement as CanvasElementType, Item } from '@/types'

interface CanvasElementProps {
  element: CanvasElementType
  item?: Item
  onDragEnd: (id: string, x: number, y: number) => void
}

export function CanvasElement({ element, item, onDragEnd }: CanvasElementProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  useEffect(() => {
    if (item?.type === 'image' && item.imagePath) {
      ItemsService.getImageUrl(item.imagePath).then(setImageUrl).catch(console.error)
    }
  }, [item])

  if (!item) return null

  const handleDragEnd = (e: any) => {
    const node = e.target
    onDragEnd(element.id, node.x(), node.y())
  }

  return (
    <Group
      x={element.x}
      y={element.y}
      draggable
      onDragEnd={handleDragEnd}
      width={element.width}
      height={element.height}
      rotation={element.rotation}
    >
      {/* Background */}
      <Rect
        width={element.width}
        height={element.height}
        fill="white"
        stroke="#e5e7eb"
        strokeWidth={2}
        shadowColor="black"
        shadowBlur={10}
        shadowOpacity={0.1}
        shadowOffsetX={2}
        shadowOffsetY={2}
        cornerRadius={8}
      />

      {/* Content */}
      {item.type === 'text' && item.text && (
        <Text
          text={item.text}
          x={12}
          y={12}
          width={element.width - 24}
          height={element.height - 24}
          fontSize={14}
          fill="#1f2937"
          wrap="word"
          ellipsis
        />
      )}

      {item.type === 'image' && imageUrl && (
        <Text
          text="[Image]"
          x={12}
          y={12}
          width={element.width - 24}
          height={element.height - 24}
          fontSize={14}
          fill="#6b7280"
          align="center"
          verticalAlign="middle"
        />
      )}

      {/* Metadata footer */}
      {item.sourceApp && (
        <Text
          text={item.sourceApp}
          x={12}
          y={element.height - 28}
          width={element.width - 24}
          fontSize={11}
          fill="#9ca3af"
        />
      )}
    </Group>
  )
}

