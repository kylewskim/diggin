import { 
  signInWithPopup, 
  signOut as firebaseSignOut,
  User as FirebaseUser,
  onAuthStateChanged 
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, googleProvider, db } from '@/lib/firebase'
import type { User } from '@/types'

export class AuthService {
  static async signInWithGoogle(): Promise<User> {
    try {
      const result = await signInWithPopup(auth, googleProvider)
      const user = result.user
      
      // Create or update user document
      await this.createOrUpdateUser(user)
      
      // Return user data
      return await this.getUserData(user.uid)
    } catch (error) {
      console.error('Error signing in with Google:', error)
      throw error
    }
  }

  static async signOut(): Promise<void> {
    try {
      await firebaseSignOut(auth)
    } catch (error) {
      console.error('Error signing out:', error)
      throw error
    }
  }

  static onAuthStateChanged(callback: (user: FirebaseUser | null) => void): () => void {
    return onAuthStateChanged(auth, callback)
  }

  static async getCurrentUser(): Promise<User | null> {
    const firebaseUser = auth.currentUser
    if (!firebaseUser) return null
    
    // Ensure user document exists
    await this.createOrUpdateUser(firebaseUser)
    
    return await this.getUserData(firebaseUser.uid)
  }

  private static async createOrUpdateUser(firebaseUser: FirebaseUser): Promise<void> {
    const userRef = doc(db, 'users', firebaseUser.uid)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) {
      // Create new user
      await setDoc(userRef, {
        displayName: firebaseUser.displayName || 'Unknown User',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || null,
        createdAt: serverTimestamp(),
      })
    } else {
      // Update existing user (in case profile info changed)
      await setDoc(
        userRef,
        {
          displayName: firebaseUser.displayName || 'Unknown User',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL || null,
        },
        { merge: true }
      )
    }
  }

  private static async getUserData(uid: string): Promise<User> {
    const userRef = doc(db, 'users', uid)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) {
      throw new Error('User not found')
    }

    return {
      id: uid,
      ...userSnap.data(),
    } as User
  }
}

