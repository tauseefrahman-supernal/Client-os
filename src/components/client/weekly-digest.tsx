'use client'

import { useState, useEffect } from 'react'
import { format, parseISO } from 'date-fns'
import { FileText, Loader2, Sparkles, Calendar } from 'lucide-react'
import ReactMarkdown from 'react-markdown'

interface WeeklyDigest {
  id: string
  week_start: string
  week_end: string
  digest_content: string
  meetings_count: number
  hours_logged: number
  created_at: string
}

interface WeeklyDigestProps {
  dealId: string
}

export function WeeklyDigest({ dealId }: WeeklyDigestProps) {
  const [digests, setDigests] = useState<WeeklyDigest[]>([])
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadDigests()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealId])

  async function loadDigests() {
    try {
      setLoading(true)
      const response = await fetch(`/api/deals/${dealId}/digest`)
      const data = await response.json()

      if (response.ok) {
        setDigests(data.digests || [])
      } else {
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to load digests')
    } finally {
      setLoading(false)
    }
  }

  async function generateDigest() {
    try {
      setGenerating(true)
      setError(null)

      const response = await fetch(`/api/deals/${dealId}/digest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          weekStart: new Date().toISOString(),
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setDigests([data.digest, ...digests])
      } else {
        setError(data.error || 'Failed to generate digest')
      }
    } catch (err) {
      setError('Failed to generate digest')
    } finally {
      setGenerating(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" />
        <p className="mt-2 text-sm text-gray-500">Loading digests...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Generate button */}
      <div className="flex items-center justify-between rounded-lg border bg-gradient-to-r from-indigo-50 to-purple-50 p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-indigo-100 p-2">
            <Sparkles className="h-5 w-5 text-indigo-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">AI Weekly Digest</h3>
            <p className="text-sm text-gray-600">
              Generate a summary of this week&apos;s progress
            </p>
          </div>
        </div>
        <button
          onClick={generateDigest}
          disabled={generating}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Digest
            </>
          )}
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Digests list */}
      {digests.length === 0 ? (
        <div className="rounded-lg border bg-white p-8 text-center">
          <FileText className="mx-auto h-12 w-12 text-gray-400" />
          <p className="mt-2 text-gray-500">
            No digests generated yet. Click &quot;Generate Digest&quot; to create one.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {digests.map((digest) => (
            <div key={digest.id} className="rounded-lg border bg-white p-6">
              {/* Header */}
              <div className="mb-4 flex items-start justify-between border-b pb-4">
                <div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {format(parseISO(digest.week_start), 'MMM d')} -{' '}
                      {format(parseISO(digest.week_end), 'MMM d, yyyy')}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-4 text-sm text-gray-600">
                    <span>{digest.meetings_count} meetings</span>
                    <span>•</span>
                    <span>{Math.round(digest.hours_logged)} hours logged</span>
                  </div>
                </div>
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">
                  AI Generated
                </span>
              </div>

              {/* Content */}
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{digest.digest_content}</ReactMarkdown>
              </div>

              {/* Footer */}
              <div className="mt-4 border-t pt-3 text-xs text-gray-500">
                Generated on {format(parseISO(digest.created_at), 'PPP')}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
