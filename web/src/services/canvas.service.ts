import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { CanvasElement, CanvasElementKind } from '@/types'

export class CanvasService {
  static async createOrUpdateElement(
    goalId: string,
    elementId: string,
    element: Partial<CanvasElement>
  ): Promise<void> {
    try {
      const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)
      
      await setDoc(
        elementRef,
        {
          ...element,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    } catch (error) {
      console.error('Error creating/updating canvas element:', error)
      throw error
    }
  }

  static async createElement(
    goalId: string,
    itemId: string | null,
    kind: CanvasElementKind,
    x: number,
    y: number,
    width: number,
    height: number
  ): Promise<string> {
    try {
      const elementId = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
      const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)

      await setDoc(elementRef, {
        itemId,
        kind,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex: 0,
        groupId: null,
        style: {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      return elementId
    } catch (error) {
      console.error('Error creating canvas element:', error)
      throw error
    }
  }

  static async updateElementPosition(
    goalId: string,
    elementId: string,
    x: number,
    y: number
  ): Promise<void> {
    try {
      const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)
      await setDoc(
        elementRef,
        {
          x,
          y,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    } catch (error) {
      console.error('Error updating element position:', error)
      throw error
    }
  }

  static async updateElementSize(
    goalId: string,
    elementId: string,
    width: number,
    height: number
  ): Promise<void> {
    try {
      const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)
      await setDoc(
        elementRef,
        {
          width,
          height,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    } catch (error) {
      console.error('Error updating element size:', error)
      throw error
    }
  }

  static async deleteElement(goalId: string, elementId: string): Promise<void> {
    try {
      const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)
      await deleteDoc(elementRef)
    } catch (error) {
      console.error('Error deleting canvas element:', error)
      throw error
    }
  }

  static async getElements(goalId: string): Promise<CanvasElement[]> {
    try {
      const elementsQuery = query(
        collection(db, 'goals', goalId, 'canvas'),
        orderBy('zIndex', 'asc')
      )

      const snapshot = await getDocs(elementsQuery)
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        goalId,
        ...doc.data(),
      })) as CanvasElement[]
    } catch (error) {
      console.error('Error getting canvas elements:', error)
      throw error
    }
  }

  static subscribeToElements(
    goalId: string,
    callback: (elements: CanvasElement[]) => void
  ): () => void {
    const elementsQuery = query(
      collection(db, 'goals', goalId, 'canvas'),
      orderBy('zIndex', 'asc')
    )

    return onSnapshot(elementsQuery, (snapshot) => {
      const elements = snapshot.docs.map((doc) => ({
        id: doc.id,
        goalId,
        ...doc.data(),
      })) as CanvasElement[]
      callback(elements)
    })
  }

  static async batchUpdateElements(
    goalId: string,
    updates: { elementId: string; changes: Partial<CanvasElement> }[]
  ): Promise<void> {
    try {
      const batch = writeBatch(db)

      updates.forEach(({ elementId, changes }) => {
        const elementRef = doc(db, 'goals', goalId, 'canvas', elementId)
        batch.update(elementRef, {
          ...changes,
          updatedAt: serverTimestamp(),
        })
      })

      await batch.commit()
    } catch (error) {
      console.error('Error batch updating elements:', error)
      throw error
    }
  }
}

