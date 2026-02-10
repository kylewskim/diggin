import { useRef, useState, useEffect, useCallback, useMemo } from 'react'
import { Stage, Layer, Rect, Circle, Line, Text, Arrow, Transformer, Image, Group } from 'react-konva'
import Konva from 'konva'
import { Toolbar } from './Toolbar'
import type { ToolType, Point, DrawingElement } from '@/types/canvas'
import type { Item } from '@/types'
import { useCanvasStore } from '@/stores/canvas.store'
import { CanvasService } from '@/services/canvas.service'
import { ItemsService } from '@/services/items.service'
import { useAuthStore } from '@/stores/auth.store'
import { useToast } from '@/hooks/use-toast'
import { clusterItems, calculateClusterLayout } from '@/utils/clustering'

interface ExcalidrawCanvasProps {
  goalId: string
  items: Item[]
  clusterPreview: { numClusters: number; items: Item[] } | null
}

export function ExcalidrawCanvas({ goalId, items, clusterPreview }: ExcalidrawCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  
  const { user } = useAuthStore()
  const { toast } = useToast()
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  const [selectedTool, setSelectedTool] = useState<ToolType>('select')
  const [elements, setElements] = useState<DrawingElement[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [currentElement, setCurrentElement] = useState<DrawingElement | null>(null)
  const [startPoint, setStartPoint] = useState<Point | null>(null)
  const [images, setImages] = useState<Map<string, HTMLImageElement>>(new Map())
  const [imageAspectRatios, setImageAspectRatios] = useState<Map<string, number>>(new Map())
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [elementItemIds, setElementItemIds] = useState<Map<string, string>>(new Map())
  const [clusterOverlay, setClusterOverlay] = useState<Map<string, { x: number; y: number; color: string }>>(new Map())
  const [appIcons, setAppIcons] = useState<Map<string, HTMLImageElement>>(new Map())
  const [isPanning, setIsPanning] = useState(false)
  const [lastPanPoint, setLastPanPoint] = useState<Point | null>(null)
  const [isDraggingElement, setIsDraggingElement] = useState(false)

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

  // Handle zoom with wheel
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      // Check if Cmd (Mac) or Ctrl (Windows) is pressed
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault()
        
        const scaleBy = 1.25 // Increased for faster zoom
        const stage = stageRef.current
        if (!stage) return

        const oldScale = stage.scaleX()
        const pointer = stage.getPointerPosition()
        if (!pointer) return

        const mousePointTo = {
          x: (pointer.x - stage.x()) / oldScale,
          y: (pointer.y - stage.y()) / oldScale,
        }

        const newScale = e.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy
        const clampedScale = Math.max(0.1, Math.min(5, newScale))

        setScale(clampedScale)

        const newPos = {
          x: pointer.x - mousePointTo.x * clampedScale,
          y: pointer.y - mousePointTo.y * clampedScale,
        }

        setPosition(newPos)
      }
    }

    const container = containerRef.current
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false })
      return () => container.removeEventListener('wheel', handleWheel)
    }
  }, [])

  // Calculate position for new item (center, no collision)
  const calculateItemPosition = useCallback((existingElements: DrawingElement[], itemWidth = 200, itemHeight = 150): { x: number; y: number } => {
    const centerX = dimensions.width / 2
    const centerY = dimensions.height / 2
    
    // Start from center, spiral outward
    const spacing = 50
    let attempts = 0
    const maxAttempts = 100
    
    while (attempts < maxAttempts) {
      // Spiral pattern: try positions around center
      const radius = spacing * Math.floor(attempts / 8)
      const angle = (attempts % 8) * (Math.PI / 4)
      
      const x = centerX + radius * Math.cos(angle) - itemWidth / 2
      const y = centerY + radius * Math.sin(angle) - itemHeight / 2
      
      // Check collision with existing elements
      const hasCollision = existingElements.some(el => {
        const margin = 20 // Minimum spacing
        return !(
          x + itemWidth + margin < el.x ||
          x - margin > el.x + el.width ||
          y + itemHeight + margin < el.y ||
          y - margin > el.y + el.height
        )
      })
      
      if (!hasCollision) {
        return { x: Math.max(0, x), y: Math.max(0, y) }
      }
      
      attempts++
    }
    
    // Fallback: random position near center
    return {
      x: centerX - itemWidth / 2 + (Math.random() - 0.5) * 200,
      y: centerY - itemHeight / 2 + (Math.random() - 0.5) * 200,
    }
  }, [dimensions])

  // Load canvas elements from Firestore
  useEffect(() => {
    const unsubscribe = CanvasService.subscribeToElements(goalId, async (canvasElements) => {
      console.log('Canvas elements loaded:', canvasElements)
      
      // Convert Firestore canvas elements to drawing elements
      const drawingElements: DrawingElement[] = canvasElements.map(el => {
        // Determine type: if kind is 'item', use 'item', otherwise use style.type or default
        let elementType: ToolType = 'rectangle'
        if (el.kind === 'item') {
          elementType = 'item'
        } else if (el.kind === 'text') {
          elementType = 'text'
        } else if (el.style?.type) {
          elementType = el.style.type as ToolType
        }
        
        return {
          id: el.id,
          type: elementType,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          points: el.style?.points as Point[] | undefined,
          text: el.style?.text as string | undefined,
          stroke: (el.style?.stroke as string) || '#000000',
          fill: el.style?.fill as string | undefined,
          strokeWidth: (el.style?.strokeWidth as number) || 2,
          rotation: el.rotation,
        }
      })

      setElements(drawingElements)

      // Store element to itemId mapping
      const itemIdMap = new Map<string, string>()
      canvasElements.forEach(el => {
        if (el.itemId) {
          itemIdMap.set(el.id, el.itemId)
          console.log('🔗 Mapped element to item:', el.id, '->', el.itemId, 'kind:', el.kind)
        }
      })
      console.log('📋 Element-Item mapping:', Array.from(itemIdMap.entries()))
      setElementItemIds(itemIdMap)

      // Load images for item elements using current items prop
      const imageElements = canvasElements.filter(el => 
        el.kind === 'item' && el.itemId
      )
      
      console.log('Image elements to load:', imageElements.length)
      console.log('Available items:', items.length, 'items:', items.map(i => ({ id: i.id, type: i.type, sourceAppIcon: i.sourceAppIcon })))
      
      for (const canvasEl of imageElements) {
        if (!canvasEl.itemId) continue
        
        try {
          // Use items prop instead of fetching again
          const item = items.find(i => i.id === canvasEl.itemId)
          
          console.log('Looking for item:', canvasEl.itemId, 'found:', !!item, 'item data:', item ? { type: item.type, sourceAppIcon: item.sourceAppIcon } : null)
          
          if (item && item.type === 'image' && item.imagePath) {
            console.log('Loading image from:', item.imagePath)
            const imageUrl = await ItemsService.getImageUrl(item.imagePath)
            console.log('Image URL:', imageUrl)
            
            const img = new window.Image()
            img.onload = () => {
              console.log('Image loaded successfully for element:', canvasEl.id, 'size:', img.width, 'x', img.height)
              const aspectRatio = img.width / img.height
              setImages(prev => {
                const newMap = new Map(prev)
                newMap.set(canvasEl.id, img)
                return newMap
              })
              setImageAspectRatios(prev => {
                const newMap = new Map(prev)
                newMap.set(canvasEl.id, aspectRatio)
                return newMap
              })
            }
            img.onerror = (e) => {
              console.error('Image failed to load:', e)
            }
            img.src = imageUrl
          }
          
          // Load app icon if available
          if (item && item.sourceAppIcon) {
            console.log('📱 Found sourceAppIcon for item:', canvasEl.itemId, 'path:', item.sourceAppIcon)
            try {
              const iconUrl = await ItemsService.getImageUrl(item.sourceAppIcon)
              console.log('📱 Icon URL resolved:', iconUrl)
              
              const iconImg = new window.Image()
              iconImg.onload = () => {
                console.log('✅ App icon loaded successfully for element:', canvasEl.id, 'size:', iconImg.width, 'x', iconImg.height)
                setAppIcons(prev => {
                  const newMap = new Map(prev)
                  newMap.set(canvasEl.id, iconImg)
                  console.log('📱 Stored app icon in map. Total icons:', newMap.size)
                  return newMap
                })
              }
              iconImg.onerror = (e) => {
                console.error('❌ App icon failed to load:', e, 'URL:', iconUrl)
              }
              iconImg.src = iconUrl
            } catch (error) {
              console.error('❌ Error loading app icon:', error)
            }
          } else if (item) {
            console.log('ℹ️ No sourceAppIcon for item:', canvasEl.itemId, 'item.sourceAppIcon:', item.sourceAppIcon)
          }
        } catch (error) {
          console.error('Error loading image for element:', canvasEl.id, error)
        }
      }
    })

    return () => unsubscribe()
  }, [goalId, items])

  // Sync items with canvas elements: auto-add new items to canvas
  useEffect(() => {
    if (!items.length || !dimensions.width || !dimensions.height) return

    // Get current canvas elements from Firestore to check what's already there
    CanvasService.getElements(goalId).then(async (canvasElements) => {
      const existingItemIds = new Set(
        canvasElements
          .filter(el => el.itemId)
          .map(el => el.itemId!)
      )

      // Find items that don't have canvas elements yet
      const itemsToAdd = items.filter(item => !existingItemIds.has(item.id))

      if (itemsToAdd.length > 0) {
        console.log('📦 Auto-adding items to canvas:', itemsToAdd.length)

        // Get current drawing elements for position calculation
        const currentElements = elements.length > 0 ? elements : canvasElements.map(el => ({
          id: el.id,
          type: (el.style?.type as ToolType) || 'rectangle',
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          rotation: el.rotation,
          stroke: (el.style?.stroke as string) || '#000000',
          strokeWidth: (el.style?.strokeWidth as number) || 2,
        }))

        // Add each item to canvas with calculated position
        for (const item of itemsToAdd) {
          let itemWidth = 200
          let itemHeight = 150
          
          // For text items, use hug content with max width 400px
          if (item.type === 'text' && item.text) {
            const padding = 24
            const maxWidth = 400
            const fontSize = 14
            
            try {
              // Measure natural text width
              const tempTextWidth = new Konva.Text({
                text: item.text,
                fontSize: fontSize,
                fontFamily: 'IBM Plex Sans',
              })
              const naturalTextWidth = tempTextWidth.width()
              tempTextWidth.destroy()
              
              // Text width is min of natural width and max available width
              const textWidth = Math.min(naturalTextWidth, maxWidth - padding * 2)
              
              // Measure height with wrapping
              const tempText = new Konva.Text({
                text: item.text,
                width: textWidth,
                fontSize: fontSize,
                fontFamily: 'IBM Plex Sans',
                wrap: 'word',
                lineHeight: 1.4,
              })
              const textHeight = tempText.height()
              tempText.destroy()
              
              // Calculate box width (hug content, max 400px)
              const boxWidth = Math.min(textWidth + padding * 2, maxWidth)
              
              // Calculate source box width (hug content)
              const sourceBoxHeight = item.sourceApp ? 22 : 0
              const sourceBoxSpacing = 4 // 4px spacing below text box
              let sourceBoxWidth = boxWidth
              
              if (item.sourceApp) {
                try {
                  const sourceText = new Konva.Text({
                    text: item.sourceApp,
                    fontSize: 12,
                    fontFamily: 'IBM Plex Sans',
                  })
                  const sourceTextWidth = sourceText.width()
                  sourceText.destroy()
                  
                  const sourceBoxPadding = 4
                  sourceBoxWidth = sourceBoxPadding + 12 + 6 + sourceTextWidth + sourceBoxPadding
                } catch (error) {
                  sourceBoxWidth = boxWidth
                }
              }
              
              itemWidth = Math.max(boxWidth, sourceBoxWidth)
              itemHeight = padding + textHeight + padding + sourceBoxSpacing + sourceBoxHeight
            } catch (error) {
              // Fallback dimensions
              itemWidth = 400
              itemHeight = 100
            }
          }
          
          const position = calculateItemPosition(currentElements, itemWidth, itemHeight)
          
          await CanvasService.createElement(
            goalId,
            item.id,
            'item',
            position.x,
            position.y,
            itemWidth,
            itemHeight
          )

          // Update currentElements for next iteration
          currentElements.push({
            id: `temp-${item.id}`,
            type: 'item',
            x: position.x,
            y: position.y,
            width: 200,
            height: 150,
            rotation: 0,
            stroke: '#000000',
            strokeWidth: 2,
          })
        }

        console.log('✅ Items added to canvas')
      }
    }).catch(error => {
      console.error('Error syncing items to canvas:', error)
    })
  }, [items, goalId, dimensions, calculateItemPosition, elements])

  // Sync canvas elements with items: delete canvas elements when items are deleted
  useEffect(() => {
    if (!items.length) return

    const itemIds = new Set(items.map(item => item.id))

    // Get current canvas elements and delete those whose items are gone
    CanvasService.getElements(goalId).then(async (canvasElements) => {
      const elementsToDelete = canvasElements.filter(
        el => el.itemId && !itemIds.has(el.itemId)
      )

      if (elementsToDelete.length > 0) {
        console.log('🗑️ Deleting canvas elements for removed items:', elementsToDelete.length)
        
        for (const element of elementsToDelete) {
          await CanvasService.deleteElement(goalId, element.id)
        }

        console.log('✅ Canvas elements cleaned up')
      }
    }).catch(error => {
      console.error('Error cleaning up canvas elements:', error)
    })
  }, [items, goalId])

  // Handle paste from clipboard
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      e.preventDefault()
      
      if (!user) return

      console.log('Paste event detected')
      const items = e.clipboardData?.items
      if (!items) {
        console.log('No clipboard items')
        return
      }

      console.log('Clipboard items:', items.length)

      // Check for image
      for (let i = 0; i < items.length; i++) {
        console.log('Item type:', items[i].type)
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile()
          if (!blob) {
            console.log('No blob from clipboard')
            continue
          }

          console.log('Image blob found:', blob.size, 'bytes')

          try {
            // Convert blob to File with proper name
            const file = new File([blob], `pasted-image-${Date.now()}.png`, { type: blob.type })
            
            console.log('Uploading image to Firebase Storage...')
            
            // Upload image to Firestore/Storage
            const itemId = await ItemsService.createImageItem(
              goalId,
              file,
              user.id,
              'manual'
            )

            console.log('Image uploaded, item ID:', itemId)

            // Add image element to canvas
            const img = new window.Image()
            img.onload = () => {
              const aspectRatio = img.width / img.height
              const maxSize = 400
              
              // Calculate dimensions maintaining aspect ratio
              let width = img.width
              let height = img.height
              
              if (width > maxSize || height > maxSize) {
                if (width > height) {
                  width = maxSize
                  height = maxSize / aspectRatio
                } else {
                  height = maxSize
                  width = maxSize * aspectRatio
                }
              }
              
              const elementId = generateId()
              const newElement: DrawingElement = {
                id: elementId,
                type: 'item',
                x: 100,
                y: 100,
                width: width,
                height: height,
                stroke: '#000000',
                strokeWidth: 0,
                rotation: 0,
              }
              
              setElements(prev => [...prev, newElement])
              // Save with itemId reference
              saveElementToFirestore(newElement, itemId)
              
              // Store itemId mapping
              setElementItemIds(prev => {
                const newMap = new Map(prev)
                newMap.set(elementId, itemId)
                return newMap
              })
              
              // Store image reference and aspect ratio
              setImages(prev => new Map(prev).set(elementId, img))
              setImageAspectRatios(prev => new Map(prev).set(elementId, aspectRatio))
            }
            img.src = URL.createObjectURL(blob)

            toast({
              title: 'Success',
              description: 'Image pasted to canvas',
            })
          } catch (error) {
            console.error('Error pasting image:', error)
            toast({
              title: 'Error',
              description: `Failed to paste image: ${error}`,
              variant: 'destructive',
            })
          }
          return
        }
      }

      // Check for text
      const text = e.clipboardData?.getData('text')
      if (text && text.trim()) {
        try {
          // Create text item
          const itemId = await ItemsService.createTextItem(
            goalId,
            text,
            user.id,
            'manual'
          )

          // Add text element to canvas
          const newElement: DrawingElement = {
            id: generateId(),
            type: 'text',
            x: 100,
            y: 100,
            width: 300,
            height: 50,
            text: text,
            stroke: '#000000',
            strokeWidth: 2,
            rotation: 0,
          }

          setElements(prev => [...prev, newElement])
          saveElementToFirestore(newElement)

          toast({
            title: 'Success',
            description: 'Text pasted to canvas',
          })
        } catch (error) {
          console.error('Error pasting text:', error)
          toast({
            title: 'Error',
            description: 'Failed to paste text',
            variant: 'destructive',
          })
        }
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [goalId, user, toast])

  // Handle delete key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        // Prevent default backspace navigation
        e.preventDefault()
        
        // Find the element to delete
        const elementToDelete = elements.find(el => el.id === selectedId)
        const itemId = elementToDelete ? elementItemIds.get(selectedId) : null

        // Delete from local state
        setElements(prev => prev.filter(el => el.id !== selectedId))
        
        // Delete canvas element from Firestore
        CanvasService.deleteElement(goalId, selectedId)
          .then(async () => {
            // If this element has an associated item, delete the item too (sync)
            if (itemId) {
              try {
                await ItemsService.deleteItem(goalId, itemId)
                console.log('🗑️ Deleted item and canvas element:', itemId)
              } catch (error) {
                console.error('Error deleting item:', error)
              }
            }

            toast({
              title: 'Deleted',
              description: 'Element deleted',
            })
          })
          .catch((error) => {
            console.error('Error deleting element:', error)
          })
        
        setSelectedId(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, goalId, toast, elements, elementItemIds])

  // Handle cluster preview
  useEffect(() => {
    if (!clusterPreview || !items.length) {
      // If preview was active and now cleared, check if we should apply
      if (clusterOverlay.size > 0) {
        // Apply was clicked - save new positions
        applyClusterPositions()
      }
      setClusterOverlay(new Map())
      return
    }

    console.log('Applying cluster preview:', clusterPreview)

    // Run clustering algorithm
    const clusters = clusterItems(items, clusterPreview.numClusters)
    console.log('Clusters:', clusters)

    // Calculate layout
    const layout = calculateClusterLayout(clusters, dimensions.width, dimensions.height)
    console.log('Layout:', layout)

    // Create overlay with colors
    const overlay = new Map<string, { x: number; y: number; color: string }>()
    
    clusters.forEach(cluster => {
      cluster.items.forEach(item => {
        const pos = layout.get(item.id)
        if (pos) {
          overlay.set(item.id, { ...pos, color: cluster.color })
        }
      })
    })

    setClusterOverlay(overlay)
  }, [clusterPreview, items, dimensions])

  const applyClusterPositions = async () => {
    console.log('Saving cluster positions to Firestore...')
    
    const updates: { elementId: string; x: number; y: number }[] = []
    
    clusterOverlay.forEach((pos, itemId) => {
      // Find canvas element by itemId
      const elementEntry = Array.from(elementItemIds.entries()).find(
        ([, eItemId]) => eItemId === itemId
      )
      
      if (elementEntry) {
        const [elementId] = elementEntry
        updates.push({ elementId, x: pos.x, y: pos.y })
      }
    })

    // Batch update positions
    try {
      await CanvasService.batchUpdateElements(
        goalId,
        updates.map(u => ({
          elementId: u.elementId,
          changes: { x: u.x, y: u.y }
        }))
      )
      
      toast({
        title: 'Success',
        description: 'Clustering applied successfully',
      })
    } catch (error) {
      console.error('Error applying cluster positions:', error)
      toast({
        title: 'Error',
        description: 'Failed to apply clustering',
        variant: 'destructive',
      })
    }
  }

  const generateId = () => `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    // Check for middle mouse button or space key for panning
    const evt = e.evt
    
    if (evt.button === 1 || evt.shiftKey || selectedTool === 'select') {
      // Pan mode - just handle selection if in select mode
      if (selectedTool !== 'select') return
      
      // Don't start drawing if clicking on a shape
      if (e.target !== e.target.getStage()) return
    }

    const stage = e.target.getStage()
    if (!stage) return

    const point = stage.getPointerPosition()
    if (!point) return

    setIsDrawing(true)
    setStartPoint(point)

    const newElement: DrawingElement = {
      id: generateId(),
      type: selectedTool,
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
      points: selectedTool === 'pen' ? [{ x: 0, y: 0 }] : undefined,
      text: selectedTool === 'text' ? 'Double-click to edit' : undefined,
      stroke: '#000000',
      fill: selectedTool === 'rectangle' || selectedTool === 'ellipse' ? '#ffffff' : undefined,
      strokeWidth: 2,
      rotation: 0,
    }

    setCurrentElement(newElement)
  }

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!isDrawing || !startPoint || !currentElement) return

    const stage = e.target.getStage()
    if (!stage) return

    const point = stage.getPointerPosition()
    if (!point) return

    if (selectedTool === 'pen') {
      const newPoints = [...(currentElement.points || []), { 
        x: point.x - currentElement.x, 
        y: point.y - currentElement.y 
      }]
      setCurrentElement({ ...currentElement, points: newPoints })
    } else {
      const width = point.x - startPoint.x
      const height = point.y - startPoint.y

      setCurrentElement({
        ...currentElement,
        width,
        height,
      })
    }
  }

  const handleMouseUp = () => {
    if (!currentElement || !isDrawing) return

    // Only save if element has meaningful size or is pen with points
    if (
      (currentElement.type === 'pen' && currentElement.points && currentElement.points.length > 1) ||
      (currentElement.type !== 'pen' && (Math.abs(currentElement.width) > 5 || Math.abs(currentElement.height) > 5))
    ) {
      setElements([...elements, currentElement])
      
      // Save to Firestore
      saveElementToFirestore(currentElement)
    }

    setIsDrawing(false)
    setCurrentElement(null)
    setStartPoint(null)
    
    // Reset to select tool after drawing
    if (selectedTool !== 'select') {
      setSelectedTool('select')
    }
  }

  const saveElementToFirestore = async (element: DrawingElement, itemId: string | null = null) => {
    try {
      console.log('Saving element to Firestore:', element, 'itemId:', itemId)
      
      // Build style object without undefined values
      const style: Record<string, any> = {
        type: element.type,
        stroke: element.stroke,
        strokeWidth: element.strokeWidth,
      }

      if (element.fill !== undefined) style.fill = element.fill
      if (element.points !== undefined) style.points = element.points
      if (element.text !== undefined) style.text = element.text
      
      // Convert drawing element to canvas element format
      await CanvasService.createOrUpdateElement(goalId, element.id, {
        itemId: itemId,
        kind: element.type === 'text' ? 'text' : (element.type === 'item' ? 'item' : 'shape'),
        x: element.x,
        y: element.y,
        width: element.width,
        height: element.height,
        rotation: element.rotation,
        zIndex: elements.length,
        groupId: null,
        style,
      })
      
      console.log('Element saved successfully')
    } catch (error) {
      console.error('Error saving element:', error)
      toast({
        title: 'Error',
        description: 'Failed to save drawing',
        variant: 'destructive',
      })
    }
  }

  const handleSelectShape = (id: string) => {
    setSelectedId(id)
  }

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    // Deselect when clicking on empty area
    if (e.target === e.target.getStage()) {
      setSelectedId(null)
    }
  }

  // Update transformer when selection changes
  useEffect(() => {
    if (!transformerRef.current) return
    
    const stage = stageRef.current
    if (!stage) return

    const transformer = transformerRef.current
    
    if (selectedId) {
      const selectedNode = stage.findOne(`#${selectedId}`)
      if (selectedNode) {
        transformer.nodes([selectedNode])
      } else {
        transformer.nodes([])
      }
    } else {
      transformer.nodes([])
    }
    
    transformer.getLayer()?.batchDraw()
  }, [selectedId, elements])

  const handleDragStart = (elementId: string) => {
    setIsDraggingElement(true)
  }

  const handleDragEnd = (elementId: string, e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target
    const newX = node.x()
    const newY = node.y()

    // Update local state
    setElements(prev => 
      prev.map(el => 
        el.id === elementId ? { ...el, x: newX, y: newY } : el
      )
    )

    // Update Firestore with itemId preserved
    const element = elements.find(el => el.id === elementId)
    const itemId = elementItemIds.get(elementId) || null
    if (element) {
      console.log('Drag end - saving with itemId:', itemId)
      saveElementToFirestore({ ...element, x: newX, y: newY }, itemId)
    }
    
    // Reset dragging flag after a short delay to allow for smooth transitions
    setTimeout(() => {
      setIsDraggingElement(false)
    }, 100)
  }

  const handleTransformEnd = (elementId: string, e: Konva.KonvaEventObject<Event>) => {
    // Don't allow transform for item elements
    const element = elements.find(el => el.id === elementId)
    if (element && element.type === 'item') {
      return
    }
    
    const node = e.target
    const scaleX = node.scaleX()
    const scaleY = node.scaleY()

    // Reset scale and apply to width/height
    node.scaleX(1)
    node.scaleY(1)

    const newWidth = Math.max(5, node.width() * scaleX)
    const newHeight = Math.max(5, node.height() * scaleY)

    // Update local state
    setElements(prev =>
      prev.map(el =>
        el.id === elementId
          ? { ...el, x: node.x(), y: node.y(), width: newWidth, height: newHeight, rotation: node.rotation() }
          : el
      )
    )

    // Update Firestore with itemId preserved
    const itemId = elementItemIds.get(elementId) || null
    if (element) {
      console.log('Transform end - saving with itemId:', itemId)
      saveElementToFirestore({
        ...element,
        x: node.x(),
        y: node.y(),
        width: newWidth,
        height: newHeight,
        rotation: node.rotation(),
      }, itemId)
    }
  }

  const renderElement = (element: DrawingElement, clusterColor?: string) => {
    const isSelected = element.id === selectedId

    // Check if this element has cluster preview position
    const itemId = elementItemIds.get(element.id)
    const clusterPos = itemId ? clusterOverlay.get(itemId) : null

    // Use cluster position if in preview mode
    const displayX = clusterPos ? clusterPos.x : element.x
    const displayY = clusterPos ? clusterPos.y : element.y
    const displayStroke = clusterPos ? clusterPos.color : element.stroke
    
    // Debug: log element type
    if (element.type === 'item') {
      console.log('🎨 Rendering item element:', element.id, 'type:', element.type, 'itemId:', itemId)
    }

    switch (element.type) {
      case 'rectangle':
        return (
          <Rect
            key={element.id}
            id={element.id}
            x={displayX}
            y={displayY}
            width={element.width}
            height={element.height}
            fill={element.fill}
            stroke={displayStroke}
            strokeWidth={clusterPos ? 4 : element.strokeWidth}
            rotation={element.rotation}
            draggable={selectedTool === 'select' && !clusterPos}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
            onTransformEnd={(e) => handleTransformEnd(element.id, e)}
            opacity={clusterPos ? 0.8 : 1}
          />
        )

      case 'ellipse':
        return (
          <Circle
            key={element.id}
            id={element.id}
            x={element.x + element.width / 2}
            y={element.y + element.height / 2}
            radiusX={Math.abs(element.width / 2)}
            radiusY={Math.abs(element.height / 2)}
            fill={element.fill}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            rotation={element.rotation}
            draggable={selectedTool === 'select'}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
            onTransformEnd={(e) => handleTransformEnd(element.id, e)}
          />
        )

      case 'line':
        return (
          <Line
            key={element.id}
            points={[element.x, element.y, element.x + element.width, element.y + element.height]}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            rotation={element.rotation}
            draggable={selectedTool === 'select'}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
          />
        )

      case 'arrow':
        return (
          <Arrow
            key={element.id}
            points={[element.x, element.y, element.x + element.width, element.y + element.height]}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            rotation={element.rotation}
            draggable={selectedTool === 'select'}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
          />
        )

      case 'text':
        return (
          <Text
            key={element.id}
            id={element.id}
            x={displayX}
            y={displayY}
            text={element.text}
            fontSize={20}
            fontFamily="IBM Plex Sans"
            fill={displayStroke}
            rotation={element.rotation}
            draggable={selectedTool === 'select' && !clusterPos}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
            onTransformEnd={(e) => handleTransformEnd(element.id, e)}
            opacity={clusterPos ? 0.8 : 1}
          />
        )

      case 'pen':
        if (!element.points || element.points.length === 0) return null
        const flatPoints = element.points.flatMap(p => [p.x, p.y])
        return (
          <Line
            key={element.id}
            id={element.id}
            x={element.x}
            y={element.y}
            points={flatPoints}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            tension={0.5}
            lineCap="round"
            lineJoin="round"
            rotation={element.rotation}
            draggable={selectedTool === 'select'}
            onClick={() => handleSelectShape(element.id)}
            onTap={() => handleSelectShape(element.id)}
            onDragStart={() => handleDragStart(element.id)}
            onDragEnd={(e) => handleDragEnd(element.id, e)}
          />
        )

      case 'item':
        // Find the item associated with this element
        const itemId = elementItemIds.get(element.id)
        console.log('🔍 Rendering item element:', element.id, 'itemId:', itemId, 'items count:', items.length)
        
        const item = itemId ? items.find(i => i.id === itemId) : null
        
        if (!item) {
          console.warn('⚠️ Item not found for element:', element.id, 'itemId:', itemId, 'Available items:', items.map(i => i.id))
          // Fallback: render empty rectangle if item not found yet
          return (
            <Group
              key={element.id}
              id={element.id}
              x={displayX}
              y={displayY}
              draggable={selectedTool === 'select' && !clusterPos}
              onClick={() => handleSelectShape(element.id)}
              onTap={() => handleSelectShape(element.id)}
              onDragEnd={(e) => handleDragEnd(element.id, e)}
              onTransformEnd={(e) => handleTransformEnd(element.id, e)}
              opacity={clusterPos ? 0.8 : 1}
            >
              {/* Background */}
              <Rect
                width={element.width}
                height={element.height}
                fill="white"
                cornerRadius={4}
              />
              
              {/* Inner stroke */}
              <Rect
                x={0.5}
                y={0.5}
                width={element.width - 1}
                height={element.height - 1}
                fill="transparent"
                stroke="#E3E1DE"
                strokeWidth={1}
                cornerRadius={4}
              />
            </Group>
          )
        }
        
        console.log('✅ Found item:', item.type, item.type === 'text' ? item.text?.substring(0, 50) : 'image')
        
        // Render image item
        if (item.type === 'image') {
          const imgElement = images.get(element.id)
          
          // Source box dimensions (outside the image box)
          const sourceBoxHeight = item.sourceApp ? 22 : 0
          const sourceBoxPadding = 4
          const sourceBoxSpacing = 4 // 4px below image box
          
          // Calculate source box width (hug content)
          let sourceBoxWidth = element.width // Default to image box width
          if (item.sourceApp) {
            try {
              const sourceText = new Konva.Text({
                text: item.sourceApp,
                fontSize: 12,
                fontFamily: 'IBM Plex Sans',
              })
              const sourceTextWidth = sourceText.width()
              sourceText.destroy()
              
              // Source box width = icon (12px) + spacing (6px) + text width + padding (4px) on both sides
              sourceBoxWidth = sourceBoxPadding + 12 + 6 + sourceTextWidth + sourceBoxPadding
            } catch (error) {
              // Fallback: use image box width
              sourceBoxWidth = element.width
            }
          }
          
          if (imgElement) {
            return (
              <Group
                key={element.id}
                id={element.id}
                x={displayX}
                y={displayY}
                rotation={element.rotation}
                draggable={selectedTool === 'select' && !clusterPos}
                onClick={() => handleSelectShape(element.id)}
                onTap={() => handleSelectShape(element.id)}
                onDragStart={() => handleDragStart(element.id)}
                onDragEnd={(e) => handleDragEnd(element.id, e)}
                onTransformEnd={(e) => handleTransformEnd(element.id, e)}
                opacity={clusterPos ? 0.8 : 1}
              >
                {/* Image fills the entire element bounds */}
                <Image
                  image={imgElement}
                  x={0}
                  y={0}
                  width={element.width}
                  height={element.height}
                  cornerRadius={4}
                />
                
                {/* Inner stroke ON TOP of image */}
                <Rect
                  x={0.5}
                  y={0.5}
                  width={element.width - 1}
                  height={element.height - 1}
                  fill="transparent"
                  stroke="#E3E1DE"
                  strokeWidth={1}
                  cornerRadius={4}
                  listening={false}
                />
                
                {/* Source app box - outside image box, 4px below */}
                {item.sourceApp && (
                  <Group
                    x={0}
                    y={element.height + sourceBoxSpacing}
                  >
                    {/* Source box background */}
                    <Rect
                      width={sourceBoxWidth}
                      height={sourceBoxHeight}
                      fill="white"
                      cornerRadius={4}
                    />
                    
                    {/* Inner stroke for source box */}
                    <Rect
                      x={0.5}
                      y={0.5}
                      width={sourceBoxWidth - 1}
                      height={sourceBoxHeight - 1}
                      fill="transparent"
                      stroke="#E3E1DE"
                      strokeWidth={1}
                      cornerRadius={4}
                    />
                    
                    {/* App icon or link icon - 12x12px */}
                    {(() => {
                      const appIcon = appIcons.get(element.id)
                      console.log('🔍 [IMAGE] Rendering icon for element:', element.id, 'appIcon found:', !!appIcon, 'appIcons size:', appIcons.size)
                      if (appIcon) {
                        console.log('✅ [IMAGE] Rendering app icon image')
                        return (
                          <Image
                            image={appIcon}
                            x={sourceBoxPadding}
                            y={sourceBoxPadding}
                            width={12}
                            height={12}
                            cornerRadius={2}
                          />
                        )
                      }
                      
                      // Fallback: Link chain icon
                      console.log('⚠️ [IMAGE] Rendering fallback link icon')
                      return (
                        <Group
                          x={sourceBoxPadding}
                          y={sourceBoxPadding}
                          width={12}
                          height={12}
                        >
                          <Line
                            points={[1, 5, 4, 2, 7, 5]}
                            stroke="#6B7280"
                            strokeWidth={1.2}
                            lineCap="round"
                            lineJoin="round"
                          />
                          <Line
                            points={[5, 5, 8, 2, 11, 5]}
                            stroke="#6B7280"
                            strokeWidth={1.2}
                            lineCap="round"
                            lineJoin="round"
                          />
                          <Line
                            points={[1, 5, 1, 9, 4, 12, 7, 9, 7, 5]}
                            stroke="#6B7280"
                            strokeWidth={1.2}
                            lineCap="round"
                            lineJoin="round"
                          />
                          <Line
                            points={[5, 5, 5, 9, 8, 12, 11, 9, 11, 5]}
                            stroke="#6B7280"
                            strokeWidth={1.2}
                            lineCap="round"
                            lineJoin="round"
                          />
                        </Group>
                      )
                    })()}
                    
                    {/* Source app text */}
                    <Text
                      text={item.sourceApp}
                      x={sourceBoxPadding + 12 + 6}
                      y={(sourceBoxHeight - 14) / 2}
                      fontSize={12}
                      fontFamily="IBM Plex Sans"
                      fill="#6B7280"
                      lineHeight={14 / 12}
                    />
                  </Group>
                )}
              </Group>
            )
          }
          // Image not loaded yet, show placeholder
          return (
            <Group
              key={element.id}
              id={element.id}
              x={displayX}
              y={displayY}
              rotation={element.rotation}
              draggable={selectedTool === 'select' && !clusterPos}
              onClick={() => handleSelectShape(element.id)}
              onTap={() => handleSelectShape(element.id)}
              onDragEnd={(e) => handleDragEnd(element.id, e)}
              onTransformEnd={(e) => handleTransformEnd(element.id, e)}
              opacity={clusterPos ? 0.8 : 1}
            >
              {/* Background */}
              <Rect
                width={element.width}
                height={element.height}
                fill="white"
                cornerRadius={4}
              />
              
              {/* Inner stroke */}
              <Rect
                x={0.5}
                y={0.5}
                width={element.width - 1}
                height={element.height - 1}
                fill="transparent"
                stroke="#E3E1DE"
                strokeWidth={1}
                cornerRadius={4}
              />
              
              <Text
                text="Loading image..."
                x={12}
                y={element.height / 2 - 10}
                width={element.width - 24}
                fontSize={12}
                fontFamily="IBM Plex Sans"
                fill="#9ca3af"
                align="center"
              />
            </Group>
          )
        }
        
        // Render text item
        if (item.type === 'text') {
          const textContent = item.text || ''
          console.log('📝 Rendering text item:', textContent.substring(0, 50))
          
          // Calculate text dimensions
          const padding = 24
          const maxWidth = 400
          const fontSize = 14
          
          // Measure text width (without wrapping)
          let textWidth = 0
          let textHeight = fontSize // Default minimum height
          
          try {
            // First, measure text width without wrapping
            const tempTextWidth = new Konva.Text({
              text: textContent,
              fontSize: fontSize,
              fontFamily: 'IBM Plex Sans',
            })
            const naturalTextWidth = tempTextWidth.width()
            tempTextWidth.destroy()
            
            // Text width is min of natural width and max available width
            textWidth = Math.min(naturalTextWidth, maxWidth - padding * 2)
            
            // Now measure height with wrapping
            const tempText = new Konva.Text({
              text: textContent,
              width: textWidth,
              fontSize: fontSize,
              fontFamily: 'IBM Plex Sans',
              wrap: 'word',
              lineHeight: 1.4,
            })
            textHeight = tempText.height()
            tempText.destroy()
          } catch (error) {
            // Fallback: estimate dimensions
            const tempTextWidth = new Konva.Text({
              text: textContent,
              fontSize: fontSize,
              fontFamily: 'IBM Plex Sans',
            })
            const naturalTextWidth = tempTextWidth.width()
            tempTextWidth.destroy()
            
            textWidth = Math.min(naturalTextWidth, maxWidth - padding * 2)
            
            const lineHeight = fontSize * 1.4
            const charsPerLine = Math.floor(textWidth / (fontSize * 0.6))
            const estimatedLines = Math.max(1, Math.ceil(textContent.length / charsPerLine))
            textHeight = estimatedLines * lineHeight
          }
          
          // Calculate box dimensions (hug content, max 400px)
          const boxWidth = Math.min(textWidth + padding * 2, maxWidth)
          const boxHeight = padding + textHeight + padding
          
          // Source box dimensions (outside the text box)
          const sourceBoxHeight = item.sourceApp ? 22 : 0
          const sourceBoxPadding = 4
          const sourceBoxSpacing = 4 // 4px below text box
          
          // Calculate source box width (hug content, no max limit)
          let sourceBoxWidth = boxWidth // Default to text box width
          if (item.sourceApp) {
            try {
              const sourceText = new Konva.Text({
                text: item.sourceApp,
                fontSize: 12,
                fontFamily: 'IBM Plex Sans',
              })
              const sourceTextWidth = sourceText.width()
              sourceText.destroy()
              
              // Source box width = icon (12px) + spacing (6px) + text width + padding (4px) on both sides
              sourceBoxWidth = sourceBoxPadding + 12 + 6 + sourceTextWidth + sourceBoxPadding
            } catch (error) {
              // Fallback: use text box width
              sourceBoxWidth = boxWidth
            }
          }
          
          return (
            <Group
              key={element.id}
              id={element.id}
              x={displayX}
              y={displayY}
              rotation={element.rotation}
              draggable={selectedTool === 'select' && !clusterPos}
              onClick={() => handleSelectShape(element.id)}
              onTap={() => handleSelectShape(element.id)}
              onDragStart={() => handleDragStart(element.id)}
              onDragEnd={(e) => handleDragEnd(element.id, e)}
              onTransformEnd={(e) => handleTransformEnd(element.id, e)}
              opacity={clusterPos ? 0.8 : 1}
            >
              {/* Text box background with inner stroke */}
              <Rect
                width={boxWidth}
                height={boxHeight}
                fill="white"
                cornerRadius={4}
              />
              
              {/* Inner stroke */}
              <Rect
                x={0.5}
                y={0.5}
                width={boxWidth - 1}
                height={boxHeight - 1}
                fill="transparent"
                stroke="#E3E1DE"
                strokeWidth={1}
                cornerRadius={4}
              />
              
              {/* Text content */}
              {textContent && (
                <Text
                  text={textContent}
                  x={padding}
                  y={padding}
                  width={textWidth}
                  fontSize={fontSize}
                  fontFamily="IBM Plex Sans"
                  fill="#1f2937"
                  wrap="word"
                  lineHeight={1.4}
                  listening={false}
                />
              )}
              
              {/* Source app box - outside text box, 4px below */}
              {item.sourceApp && (
                <Group
                  x={0}
                  y={boxHeight + sourceBoxSpacing}
                >
                  {/* Source box background */}
                  <Rect
                    width={sourceBoxWidth}
                    height={sourceBoxHeight}
                    fill="white"
                    cornerRadius={4}
                  />
                  
                  {/* Inner stroke for source box */}
                  <Rect
                    x={0.5}
                    y={0.5}
                    width={sourceBoxWidth - 1}
                    height={sourceBoxHeight - 1}
                    fill="transparent"
                    stroke="#E3E1DE"
                    strokeWidth={1}
                    cornerRadius={4}
                  />
                  
                  {/* App icon or link icon - 12x12px */}
                  {(() => {
                    const appIcon = appIcons.get(element.id)
                    console.log('🔍 Rendering icon for element:', element.id, 'appIcon found:', !!appIcon, 'appIcons size:', appIcons.size)
                    if (appIcon) {
                      console.log('✅ Rendering app icon image')
                      return (
                        <Image
                          image={appIcon}
                          x={sourceBoxPadding}
                          y={sourceBoxPadding}
                          width={12}
                          height={12}
                          cornerRadius={2}
                        />
                      )
                    }
                    
                    // Fallback: Link chain icon
                    console.log('⚠️ Rendering fallback link icon')
                    return (
                      <Group
                        x={sourceBoxPadding}
                        y={sourceBoxPadding}
                        width={12}
                        height={12}
                      >
                        <Line
                          points={[1, 5, 4, 2, 7, 5]}
                          stroke="#6B7280"
                          strokeWidth={1.2}
                          lineCap="round"
                          lineJoin="round"
                        />
                        <Line
                          points={[5, 5, 8, 2, 11, 5]}
                          stroke="#6B7280"
                          strokeWidth={1.2}
                          lineCap="round"
                          lineJoin="round"
                        />
                        <Line
                          points={[1, 5, 1, 9, 4, 12, 7, 9, 7, 5]}
                          stroke="#6B7280"
                          strokeWidth={1.2}
                          lineCap="round"
                          lineJoin="round"
                        />
                        <Line
                          points={[5, 5, 5, 9, 8, 12, 11, 9, 11, 5]}
                          stroke="#6B7280"
                          strokeWidth={1.2}
                          lineCap="round"
                          lineJoin="round"
                        />
                      </Group>
                    )
                  })()}
                  
                  {/* Source app text */}
                  <Text
                    text={item.sourceApp}
                    x={sourceBoxPadding + 12 + 6}
                    y={(sourceBoxHeight - 14) / 2}
                    fontSize={12}
                    fontFamily="IBM Plex Sans"
                    fill="#6B7280"
                    lineHeight={14 / 12}
                  />
                </Group>
              )}
            </Group>
          )
        }
        
        console.warn('⚠️ Unknown item type:', item.type)
        return null

      default:
        return null
    }
  }

  return (
    <div ref={containerRef} className="relative h-full w-full bg-gray-50">
      <Toolbar selectedTool={selectedTool} onToolSelect={setSelectedTool} />
      
      <Stage
        ref={stageRef}
        width={dimensions.width}
        height={dimensions.height}
        scaleX={scale}
        scaleY={scale}
        x={position.x}
        y={position.y}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleStageClick}
        draggable={!isDraggingElement && selectedTool === 'select'}
        onDragStart={(e) => {
          // Only allow panning if clicking on empty space
          if (e.target === e.target.getStage()) {
            setIsPanning(true)
          }
        }}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage()) {
            setPosition({
              x: e.target.x(),
              y: e.target.y(),
            })
            setIsPanning(false)
          }
        }}
      >
        {/* Background dot grid layer */}
        <Layer listening={false}>
          {useMemo(() => {
            const gridSize = 20 // Grid spacing in pixels
            const dotRadius = 1 // Dot radius
            const dots: JSX.Element[] = []
            
            // Calculate visible area considering scale and position
            const startX = Math.floor((-position.x / scale) / gridSize) * gridSize - gridSize
            const startY = Math.floor((-position.y / scale) / gridSize) * gridSize - gridSize
            const endX = startX + (dimensions.width / scale) + gridSize * 2
            const endY = startY + (dimensions.height / scale) + gridSize * 2
            
            // Generate dots in visible area
            for (let x = startX; x < endX; x += gridSize) {
              for (let y = startY; y < endY; y += gridSize) {
                dots.push(
                  <Circle
                    key={`${x}-${y}`}
                    x={x}
                    y={y}
                    radius={dotRadius}
                    fill="#E3E1DE"
                    listening={false}
                  />
                )
              }
            }
            
            return dots
          }, [position.x, position.y, scale, dimensions.width, dimensions.height])}
        </Layer>
        
        <Layer>
          {/* Saved elements */}
          {elements.map((element) => renderElement(element))}

          {/* Current drawing element */}
          {currentElement && renderElement(currentElement)}

          {/* Transformer for selected element (only for non-item elements) */}
          {selectedId && (() => {
            const selectedElement = elements.find(el => el.id === selectedId)
            // Don't show transformer for item elements (images and text items)
            if (selectedElement && selectedElement.type === 'item') {
              return null
            }
            return <Transformer ref={transformerRef} />
          })()}
        </Layer>
      </Stage>

      {/* Instructions */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-black/70 px-4 py-2 text-sm text-white">
        {selectedTool === 'select' && 'Click to select • Drag to move • Drag corners to resize • Delete/Backspace to remove • Cmd+V to paste'}
        {selectedTool === 'rectangle' && 'Click and drag to draw a rectangle'}
        {selectedTool === 'ellipse' && 'Click and drag to draw an ellipse'}
        {selectedTool === 'line' && 'Click and drag to draw a line'}
        {selectedTool === 'arrow' && 'Click and drag to draw an arrow'}
        {selectedTool === 'text' && 'Click to add text • Cmd+V to paste text'}
        {selectedTool === 'pen' && 'Click and drag to draw freehand'}
        {selectedTool === 'item' && 'Click to add a note • Cmd+V to paste'}
      </div>
    </div>
  )
}

