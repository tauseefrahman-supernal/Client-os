'use client'

import { useState } from 'react'
import { format } from 'date-fns'
import { ChevronDown, ChevronRight, Users, Clock, FileText, Download } from 'lucide-react'

interface Transcript {
  id: string
  title: string
  meeting_date: string
  duration_minutes: number
  participants: string[]
  full_text: string
  summary: string | null
  action_items: string[] | null
  has_scope_changes?: boolean
}

interface TranscriptTimelineProps {
  transcripts: Transcript[]
}

export function TranscriptTimeline({ transcripts }: TranscriptTimelineProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedIds)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedIds(newExpanded)
  }

  const handleDownload = (transcript: Transcript) => {
    const content = `
# ${transcript.title}
Date: ${format(new Date(transcript.meeting_date), 'PPP')}
Duration: ${transcript.duration_minutes} minutes
Participants: ${transcript.participants.join(', ')}

## Summary
${transcript.summary || 'No summary available'}

## Transcript
${transcript.full_text}

${transcript.action_items && transcript.action_items.length > 0 ? `
## Action Items
${transcript.action_items.map((item, i) => `${i + 1}. ${item}`).join('\n')}
` : ''}
    `.trim()

    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${transcript.title.replace(/[^a-z0-9]/gi, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (transcripts.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <FileText className="mx-auto h-12 w-12 text-gray-400" />
        <p className="mt-2 text-gray-500">No transcripts available</p>
      </div>
    )
  }

  // Sort transcripts by date (most recent first)
  const sortedTranscripts = [...transcripts].sort(
    (a, b) => new Date(b.meeting_date).getTime() - new Date(a.meeting_date).getTime()
  )

  return (
    <div className="space-y-4">
      {sortedTranscripts.map((transcript, index) => {
        const isExpanded = expandedIds.has(transcript.id)
        const isLast = index === sortedTranscripts.length - 1

        return (
          <div key={transcript.id} className="relative">
            {/* Timeline line */}
            {!isLast && (
              <div className="absolute left-6 top-16 h-full w-0.5 bg-gray-200" />
            )}

            {/* Transcript card */}
            <div className="relative rounded-lg border bg-white shadow-sm">
              {/* Timeline dot */}
              <div className="absolute -left-3 top-6 h-6 w-6 rounded-full border-4 border-white bg-indigo-600" />

              {/* Card header (always visible) */}
              <button
                onClick={() => toggleExpanded(transcript.id)}
                className="w-full px-6 py-4 text-left transition-colors hover:bg-gray-50"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5 text-gray-400" />
                      ) : (
                        <ChevronRight className="h-5 w-5 text-gray-400" />
                      )}
                      <h3 className="font-semibold text-gray-900">{transcript.title}</h3>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-gray-600">
                      <span className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {format(new Date(transcript.meeting_date), 'PPP')}
                      </span>
                      <span>{transcript.duration_minutes} min</span>
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {transcript.participants.length} participants
                      </span>
                      {transcript.has_scope_changes && (
                        <span className="inline-flex items-center rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
                          Scope changes discussed
                        </span>
                      )}
                    </div>

                    {transcript.summary && !isExpanded && (
                      <p className="mt-2 text-sm text-gray-600 line-clamp-2">
                        {transcript.summary}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDownload(transcript)
                    }}
                    className="ml-4 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    title="Download transcript"
                  >
                    <Download className="h-5 w-5" />
                  </button>
                </div>
              </button>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t px-6 py-4">
                  {/* Participants */}
                  <div className="mb-4">
                    <h4 className="mb-2 text-sm font-semibold text-gray-900">
                      Participants
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {transcript.participants.map((participant, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-indigo-100 px-3 py-1 text-sm text-indigo-700"
                        >
                          {participant}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Summary */}
                  {transcript.summary && (
                    <div className="mb-4">
                      <h4 className="mb-2 text-sm font-semibold text-gray-900">Summary</h4>
                      <p className="text-sm text-gray-700">{transcript.summary}</p>
                    </div>
                  )}

                  {/* Action Items */}
                  {transcript.action_items && transcript.action_items.length > 0 && (
                    <div className="mb-4">
                      <h4 className="mb-2 text-sm font-semibold text-gray-900">
                        Action Items
                      </h4>
                      <ul className="space-y-1">
                        {transcript.action_items.map((item, i) => (
                          <li key={i} className="flex gap-2 text-sm text-gray-700">
                            <span className="text-indigo-600">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Full transcript */}
                  <div>
                    <h4 className="mb-2 text-sm font-semibold text-gray-900">
                      Full Transcript
                    </h4>
                    <div className="max-h-96 overflow-y-auto rounded-lg bg-gray-50 p-4">
                      <p className="whitespace-pre-wrap text-sm text-gray-700">
                        {transcript.full_text}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
