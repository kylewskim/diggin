export type ToolType = 
  | 'select'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'text'
  | 'pen'
  | 'item'

export interface Point {
  x: number
  y: number
}

export interface DrawingElement {
  id: string
  type: ToolType
  x: number
  y: number
  width: number
  height: number
  points?: Point[]
  text?: string
  stroke: string
  fill?: string
  strokeWidth: number
  rotation: number
}

