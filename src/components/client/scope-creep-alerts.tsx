'use client'

/**
 * Scope Creep Alerts Component
 *
 * Displays AI-detected scope expansion and change requests
 */

import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, AlertTriangle, AlertCircle, Info, TrendingUp } from 'lucide-react'

interface ScopeCreepAlert {
  severity: 'high' | 'medium' | 'low'
  category: 'new_feature' | 'expanded_requirement' | 'technical_complexity' | 'integration' | 'unclear_scope'
  description: string
  evidence: string
  recommendation: string
  source?: {
    transcript_id: string
    title: string
    date: string
  }
}

interface ScopeCreepReport {
  overallRisk: 'high' | 'medium' | 'low'
  alerts: ScopeCreepAlert[]
  summary: string
}

interface ScopeCreepAlertsProps {
  clientId: string
}

export function ScopeCreepAlerts({ clientId }: ScopeCreepAlertsProps) {
  const [report, setReport] = useState<ScopeCreepReport | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDetect = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${clientId}/scope-creep`, {
        method: 'GET',
      })

      if (!response.ok) {
        throw new Error('Failed to detect scope creep')
      }

      const data = await response.json()
      setReport(data.data)
    } catch (err: any) {
      setError(err.message || 'Failed to detect scope creep')
    } finally {
      setIsLoading(false)
    }
  }

  const getSeverityBadge = (severity: 'high' | 'medium' | 'low') => {
    const configs = {
      high: { color: 'bg-red-500 hover:bg-red-600', icon: AlertTriangle, label: 'High' },
      medium: { color: 'bg-yellow-500 hover:bg-yellow-600', icon: AlertCircle, label: 'Medium' },
      low: { color: 'bg-blue-500 hover:bg-blue-600', icon: Info, label: 'Low' },
    }

    const config = configs[severity]
    const Icon = config.icon

    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    )
  }

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      new_feature: 'New Feature',
      expanded_requirement: 'Expanded Requirement',
      technical_complexity: 'Technical Complexity',
      integration: 'Integration',
      unclear_scope: 'Unclear Scope',
    }
    return labels[category] || category
  }

  const getRiskBadge = (risk: 'high' | 'medium' | 'low') => {
    const configs = {
      high: { color: 'bg-red-100 text-red-700 border-red-300', label: 'High Risk' },
      medium: { color: 'bg-yellow-100 text-yellow-700 border-yellow-300', label: 'Medium Risk' },
      low: { color: 'bg-green-100 text-green-700 border-green-300', label: 'Low Risk' },
    }

    return configs[risk]
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Scope Creep Detection</CardTitle>
          <Button
            onClick={handleDetect}
            disabled={isLoading}
            variant="outline"
            size="sm"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <TrendingUp className="w-4 h-4 mr-2" />
                Detect Scope Creep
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

        {!report && !error && (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground mb-4">
              No analysis run yet
            </p>
            <p className="text-xs text-muted-foreground">
              Click "Detect Scope Creep" to analyze transcripts for expansion beyond original scope
            </p>
          </div>
        )}

        {report && (
          <div className="space-y-6">
            {/* Overall Risk */}
            <div
              className={`p-4 rounded-md border ${getRiskBadge(report.overallRisk).color}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold">Overall Risk Assessment</span>
                {getSeverityBadge(report.overallRisk)}
              </div>
              <p className="text-sm">{report.summary}</p>
            </div>

            {/* Alerts */}
            {report.alerts && report.alerts.length > 0 ? (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-muted-foreground">
                  Detected Issues ({report.alerts.length})
                </p>

                {report.alerts.map((alert, idx) => (
                  <Card key={idx} className="border-l-4 border-l-yellow-500">
                    <CardContent className="pt-4">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          {getSeverityBadge(alert.severity)}
                          <Badge variant="outline">{getCategoryLabel(alert.category)}</Badge>
                        </div>
                      </div>

                      {/* Description */}
                      <p className="text-sm mb-3">{alert.description}</p>

                      {/* Evidence */}
                      <div className="bg-muted p-3 rounded-md mb-3">
                        <p className="text-xs text-muted-foreground mb-1 font-semibold">
                          Evidence
                        </p>
                        <p className="text-xs italic">"{alert.evidence}"</p>
                        {alert.source && (
                          <p className="text-xs text-muted-foreground mt-2">
                            From: {alert.source.title} ({alert.source.date})
                          </p>
                        )}
                      </div>

                      {/* Recommendation */}
                      <div className="bg-blue-50 p-3 rounded-md">
                        <p className="text-xs text-blue-700 font-semibold mb-1">
                          Recommendation
                        </p>
                        <p className="text-xs text-blue-600">{alert.recommendation}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-green-50 rounded-md">
                <p className="text-sm text-green-700 font-semibold">
                  No scope creep detected
                </p>
                <p className="text-xs text-green-600 mt-1">
                  The project appears to be on track with the original scope
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
