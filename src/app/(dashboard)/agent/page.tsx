'use client'

import { useState, useRef, useEffect } from 'react'
import { Send, Sparkles, RefreshCw, FileText, ChevronDown, ChevronUp } from 'lucide-react'

interface Source {
  transcript_id: string
  title: string
  date: string
  excerpt: string
  client_name: string
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
  confidence?: number
  loading?: boolean
}

const SUGGESTED_QUESTIONS = [
  'What modules are similar between Adam Hodson and Heritage?',
  'Which clients have mentioned lead quality issues?',
  'What did W23 say about their AI employee goals?',
  'Which clients use Retell AI?',
  'What are the most common scope creep patterns across clients?',
  'What were the main action items from recent JetHQ calls?',
]

export default function AgentPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [expandedSources, setExpandedSources] = useState<Set<string>>(new Set())
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const toggleSources = (messageId: string) => {
    setExpandedSources((prev) => {
      const next = new Set(prev)
      if (next.has(messageId)) {
        next.delete(messageId)
      } else {
        next.add(messageId)
      }
      return next
    })
  }

  const askQuestion = async (question: string) => {
    if (!question.trim() || loading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: question,
    }

    const loadingMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      loading: true,
    }

    setMessages((prev) => [...prev, userMessage, loadingMessage])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })

      const data = await res.json()

      if (data.success) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === loadingMessage.id
              ? {
                  ...m,
                  content: data.data.answer,
                  sources: data.data.sources,
                  confidence: data.data.confidence,
                  loading: false,
                }
              : m
          )
        )
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === loadingMessage.id
              ? {
                  ...m,
                  content: `Error: ${data.error || 'Something went wrong. Please try again.'}`,
                  loading: false,
                }
              : m
          )
        )
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingMessage.id
            ? {
                ...m,
                content: 'Failed to reach the AI. Check your connection and try again.',
                loading: false,
              }
            : m
        )
      )
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    askQuestion(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      askQuestion(input)
    }
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 70) return 'text-green-600 bg-green-50'
    if (confidence >= 40) return 'text-yellow-600 bg-yellow-50'
    return 'text-red-600 bg-red-50'
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-8 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Context Agent</h1>
            <p className="text-sm text-gray-500">
              Ask anything about your clients, transcripts, and scopes
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
        {messages.length === 0 ? (
          /* Empty state with suggested questions */
          <div className="mx-auto max-w-2xl">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100">
                <Sparkles className="h-8 w-8 text-indigo-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">What would you like to know?</h2>
              <p className="mt-2 text-gray-500">
                I have access to all your client transcripts, scopes, and delivery data.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {SUGGESTED_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  onClick={() => askQuestion(q)}
                  className="rounded-xl border border-gray-200 bg-white p-4 text-left text-sm text-gray-700 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md"
                >
                  <FileText className="mb-2 h-4 w-4 text-indigo-400" />
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Chat messages */
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((message) => (
              <div key={message.id}>
                {message.role === 'user' ? (
                  /* User message */
                  <div className="flex justify-end">
                    <div className="max-w-xl rounded-2xl bg-indigo-600 px-5 py-3 text-white shadow-sm">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  /* Assistant message */
                  <div className="flex gap-3">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-100">
                      <Sparkles className="h-4 w-4 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <div className="rounded-2xl bg-white px-5 py-4 shadow-sm ring-1 ring-gray-100">
                        {message.loading ? (
                          <div className="flex items-center gap-2 text-gray-400">
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            <span className="text-sm">Searching transcripts...</span>
                          </div>
                        ) : (
                          <>
                            <p className="whitespace-pre-wrap text-gray-800">{message.content}</p>

                            {/* Confidence badge */}
                            {message.confidence !== undefined && (
                              <div className="mt-3">
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getConfidenceColor(message.confidence)}`}
                                >
                                  {message.confidence}% confidence
                                </span>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Sources */}
                      {!message.loading && message.sources && message.sources.length > 0 && (
                        <div className="mt-2">
                          <button
                            onClick={() => toggleSources(message.id)}
                            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {message.sources.length} source
                            {message.sources.length !== 1 ? 's' : ''}
                            {expandedSources.has(message.id) ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>

                          {expandedSources.has(message.id) && (
                            <div className="mt-2 space-y-2">
                              {message.sources.map((source) => (
                                <div
                                  key={source.transcript_id}
                                  className="rounded-lg border border-gray-100 bg-white px-4 py-3 text-sm shadow-sm"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-medium text-gray-800">{source.title}</span>
                                    <span className="flex-shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-600">
                                      {source.client_name}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-xs text-gray-500">{source.date}</div>
                                  {source.excerpt && (
                                    <p className="mt-2 text-xs text-gray-600 line-clamp-2">
                                      {source.excerpt}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 bg-white p-4">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          <div className="flex items-end gap-3 rounded-2xl border border-gray-300 bg-white px-4 py-3 shadow-sm focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your clients, transcripts, or scopes..."
              rows={1}
              className="flex-1 resize-none bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
              style={{ maxHeight: '120px' }}
              disabled={loading}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-gray-400">
            Enter to send · Shift+Enter for new line
          </p>
        </form>
      </div>
    </div>
  )
}
