
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

function ReviewHistory({ user, onBack }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const [selectedReview, setSelectedReview] = useState(null)
  const [findings, setFindings] = useState([])
  const [loadingDetails, setLoadingDetails] = useState(false)

  useEffect(() => {
    async function fetchReviews() {
      if (!user?.id) {
        setError('User information not available.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      try {
        const { data, error: fetchError } = await supabase
          .from('reviews')
          .select(`
            id,
            language,
            status,
            created_at,
            submitted_code,
            ai_review,
            improved_code,
            time_complexity,
            space_complexity
          `)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })

        if (fetchError) throw fetchError

        setReviews(data || [])
      } catch (err) {
        setError(err.message || 'Unable to load review history.')
      } finally {
        setLoading(false)
      }
    }

    fetchReviews()
  }, [user])

  async function handleViewDetails(review) {
    setSelectedReview(review)
    setFindings([])
    setLoadingDetails(true)
    setError('')

    try {
      const { data, error: findingsError } = await supabase
        .from('review_findings')
        .select('*')
        .eq('review_id', review.id)
        .order('created_at', { ascending: true })

      if (findingsError) throw findingsError

      setFindings(data || [])
    } catch (err) {
      setError(err.message || 'Unable to load review findings.')
    } finally {
      setLoadingDetails(false)
    }
  }

  async function handleDelete(reviewId) {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this review?'
    )

    if (!confirmed) return

    setError('')

    const { error: deleteError } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', user.id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setReviews((previousReviews) =>
      previousReviews.filter((review) => review.id !== reviewId)
    )

    if (selectedReview?.id === reviewId) {
      setSelectedReview(null)
    }
  }

  async function handleCopy(code) {
    try {
      await navigator.clipboard.writeText(code)
      alert('Improved code copied successfully!')
    } catch {
      alert('Unable to copy code. Please copy it manually.')
    }
  }

  const filteredReviews = reviews.filter((review) =>
    (review.language || '')
      .toLowerCase()
      .includes(search.toLowerCase().trim())
  )

  let aiReview = null

  if (selectedReview?.ai_review) {
    try {
      aiReview = typeof selectedReview.ai_review === 'string'
        ? JSON.parse(selectedReview.ai_review)
        : selectedReview.ai_review
    } catch {
      aiReview = null
    }
  }

  if (selectedReview) {
    return (
      <div className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
        <div className="mx-auto max-w-6xl">

          <button
            onClick={() => {
              setSelectedReview(null)
              setError('')
            }}
            className="mb-8 rounded-lg bg-slate-700 px-5 py-2 hover:bg-slate-600"
          >
            ← Back to Review History
          </button>

          <h1 className="text-3xl font-bold">
            Review Details
          </h1>

          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800 p-5">
            <h2 className="text-xl font-semibold">
              {selectedReview.language} Review
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Date: {new Date(selectedReview.created_at).toLocaleString()}
            </p>

            <p className="mt-2 text-sm">
              Status: <span className="text-green-400">
                {selectedReview.status}
              </span>
            </p>
          </div>

          {error && (
            <p className="mt-5 break-words rounded-lg bg-red-950 p-3 text-red-300">
              {error}
            </p>
          )}

          {loadingDetails ? (
            <p className="mt-8 text-slate-400">
              Loading review details...
            </p>
          ) : (
            <>
              <section className="mt-8 rounded-xl border border-slate-700 bg-slate-800 p-6">
                <h2 className="text-xl font-bold">
                  Original Submitted Code
                </h2>

                <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-200">
                  <code>{selectedReview.submitted_code || 'No original code available.'}</code>
                </pre>
              </section>

              <section className="mt-8 rounded-xl border border-slate-700 bg-slate-800 p-6">
                <h2 className="text-xl font-bold">
                  Static Analysis Findings
                </h2>

                {findings.length === 0 ? (
                  <p className="mt-4 text-slate-400">
                    No saved findings available.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {findings.map((finding) => (
                      <div
                        key={finding.id}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-4"
                      >
                        <div className="flex flex-wrap justify-between gap-2">
                          <h3 className="font-semibold">
                            {finding.title || finding.finding_type}
                          </h3>

                          <span className="text-sm text-yellow-400">
                            {finding.severity}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-slate-300">
                          {finding.description}
                        </p>

                        {finding.line_number && (
                          <p className="mt-2 text-xs text-slate-400">
                            Line: {finding.line_number}
                          </p>
                        )}

                        {finding.suggestion && (
                          <p className="mt-2 text-sm text-blue-300">
                            Suggestion: {finding.suggestion}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="mt-8 rounded-xl border border-slate-700 bg-slate-800 p-6">
                <h2 className="text-xl font-bold">
                  AI Review Report
                </h2>

                {aiReview ? (
                  <>
                    <div className="mt-4">
                      <h3 className="font-semibold text-blue-300">
                        Summary
                      </h3>
                      <p className="mt-2 text-slate-300">
                        {aiReview.summary || 'No summary available.'}
                      </p>
                    </div>

                    {[
                      { title: 'Bugs', items: aiReview.bugs },
                      { title: 'Optimizations', items: aiReview.optimizations },
                      { title: 'Security Issues', items: aiReview.security_issues },
                      { title: 'Best Practice Suggestions', items: aiReview.suggestions },
                    ].map((section) => (
                      <div key={section.title} className="mt-6">
                        <h3 className="font-semibold text-blue-300">
                          {section.title}
                        </h3>

                        {Array.isArray(section.items) && section.items.length > 0 ? (
                          <ul className="mt-2 list-disc space-y-2 pl-5 text-slate-300">
                            {section.items.map((item, index) => (
                              <li key={index}>{item}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-slate-400">
                            No issues reported.
                          </p>
                        )}
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="mt-4 text-slate-400">
                    AI review report is not available or could not be read.
                  </p>
                )}
              </section>

              <section className="mt-8 grid gap-5 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-700 bg-slate-800 p-6">
                  <h2 className="font-bold">Time Complexity</h2>
                  <p className="mt-3 text-slate-300">
                    {selectedReview.time_complexity || aiReview?.time_complexity || 'Not available'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-800 p-6">
                  <h2 className="font-bold">Space Complexity</h2>
                  <p className="mt-3 text-slate-300">
                    {selectedReview.space_complexity || aiReview?.space_complexity || 'Not available'}
                  </p>
                </div>
              </section>

              <section className="mt-8 rounded-xl border border-slate-700 bg-slate-800 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">
                    Improved Code
                  </h2>

                  {selectedReview.improved_code && (
                    <button
                      onClick={() => handleCopy(selectedReview.improved_code)}
                      className="rounded-lg bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700"
                    >
                      Copy Improved Code
                    </button>
                  )}
                </div>

                <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-200">
                  <code>
                    {selectedReview.improved_code || aiReview?.improved_code || 'Improved code is not available.'}
                  </code>
                </pre>
              </section>
            </>
          )}

        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
      <div className="mx-auto max-w-6xl">

        <button
          onClick={onBack}
          className="mb-8 rounded-lg bg-slate-700 px-5 py-2 hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold">
          Review History
        </h1>

        <p className="mt-2 text-slate-400">
          View and manage all your previous code reviews.
        </p>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by programming language..."
          className="mt-8 w-full rounded-lg border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-blue-500"
        />

        {error && (
          <p className="mt-5 break-words rounded-lg bg-red-950 p-3 text-red-300">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-slate-400">
            Loading review history...
          </p>
        ) : filteredReviews.length === 0 ? (
          <div className="mt-8 rounded-lg bg-slate-800 p-6 text-center">
            <p className="text-slate-300">
              No reviews found.
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {filteredReviews.map((review) => (
              <div
                key={review.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-700 bg-slate-800 p-5"
              >
                <div>
                  <h2 className="text-lg font-semibold">
                    {review.language} Review
                  </h2>

                  <p className="mt-2 text-sm text-slate-400">
                    Date: {new Date(review.created_at).toLocaleString()}
                  </p>

                  <span
                    className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      review.status === 'completed'
                        ? 'bg-green-950 text-green-400'
                        : 'bg-yellow-950 text-yellow-400'
                    }`}
                  >
                    {review.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => handleViewDetails(review)}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium hover:bg-blue-700"
                  >
                    View Details
                  </button>

                  <button
                    onClick={() => handleDelete(review.id)}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium hover:bg-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}

export default ReviewHistory
