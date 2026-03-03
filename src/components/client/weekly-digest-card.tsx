'use client'

/**
 * Weekly Digest Card
 *
 * Displays AI-generated weekly summaries for a client
 */

import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, Calendar, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react'

interface WeeklyDigest {
  weekStart: string
  weekEnd: string
  summary: string
  keyPoints: string[]
  actionItems: string[]
  risks: string[]
  progress: string
  nextSteps: string[]
}

interface WeeklyDigestCardProps {
  clientId: string
  weekOffset?: number // 0 = current week, -1 = last week, etc.
}

export function WeeklyDigestCard({ clientId, weekOffset = 0 }: WeeklyDigestCardProps) {
  const [digest, setDigest] = useState<WeeklyDigest | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleGenerate = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(
        `/api/clients/${clientId}/digest?week=${weekOffset}`,
        {
          method: 'GET',
        }
      )

      if (!response.ok) {
        throw new Error('Failed to generate digest')
      }

      const data = await response.json()
      setDigest(data.data)
    } catch (err: any) {
      setError(err.message || 'Failed to generate digest')
    } finally {
      setIsLoading(false)
    }
  }

  const getWeekLabel = () => {
    if (weekOffset === 0) return 'This Week'
    if (weekOffset === -1) return 'Last Week'
    return `${Math.abs(weekOffset)} Weeks Ago`
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Weekly Digest</CardTitle>
          <Button
            onClick={handleGenerate}
            disabled={isLoading}
            variant="outline"
            size="sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4 mr-2" />
                Generate {getWeekLabel()}
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {!digest && !error && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground mb-4">
              No digest generated yet
            </p>
            <p className="text-xs text-muted-foreground">
              Click "Generate" to create an AI-powered summary of this week's activities
            </p>
          </div>
        )}

        {digest && (
          <div className="space-y-6">
            {/* Week Range */}
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>
                {new Date(digest.weekStart).toLocaleDateString()} -{' '}
                {new Date(digest.weekEnd).toLocaleDateString()}
              </span>
            </div>

            {/* Summary */}
            <div>
              <p className="text-sm text-muted-foreground mb-2 font-semibold">Summary</p>
              <p className="text-sm">{digest.summary}</p>
            </div>

            {/* Key Points */}
            {digest.keyPoints && digest.keyPoints.length > 0 && (
              <div>
                <p className="text-sm text-muted-foreground mb-2 font-semibold">Key Points</p>
                <ul className="space-y-1">
                  {digest.keyPoints.map((point, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Items */}
            {digest.actionItems && digest.actionItems.length > 0 && (
              <div>
                <p className="text-sm text-muted-foreground mb-2 font-semibold">Action Items</p>
                <ul className="space-y-1">
                  {digest.actionItems.map((item, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <ArrowRight className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Risks */}
            {digest.risks && digest.risks.length > 0 && (
              <div>
                <p className="text-sm text-muted-foreground mb-2 font-semibold">Risks & Blockers</p>
                <ul className="space-y-1">
                  {digest.risks.map((risk, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Progress */}
            {digest.progress && (
              <div>
                <p className="text-sm text-muted-foreground mb-2 font-semibold">Progress</p>
                <p className="text-sm">{digest.progress}</p>
              </div>
            )}

            {/* Next Steps */}
            {digest.nextSteps && digest.nextSteps.length > 0 && (
              <div>
                <p className="text-sm text-muted-foreground mb-2 font-semibold">Next Week</p>
                <ul className="space-y-1">
                  {digest.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start space-x-2">
                      <ArrowRight className="w-4 h-4 text-purple-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
