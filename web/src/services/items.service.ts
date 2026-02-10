import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore'
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { db, storage } from '@/lib/firebase'
import type { Item, ItemType, AddedVia } from '@/types'

export class ItemsService {
  static async createTextItem(
    goalId: string,
    text: string,
    userId: string,
    addedVia: AddedVia = 'manual',
    sourceApp?: string,
    sourceURL?: string,
    sourceAppIcon?: string
  ): Promise<string> {
    try {
      const itemRef = await addDoc(
        collection(db, 'goals', goalId, 'items'),
        {
          type: 'text',
          text,
          imagePath: null,
          thumbPath: null,
          sourceApp: sourceApp || null,
          sourceURL: sourceURL || null,
          sourceAppIcon: sourceAppIcon || null,
          addedBy: userId,
          addedVia,
          createdAt: serverTimestamp(),
        }
      )

      return itemRef.id
    } catch (error) {
      console.error('Error creating text item:', error)
      throw error
    }
  }

  static async createImageItem(
    goalId: string,
    imageFile: File,
    userId: string,
    addedVia: AddedVia = 'manual',
    sourceApp?: string,
    sourceURL?: string,
    sourceAppIcon?: string
  ): Promise<string> {
    try {
      // Generate unique filename
      const filename = `${Date.now()}_${imageFile.name}`
      const imagePath = `images/${goalId}/${filename}`
      const thumbPath = `thumbs/${goalId}/${filename}`

      // Upload image to Firebase Storage
      const imageRef = ref(storage, imagePath)
      await uploadBytes(imageRef, imageFile)

      // TODO: Generate and upload thumbnail
      // For now, we'll use the same image as thumb

      const itemRef = await addDoc(
        collection(db, 'goals', goalId, 'items'),
        {
          type: 'image',
          text: null,
          imagePath,
          thumbPath: imagePath, // Use full image for now
          sourceApp: sourceApp || null,
          sourceURL: sourceURL || null,
          sourceAppIcon: sourceAppIcon || null,
          addedBy: userId,
          addedVia,
          createdAt: serverTimestamp(),
        }
      )

      return itemRef.id
    } catch (error) {
      console.error('Error creating image item:', error)
      throw error
    }
  }

  static async getItems(goalId: string): Promise<Item[]> {
    try {
      const itemsQuery = query(
        collection(db, 'goals', goalId, 'items'),
        orderBy('createdAt', 'desc')
      )

      const snapshot = await getDocs(itemsQuery)
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        goalId,
        ...doc.data(),
      })) as Item[]
    } catch (error) {
      console.error('Error getting items:', error)
      throw error
    }
  }

  static subscribeToItems(
    goalId: string,
    callback: (items: Item[]) => void
  ): () => void {
    const itemsQuery = query(
      collection(db, 'goals', goalId, 'items'),
      orderBy('createdAt', 'desc')
    )

    return onSnapshot(itemsQuery, (snapshot) => {
      const items = snapshot.docs.map((doc) => ({
        id: doc.id,
        goalId,
        ...doc.data(),
      })) as Item[]
      callback(items)
    })
  }

  static async deleteItem(goalId: string, itemId: string): Promise<void> {
    try {
      const itemRef = doc(db, 'goals', goalId, 'items', itemId)
      await deleteDoc(itemRef)
      
      // TODO: Delete associated storage files (image, thumb)
    } catch (error) {
      console.error('Error deleting item:', error)
      throw error
    }
  }

  static async getImageUrl(imagePath: string): Promise<string> {
    try {
      const imageRef = ref(storage, imagePath)
      return await getDownloadURL(imageRef)
    } catch (error) {
      console.error('Error getting image URL:', error)
      throw error
    }
  }
}

