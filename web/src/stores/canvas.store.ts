import { create } from 'zustand'
import type { CanvasElement, CanvasMode } from '@/types'

interface CanvasState {
  mode: CanvasMode
  elements: CanvasElement[]
  selectedIds: string[]
  splitView: boolean
  setMode: (mode: CanvasMode) => void
  setElements: (elements: CanvasElement[]) => void
  addElement: (element: CanvasElement) => void
  updateElement: (id: string, changes: Partial<CanvasElement>) => void
  removeElement: (id: string) => void
  setSelectedIds: (ids: string[]) => void
  toggleSplitView: () => void
}

export const useCanvasStore = create<CanvasState>((set) => ({
  mode: 'team',
  elements: [],
  selectedIds: [],
  splitView: false,
  setMode: (mode) => set({ mode }),
  setElements: (elements) => set({ elements }),
  addElement: (element) =>
    set((state) => ({ elements: [...state.elements, element] })),
  updateElement: (id, changes) =>
    set((state) => ({
      elements: state.elements.map((el) =>
        el.id === id ? { ...el, ...changes } : el
      ),
    })),
  removeElement: (id) =>
    set((state) => ({
      elements: state.elements.filter((el) => el.id !== id),
    })),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  toggleSplitView: () => set((state) => {
    console.log('toggleSplitView called, before:', state.splitView)
    const newValue = !state.splitView
    console.log('toggleSplitView, after:', newValue)
    return { splitView: newValue }
  }),
}))

