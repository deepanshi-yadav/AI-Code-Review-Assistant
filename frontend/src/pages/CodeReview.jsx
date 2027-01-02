import { useState } from 'react'
import { supabase } from '../supabaseClient'

function CodeReview({ user, onBack }) {
  const [language, setLanguage] = useState('JavaScript')
  const [code, setCode] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [sourceFile, setSourceFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)

  const languageExtensions = {
    js: 'JavaScript',
    jsx: 'JavaScript',
    mjs: 'JavaScript',
    cjs: 'JavaScript',
    ts: 'TypeScript',
    tsx: 'TypeScript',
    py: 'Python',
    java: 'Java',
    cpp: 'C++',
    cc: 'C++',
    cxx: 'C++',
    c: 'C',
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setError('')
    setSuccess('')
    setResult(null)
    setCopied(false)

    const extension = file.name.split('.').pop()?.toLowerCase()

    if (!extension || !languageExtensions[extension]) {
      setError('Unsupported file type. Please upload a supported source code file.')
      e.target.value = ''
      return
    }

    if (file.size > 1024 * 1024) {
      setError('File size must be less than 1 MB.')
      e.target.value = ''
      return
    }

    try {
      const fileContent = await file.text()

      if (!fileContent.trim()) {
        setError('The selected file is empty.')
        e.target.value = ''
        return
      }

      setCode(fileContent)
      setSelectedFile(file.name)
      setSourceFile(file)
      setLanguage(languageExtensions[extension])
      setSuccess(`File "${file.name}" loaded successfully.`)
    } catch {
      setError('Unable to read the selected file.')
      e.target.value = ''
    }
  }

  function handleRemoveFile() {
    setSelectedFile(null)
    setSourceFile(null)
    setCode('')
    setSuccess('')
  }

  async function handleSubmit(e) {
    e.preventDefault()

    setError('')
    setSuccess('')
    setResult(null)
    setCopied(false)

    if (!code.trim()) {
      setError('Please enter your code or upload a source file.')
      return
    }

    setLoading(true)
    let uploadedFilePath = null

    try {
      let pythonAnalysis = null
      let javaAnalysis = null
      let cppAnalysis = null

      // Python Pylint Analysis
      if (language === 'Python') {
        const response = await fetch('https://python-code-analyzer-gvu8.onrender.com/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        })

        if (!response.ok) {
          throw new Error('Python static analysis failed.')
        }

        pythonAnalysis = await response.json()

        if (!pythonAnalysis.success) {
          throw new Error(pythonAnalysis.error || 'Python analysis failed.')
        }
      }

      // Java Checkstyle Analysis
      if (language === 'Java') {
        const response = await fetch('https://java-code-analyzer.onrender.com/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        })

        if (!response.ok) {
          throw new Error('Java static analysis failed.')
        }

        javaAnalysis = await response.json()

        if (!javaAnalysis.success) {
          throw new Error(javaAnalysis.error || 'Java analysis failed.')
        }
      }

      // C and C++ Cppcheck Analysis
      if (language === 'C' || language === 'C++') {
        const response = await fetch('https://cpp-code-analyzer.onrender.com/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, language }),
        })

        if (!response.ok) {
          throw new Error(`${language} static analysis failed.`)
        }

        cppAnalysis = await response.json()

        if (!cppAnalysis.success) {
          throw new Error(cppAnalysis.error || `${language} analysis failed.`)
        }

        // Remove Cppcheck informational checker report
        const actualIssues = (cppAnalysis.issues || []).filter(
          (issue) => issue.rule !== 'checkersReport'
        )

        cppAnalysis = {
          ...cppAnalysis,
          issues: actualIssues,
          errors: actualIssues.filter(
            (issue) => issue.severity === 'error'
          ),
          warnings: actualIssues.filter(
            (issue) => issue.severity === 'warning'
          ),
          totalIssues: actualIssues.length,
        }
      }

      // AI Code Review
      const { data, error: functionError } =
        await supabase.functions.invoke('ai-code-review', {
          body: { code, language },
        })

      if (functionError) {
        console.error('Edge Function Error:', functionError)

        if (functionError.context) {
          try {
            const responseBody = await functionError.context.json()
            throw new Error(responseBody.error || functionError.message)
          } catch (readError) {
            if (readError.message !== functionError.message) {
              throw readError
            }
          }
        }

        throw new Error(functionError.message)
      }

      if (data?.error) {
        throw new Error(data.error)
      }

      if (!data?.aiReview) {
        throw new Error('AI review was not returned.')
      }

      const analysisResult =
        language === 'Python'
          ? pythonAnalysis
          : language === 'Java'
            ? javaAnalysis
            : language === 'C' || language === 'C++'
              ? cppAnalysis
              : data.analysis

      const aiReview = data.aiReview

      // Upload Original Source File
      if (sourceFile) {
        const safeFileName = sourceFile.name.replace(
          /[^a-zA-Z0-9._-]/g,
          '_'
        )

        const filePath =
          `${user.id}/${crypto.randomUUID()}-${safeFileName}`

        const { error: uploadError } = await supabase.storage
          .from('code-files')
          .upload(filePath, sourceFile, {
            cacheControl: '3600',
            contentType: sourceFile.type || 'text/plain',
            upsert: false,
          })

        if (uploadError) {
          throw new Error(`File upload failed: ${uploadError.message}`)
        }

        uploadedFilePath = filePath
      }

      // Save Review
      const { data: review, error: reviewError } = await supabase
        .from('reviews')
        .insert({
          user_id: user.id,
          language,
          submitted_code: code,
          source_file_path: uploadedFilePath,
          status: 'pending',
        })
        .select('id')
        .single()

      if (reviewError) {
        throw new Error(reviewError.message)
      }

      // Prepare Static Analysis Findings
      const findings = []

      if (analysisResult?.issues?.length > 0) {
        analysisResult.issues.forEach((issue) => {
          findings.push({
            review_id: review.id,
            finding_type: issue.rule || 'static_analysis',
            severity: issue.severity,
            title: issue.rule || 'Code Issue',
            description: issue.message,
            line_number: issue.line ?? null,
            suggestion: null,
          })
        })
      }

      // Prepare AI Findings
      const aiCategories = [
        { key: 'bugs', type: 'bug', severity: 'warning' },
        { key: 'optimizations', type: 'optimization', severity: 'info' },
        { key: 'security_issues', type: 'security', severity: 'warning' },
        { key: 'suggestions', type: 'suggestion', severity: 'info' },
      ]

      aiCategories.forEach((category) => {
        const items = aiReview[category.key]

        if (Array.isArray(items)) {
          items.forEach((item) => {
            findings.push({
              review_id: review.id,
              finding_type: category.type,
              severity: category.severity,
              title: category.type.replace('_', ' '),
              description: item,
              line_number: null,
              suggestion: null,
            })
          })
        }
      })

      // Save Findings
      if (findings.length > 0) {
        const { error: findingsError } = await supabase
          .from('review_findings')
          .insert(findings)

        if (findingsError) {
          throw new Error(
            `Review created, but findings could not be saved: ${findingsError.message}`
          )
        }
      }

      // Update Review
      const { error: updateError } = await supabase
        .from('reviews')
        .update({
          ai_review: JSON.stringify(aiReview),
          improved_code: aiReview.improved_code || null,
          time_complexity: aiReview.time_complexity || null,
          space_complexity: aiReview.space_complexity || null,
          status: 'completed',
        })
        .eq('id', review.id)
        .eq('user_id', user.id)

      if (updateError) {
        throw new Error(
          `Analysis saved, but review status could not be updated: ${updateError.message}`
        )
      }

      setResult({ analysis: analysisResult, aiReview })

      setSuccess(
        sourceFile
          ? 'AI review completed and source file uploaded successfully!'
          : 'AI code review completed and saved successfully!'
      )

      setCode('')
      setSelectedFile(null)
      setSourceFile(null)

    } catch (err) {
      console.error('Code Review Error:', err)

      if (uploadedFilePath) {
        const { error: cleanupError } = await supabase.storage
          .from('code-files')
          .remove([uploadedFilePath])

        if (cleanupError) {
          console.error('Storage cleanup error:', cleanupError)
        }
      }

      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(result.aiReview.improved_code)
      setCopied(true)
    } catch {
      setError('Unable to copy code. Please select and copy it manually.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-white md:px-10">
      <div className="mx-auto max-w-5xl">

        <button
          onClick={onBack}
          className="mb-8 rounded-lg bg-slate-700 px-5 py-2 hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold">New Code Review</h1>

        <p className="mt-2 text-slate-400">
          Analyze your code using static analysis and AI.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">

          <div>
            <label className="mb-2 block font-medium">
              Programming Language
            </label>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            >
              <option>JavaScript</option>
              <option>TypeScript</option>
              <option>Python</option>
              <option>Java</option>
              <option>C++</option>
              <option>C</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-700 bg-slate-800 p-5">
            <label className="mb-3 block font-medium">
              Upload Source Code File
            </label>

            <input
              type="file"
              accept=".js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.java,.cpp,.cc,.cxx,.c"
              onChange={handleFileUpload}
              disabled={loading}
              className="block w-full cursor-pointer text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-blue-700"
            />

            <p className="mt-3 text-xs text-slate-400">
              Supported files: JS, JSX, TS, TSX, Python, Java, C++, C.
              Maximum size: 1 MB.
            </p>

            {selectedFile && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 p-3">
                <p className="break-all text-sm text-green-400">
                  Selected: {selectedFile}
                </p>

                <button
                  type="button"
                  onClick={handleRemoveFile}
                  disabled={loading}
                  className="text-sm text-red-400 hover:text-red-300"
                >
                  Remove File
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block font-medium">
              Or Paste Your Code
            </label>

            <textarea
              value={code}
              onChange={(e) => {
                setCode(e.target.value)
                setSourceFile(null)
                setSelectedFile(null)
              }}
              placeholder="Paste your source code here or upload a file above..."
              rows={16}
              className="w-full rounded-lg border border-slate-600 bg-slate-900 p-4 font-mono text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <p className="break-words rounded-lg bg-red-950 p-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {success && (
            <p className="rounded-lg bg-green-950 p-3 text-sm text-green-300">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-8 py-3 font-semibold hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? 'Analyzing Code...' : 'Submit Code'}
          </button>
        </form>

        {result && (
          <div className="mt-10 space-y-6">
            <h2 className="text-2xl font-bold">Code Review Results</h2>

            {result.analysis && (
              <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
                <h3 className="text-xl font-bold">
                  Static Analysis Results
                  {language === 'Python' && ' (Pylint)'}
                  {language === 'Java' && ' (Checkstyle)'}
                  {(language === 'C' || language === 'C++') && ' (Cppcheck)'}
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-slate-800 p-4">
                    <p className="text-sm text-slate-400">Total Issues</p>
                    <p className="mt-1 text-2xl font-bold">
                      {result.analysis.totalIssues ?? result.analysis.issues?.length ?? 0}
                    </p>
                  </div>

                  <div className="rounded-lg bg-red-950 p-4">
                    <p className="text-sm text-red-300">Errors</p>
                    <p className="mt-1 text-2xl font-bold">
                      {result.analysis.errors?.length || 0}
                    </p>
                  </div>

                  <div className="rounded-lg bg-yellow-950 p-4">
                    <p className="text-sm text-yellow-300">Warnings</p>
                    <p className="mt-1 text-2xl font-bold">
                      {result.analysis.warnings?.length || 0}
                    </p>
                  </div>
                </div>

                {result.analysis.issues?.map((issue, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-slate-700 bg-slate-800 p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{issue.rule || 'Code Issue'}</strong>
                      <span className="text-sm text-yellow-300">
                        {issue.severity}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-300">
                      {issue.message}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                      Line: {issue.line ?? 'N/A'} |
                      Column: {issue.column ?? 'N/A'}
                    </p>
                  </div>
                ))}
              </section>
            )}

            <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5">
              <h3 className="text-xl font-bold">AI Review Summary</h3>
              <p className="text-slate-300">{result.aiReview.summary}</p>
            </section>

            {[
              { title: 'Bugs', key: 'bugs' },
              { title: 'Optimization Suggestions', key: 'optimizations' },
              { title: 'Security Issues', key: 'security_issues' },
              { title: 'Best Practice Suggestions', key: 'suggestions' },
            ].map((section) => (
              <section
                key={section.key}
                className="rounded-xl border border-slate-700 bg-slate-900 p-5"
              >
                <h3 className="mb-3 text-lg font-bold">{section.title}</h3>

                {result.aiReview[section.key]?.length > 0 ? (
                  <ul className="list-disc space-y-2 pl-5 text-sm text-slate-300">
                    {result.aiReview[section.key].map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-400">
                    No issues identified.
                  </p>
                )}
              </section>
            ))}

            <section className="rounded-xl border border-slate-700 bg-slate-900 p-5">
              <h3 className="mb-3 text-xl font-bold">Complexity Analysis</h3>

              <p className="mb-3 text-slate-300">
                <strong>Time Complexity:</strong>{' '}
                {result.aiReview.time_complexity || 'Not available'}
              </p>

              <p className="text-slate-300">
                <strong>Space Complexity:</strong>{' '}
                {result.aiReview.space_complexity || 'Not available'}
              </p>
            </section>

            <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-5">
              <h3 className="text-xl font-bold">Improved Code</h3>

              <p className="text-sm text-slate-400">
                This is an AI-generated suggestion. Your original code remains unchanged.
              </p>

              <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm text-green-300">
                <code>
                  {result.aiReview.improved_code || 'No improved code returned.'}
                </code>
              </pre>

              {result.aiReview.improved_code && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="rounded-lg bg-blue-600 px-5 py-2 font-medium hover:bg-blue-700"
                >
                  {copied ? 'Copied!' : 'Copy Improved Code'}
                </button>
              )}
            </section>

            <p className="rounded-lg bg-green-950 p-4 text-green-300">
              Review saved successfully. Status: Completed
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default CodeReview