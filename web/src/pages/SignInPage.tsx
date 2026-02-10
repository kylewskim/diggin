import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { AuthService } from '@/services/auth.service'
import { useToast } from '@/hooks/use-toast'

export function SignInPage() {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true)
      await AuthService.signInWithGoogle()
    } catch (error) {
      console.error('Sign in error:', error)
      toast({
        title: 'Sign in failed',
        description: 'Failed to sign in with Google. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-md space-y-8 rounded-xl bg-white p-10 shadow-2xl">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900">
            Diggin
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Capture, organize, and discover insights from your goals
          </p>
        </div>

        <div className="mt-8">
          <Button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full"
            size="lg"
          >
            {loading ? 'Signing in...' : 'Sign in with Google'}
          </Button>
        </div>

        <p className="mt-4 text-center text-xs text-gray-500">
          By signing in, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  )
}

