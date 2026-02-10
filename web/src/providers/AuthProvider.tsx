import { useEffect } from 'react'
import { User as FirebaseUser } from 'firebase/auth'
import { useAuthStore } from '@/stores/auth.store'
import { AuthService } from '@/services/auth.service'

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { setUser, setLoading } = useAuthStore()

  useEffect(() => {
    const unsubscribe = AuthService.onAuthStateChanged(
      async (firebaseUser: FirebaseUser | null) => {
        if (firebaseUser) {
          try {
            const user = await AuthService.getCurrentUser()
            setUser(user)
          } catch (error) {
            console.error('Error loading user:', error)
            setUser(null)
          }
        } else {
          setUser(null)
        }
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [setUser, setLoading])

  return <>{children}</>
}

