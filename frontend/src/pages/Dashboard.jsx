
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

function Dashboard({
  user,
  onLogout,
  onNewReview,
  onViewHistory,
}) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchReviews() {
      const { data, error } = await supabase
        .from('reviews')
        .select('id, language, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5)

      if (error) {
        setError(error.message)
      } else {
        setReviews(data || [])
      }

      setLoading(false)
    }

    fetchReviews()
  }, [user.id])

  const totalReviews = reviews.length

  const completedReviews = reviews.filter(
    (review) => review.status === 'completed'
  ).length

  const pendingReviews = reviews.filter(
    (review) => review.status === 'pending'
  ).length

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
      <div className="mx-auto max-w-6xl">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">
              AI Code Review Assistant
            </h1>

            <p className="mt-2 text-slate-400">
              Welcome, {user.user_metadata?.full_name || user.email}
            </p>
          </div>

          <button
            onClick={onLogout}
            className="rounded-lg bg-red-600 px-5 py-2 font-semibold hover:bg-red-700"
          >
            Logout
          </button>
        </header>

        <section className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">
              Dashboard
            </h2>

            <p className="mt-1 text-slate-400">
              Overview of your code reviews
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={onViewHistory}
              className="rounded-lg bg-slate-700 px-5 py-3 font-semibold hover:bg-slate-600"
            >
              Review History
            </button>

            <button
              onClick={onNewReview}
              className="rounded-lg bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-700"
            >
              + New Code Review
            </button>
          </div>
        </section>

        <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

          <div className="rounded-xl border border-slate-700 bg-slate-800 p-6">
            <p className="text-slate-400">Recent Reviews</p>
            <h3 className="mt-3 text-3xl font-bold">
              {totalReviews}
            </h3>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800 p-6">
            <p className="text-slate-400">Completed Reviews</p>
            <h3 className="mt-3 text-3xl font-bold text-green-400">
              {completedReviews}
            </h3>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800 p-6">
            <p className="text-slate-400">Pending Reviews</p>
            <h3 className="mt-3 text-3xl font-bold text-yellow-400">
              {pendingReviews}
            </h3>
          </div>

        </section>

        <section className="mt-10 rounded-xl border border-slate-700 bg-slate-800 p-6">
          <h2 className="text-xl font-bold">
            Recent Code Reviews
          </h2>

          {loading ? (
            <p className="mt-5 text-slate-400">
              Loading reviews...
            </p>
          ) : error ? (
            <p className="mt-5 text-red-400">
              {error}
            </p>
          ) : reviews.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-slate-300">
                No code reviews yet.
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Start your first code review to see it here.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-600 text-slate-400">
                  <tr>
                    <th className="p-3">Language</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>

                <tbody>
                  {reviews.map((review) => (
                    <tr
                      key={review.id}
                      className="border-b border-slate-700"
                    >
                      <td className="p-3">
                        {review.language}
                      </td>

                      <td className="p-3">
                        <span
                          className={
                            review.status === 'completed'
                              ? 'text-green-400'
                              : 'text-yellow-400'
                          }
                        >
                          {review.status}
                        </span>
                      </td>

                      <td className="p-3">
                        {new Date(
                          review.created_at
                        ).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
    </div>
  )
}

export default Dashboard
