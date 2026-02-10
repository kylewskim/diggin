import { z } from 'zod'
import { Timestamp } from 'firebase/firestore'

// User schema
export const userSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().email(),
  photoURL: z.string().nullable(),
  createdAt: z.instanceof(Timestamp),
})

export type User = z.infer<typeof userSchema>

// Goal schema
export const goalSchema = z.object({
  id: z.string(),
  title: z.string(),
  ownerId: z.string(),
  members: z.array(z.string()),
  durationMin: z.number(),
  startedAt: z.instanceof(Timestamp).nullable(),
  endsAt: z.instanceof(Timestamp).nullable(),
  createdAt: z.instanceof(Timestamp),
  updatedAt: z.instanceof(Timestamp),
})

export type Goal = z.infer<typeof goalSchema>

export type GoalStatus = 'active' | 'upcoming' | 'completed'

// Item schema
export const itemTypeSchema = z.enum(['text', 'image'])
export const addedViaSchema = z.enum(['captured', 'manual'])

export const itemSchema = z.object({
  id: z.string(),
  goalId: z.string(),
  type: itemTypeSchema,
  text: z.string().nullable(),
  imagePath: z.string().nullable(),
  thumbPath: z.string().nullable(),
  sourceApp: z.string().nullable(),
  sourceURL: z.string().nullable(),
  sourceAppIcon: z.string().nullable(),
  addedBy: z.string(),
  addedVia: addedViaSchema,
  createdAt: z.instanceof(Timestamp),
})

export type Item = z.infer<typeof itemSchema>
export type ItemType = z.infer<typeof itemTypeSchema>
export type AddedVia = z.infer<typeof addedViaSchema>

// Canvas element schema
export const canvasElementKindSchema = z.enum(['item', 'shape', 'text'])

export const canvasElementSchema = z.object({
  id: z.string(),
  goalId: z.string(),
  itemId: z.string().nullable(),
  kind: canvasElementKindSchema,
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number().default(0),
  zIndex: z.number().default(0),
  groupId: z.string().nullable(),
  style: z.record(z.unknown()).default({}),
  createdAt: z.instanceof(Timestamp),
  updatedAt: z.instanceof(Timestamp),
})

export type CanvasElement = z.infer<typeof canvasElementSchema>
export type CanvasElementKind = z.infer<typeof canvasElementKindSchema>

// Canvas mode
export type CanvasMode = 'team' | 'personal'

// Clustering
export interface ClusterRequest {
  goalId: string
  numClusters: number
  criteria?: string
}

export interface ClusterGroup {
  id: string
  items: Item[]
  centroid: { x: number; y: number }
  color: string
}

export interface ClusterPreview {
  groups: ClusterGroup[]
  applied: boolean
}

// UI State
export interface ToastMessage {
  title: string
  description?: string
  variant?: 'default' | 'destructive'
}

