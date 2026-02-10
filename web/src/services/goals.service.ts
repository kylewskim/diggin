import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
  onSnapshot,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Goal, GoalStatus } from '@/types'

export class GoalsService {
  static async createGoal(
    ownerId: string,
    title: string,
    durationMin: number,
    memberEmails: string[] = []
  ): Promise<string> {
    try {
      // TODO: Convert emails to userIds (would need a cloud function or user lookup)
      const members = [ownerId] // Start with owner, add resolved member IDs

      const goalRef = await addDoc(collection(db, 'goals'), {
        title,
        ownerId,
        members,
        durationMin,
        startedAt: null,
        endsAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })

      return goalRef.id
    } catch (error) {
      console.error('Error creating goal:', error)
      throw error
    }
  }

  static async startGoal(goalId: string): Promise<void> {
    try {
      const goalRef = doc(db, 'goals', goalId)
      const goalSnap = await getDoc(goalRef)

      if (!goalSnap.exists()) {
        throw new Error('Goal not found')
      }

      const goal = goalSnap.data() as Goal
      const now = Timestamp.now()
      const endsAt = Timestamp.fromMillis(
        now.toMillis() + goal.durationMin * 60 * 1000
      )

      await updateDoc(goalRef, {
        startedAt: now,
        endsAt: endsAt,
        updatedAt: serverTimestamp(),
      })
    } catch (error) {
      console.error('Error starting goal:', error)
      throw error
    }
  }

  static async stopGoal(goalId: string): Promise<void> {
    try {
      const goalRef = doc(db, 'goals', goalId)
      await updateDoc(goalRef, {
        endsAt: Timestamp.now(),
        updatedAt: serverTimestamp(),
      })
    } catch (error) {
      console.error('Error stopping goal:', error)
      throw error
    }
  }

  static async getGoal(goalId: string): Promise<Goal | null> {
    try {
      const goalRef = doc(db, 'goals', goalId)
      const goalSnap = await getDoc(goalRef)

      if (!goalSnap.exists()) {
        return null
      }

      return {
        id: goalSnap.id,
        ...goalSnap.data(),
      } as Goal
    } catch (error) {
      console.error('Error getting goal:', error)
      throw error
    }
  }

  static async getUserGoals(userId: string): Promise<Goal[]> {
    try {
      const goalsQuery = query(
        collection(db, 'goals'),
        where('members', 'array-contains', userId),
        orderBy('createdAt', 'desc')
      )

      const snapshot = await getDocs(goalsQuery)
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Goal[]
    } catch (error) {
      console.error('Error getting user goals:', error)
      throw error
    }
  }

  static subscribeToGoal(
    goalId: string,
    callback: (goal: Goal | null) => void
  ): () => void {
    const goalRef = doc(db, 'goals', goalId)
    return onSnapshot(goalRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({
          id: snapshot.id,
          ...snapshot.data(),
        } as Goal)
      } else {
        callback(null)
      }
    })
  }

  static subscribeToUserGoals(
    userId: string,
    callback: (goals: Goal[]) => void
  ): () => void {
    const goalsQuery = query(
      collection(db, 'goals'),
      where('members', 'array-contains', userId),
      orderBy('createdAt', 'desc')
    )

    return onSnapshot(goalsQuery, (snapshot) => {
      const goals = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Goal[]
      callback(goals)
    })
  }

  static async deleteGoal(goalId: string): Promise<void> {
    try {
      const goalRef = doc(db, 'goals', goalId)
      await deleteDoc(goalRef)
    } catch (error) {
      console.error('Error deleting goal:', error)
      throw error
    }
  }

  static getGoalStatus(goal: Goal): GoalStatus {
    if (!goal.startedAt) {
      return 'upcoming'
    }

    if (goal.endsAt) {
      const now = Date.now()
      const endsAt = goal.endsAt.toMillis()
      
      if (now < endsAt) {
        return 'active'
      } else {
        return 'completed'
      }
    }

    return 'completed'
  }
}

