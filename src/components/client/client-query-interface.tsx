'use client'

/**
 * Client Query Interface
 *
 * Chat-like interface for querying a specific client's transcript data
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loader2, Send, AlertCircle, CheckCircle2, Info } from 'lucide-react'

interface QuerySource {
  transcript_id: string
  title: string
  date: string
  excerpt: string
  client_name: string
}

interface QueryResponse {
  answer: string
  sources: QuerySource[]
  confidence: number
}

interface Message {
  id: string
  type: 'question' | 'answer'
  content: string
  confidence?: number
  sources?: QuerySource[]
  timestamp: Date
}

interface ClientQueryInterfaceProps {
  clientId: string
  clientName: string
}

export function ClientQueryInterface({ clientId, clientName }: ClientQueryInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const question = input.trim()
    setInput('')
    setError(null)

    // Add question to messages
    const questionMessage: Message = {
      id: `q-${Date.now()}`,
      type: 'question',
      content: question,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, questionMessage])
    setIsLoading(true)

    try {
      // Call API
      const response = await fetch('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          clientId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to get answer')
      }

      const data: QueryResponse = await response.json()

      // Add answer to messages
      const answerMessage: Message = {
        id: `a-${Date.now()}`,
        type: 'answer',
        content: data.answer,
        confidence: data.confidence,
        sources: data.sources,
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, answerMessage])
    } catch (err: any) {
      setError(err.message || 'Failed to get answer')
    } finally {
      setIsLoading(false)
    }
  }

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 80) {
      return (
        <Badge className="bg-green-500 hover:bg-green-600">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          High ({confidence}%)
        </Badge>
      )
    } else if (confidence >= 50) {
      return (
        <Badge className="bg-yellow-500 hover:bg-yellow-600">
          <Info className="w-3 h-3 mr-1" />
          Medium ({confidence}%)
        </Badge>
      )
    } else {
      return (
        <Badge className="bg-red-500 hover:bg-red-600">
          <AlertCircle className="w-3 h-3 mr-1" />
          Low ({confidence}%)
        </Badge>
      )
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="mb-4">
        <h3 className="text-lg font-semibold mb-1">Ask About {clientName}</h3>
        <p className="text-sm text-muted-foreground">
          Query transcripts, meetings, and project data for this client
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 min-h-[400px] max-h-[600px]">
        {messages.length === 0 && (
          <Card className="p-6 text-center">
            <p className="text-muted-foreground mb-4">No questions yet. Try asking:</p>
            <div className="space-y-2 text-sm">
              <p className="text-left">• "What were the main action items from recent meetings?"</p>
              <p className="text-left">• "What challenges or blockers were mentioned?"</p>
              <p className="text-left">• "What features or modules were discussed?"</p>
              <p className="text-left">• "What feedback did the client provide?"</p>
            </div>
          </Card>
        )}

        {messages.map(message => (
          <div
            key={message.id}
            className={`flex ${message.type === 'question' ? 'justify-end' : 'justify-start'}`}
          >
            <Card
              className={`max-w-[80%] p-4 ${
                message.type === 'question'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'
              }`}
            >
              {/* Question */}
              {message.type === 'question' && (
                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
              )}

              {/* Answer */}
              {message.type === 'answer' && (
                <div className="space-y-3">
                  {/* Confidence Badge */}
                  {message.confidence !== undefined && (
                    <div className="flex items-center justify-between">
                      {getConfidenceBadge(message.confidence)}
                      <span className="text-xs text-muted-foreground">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  )}

                  {/* Answer Text */}
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>

                  {/* Sources */}
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-border">
                      <p className="text-xs font-semibold mb-2 text-muted-foreground">
                        Sources ({message.sources.length})
                      </p>
                      <div className="space-y-2">
                        {message.sources.map(source => (
                          <div
                            key={source.transcript_id}
                            className="text-xs p-2 rounded bg-background/50"
                          >
                            <p className="font-medium">{source.title}</p>
                            <p className="text-muted-foreground">
                              {source.date} • {source.client_name}
                            </p>
                            {source.excerpt && (
                              <p className="mt-1 text-muted-foreground italic">
                                "{source.excerpt}..."
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        ))}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex justify-start">
            <Card className="max-w-[80%] p-4 bg-muted">
              <div className="flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Thinking...</span>
              </div>
            </Card>
          </div>
        )}

        {/* Error */}
        {error && (
          <Card className="p-4 border-red-500 bg-red-50">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-700">Error</p>
                <p className="text-sm text-red-600">{error}</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex space-x-2">
        <Input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask a question about this client..."
          disabled={isLoading}
          className="flex-1"
        />
        <Button type="submit" disabled={isLoading || !input.trim()}>
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </Button>
      </form>
    </div>
  )
}
