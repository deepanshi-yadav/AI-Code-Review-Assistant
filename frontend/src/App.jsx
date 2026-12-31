
import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import CodeReview from './pages/CodeReview'
import ReviewHistory from './pages/ReviewHistory'

function App() {
  const [session, setSession] = useState(null)
  const [page, setPage] = useState(
    window.location.pathname === '/reset-password'
      ? 'reset'
      : 'login'
  )
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession)

      if (event === 'PASSWORD_RECOVERY') {
        setPage('reset')
      }
    })

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  async function handleLogout() {
    await supabase.auth.signOut()
    window.history.replaceState({}, '', '/')
    setPage('login')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        Checking session...
      </div>
    )
  }

  if (page === 'reset') {
    return (
      <ResetPassword
        onBackToLogin={() => {
          window.history.replaceState({}, '', '/')
          setPage('login')
        }}
      />
    )
  }

  if (!session) {
    if (page === 'signup') {
      return <Signup onSwitchToLogin={() => setPage('login')} />
    }

    if (page === 'forgot') {
      return (
        <ForgotPassword onBackToLogin={() => setPage('login')} />
      )
    }

    return (
      <Login
        onSwitchToSignup={() => setPage('signup')}
        onForgotPassword={() => setPage('forgot')}
      />
    )
  }

  if (page === 'new-review') {
    return (
      <CodeReview
        user={session.user}
        onBack={() => setPage('dashboard')}
      />
    )
  }

  if (page === 'history') {
    return (
      <ReviewHistory
        user={session.user}
        onBack={() => setPage('dashboard')}
      />
    )
  }

  return (
    <Dashboard
      user={session.user}
      onLogout={handleLogout}
      onNewReview={() => setPage('new-review')}
      onViewHistory={() => setPage('history')}
    />
  )
}

export default App
