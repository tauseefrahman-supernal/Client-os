import { useState } from 'react'
import { Deal } from '@/app/(dashboard)/pipeline/page'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { X, ExternalLink, Loader2 } from 'lucide-react'
import Link from 'next/link'

interface DealSidePanelProps {
  deal: Deal
  onClose: () => void
  onUpdate: () => void
}

export function DealSidePanel({ deal, onClose, onUpdate }: DealSidePanelProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    employee_name: deal.employee_name || '',
    deal_size: deal.deal_size || '',
    contract_value: deal.contract_value || '',
    confidence_score: deal.confidence_score || '',
    ae_owner: deal.ae_owner || '',
    pm_owner: deal.pm_owner || '',
    mason_owner: deal.mason_owner || '',
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    const supabase = createClient()

    try {
      const { error } = await (supabase as any)
        .from('deals')
        .update({
          employee_name: formData.employee_name || null,
          deal_size: formData.deal_size || null,
          contract_value: formData.contract_value ? parseInt(formData.contract_value as string) : null,
          confidence_score: formData.confidence_score ? parseInt(formData.confidence_score as string) : null,
          ae_owner: formData.ae_owner || null,
          pm_owner: formData.pm_owner || null,
          mason_owner: formData.mason_owner || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', deal.id)

      if (error) throw error

      onUpdate()
      onClose()
    } catch (error) {
      console.error('Error updating deal:', error)
      alert('Failed to update deal. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-40 bg-black/20"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white shadow-xl">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          {/* Header */}
          <div className="border-b bg-gray-50 px-6 py-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-gray-900">
                  {deal.client_short_name || deal.client_name}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {deal.status.replace('_', ' ').toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 hover:bg-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Link to Client Detail */}
            <Link
              href={`/clients/${deal.client_id}`}
              className="mt-3 inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700"
            >
              <ExternalLink className="h-4 w-4" />
              View full client details
            </Link>
          </div>

          {/* Content */}
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
            {/* Employee Name */}
            <div>
              <Label htmlFor="employee_name">Employee Contact</Label>
              <Input
                id="employee_name"
                value={formData.employee_name}
                onChange={(e) =>
                  setFormData({ ...formData, employee_name: e.target.value })
                }
                placeholder="e.g., Coco, Dean"
              />
            </div>

            {/* Deal Size */}
            <div>
              <Label htmlFor="deal_size">Deal Size</Label>
              <Select
                value={formData.deal_size as string}
                onValueChange={(value) =>
                  setFormData({ ...formData, deal_size: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select size" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="S">Small</SelectItem>
                  <SelectItem value="M">Medium</SelectItem>
                  <SelectItem value="L">Large</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Contract Value */}
            <div>
              <Label htmlFor="contract_value">Contract Value ($)</Label>
              <Input
                id="contract_value"
                type="number"
                value={formData.contract_value}
                onChange={(e) =>
                  setFormData({ ...formData, contract_value: e.target.value })
                }
                placeholder="e.g., 50000"
              />
            </div>

            {/* Confidence Score */}
            <div>
              <Label htmlFor="confidence_score">Confidence Score (%)</Label>
              <Input
                id="confidence_score"
                type="number"
                min="0"
                max="100"
                value={formData.confidence_score}
                onChange={(e) =>
                  setFormData({ ...formData, confidence_score: e.target.value })
                }
                placeholder="0-100"
              />
              <p className="mt-1 text-xs text-gray-500">
                0-49: Low, 50-79: Medium, 80-100: High
              </p>
            </div>

            {/* AE Owner */}
            <div>
              <Label htmlFor="ae_owner">Account Executive</Label>
              <Input
                id="ae_owner"
                value={formData.ae_owner}
                onChange={(e) =>
                  setFormData({ ...formData, ae_owner: e.target.value })
                }
                placeholder="e.g., Sally"
              />
            </div>

            {/* PM Owner */}
            <div>
              <Label htmlFor="pm_owner">Project Manager</Label>
              <Input
                id="pm_owner"
                value={formData.pm_owner}
                onChange={(e) =>
                  setFormData({ ...formData, pm_owner: e.target.value })
                }
                placeholder="e.g., Tauseef"
              />
            </div>

            {/* Mason Owner */}
            <div>
              <Label htmlFor="mason_owner">Mason (Technical Lead)</Label>
              <Input
                id="mason_owner"
                value={formData.mason_owner}
                onChange={(e) =>
                  setFormData({ ...formData, mason_owner: e.target.value })
                }
                placeholder="e.g., Mason"
              />
            </div>

            {/* Deal Info (Read-only) */}
            <div className="rounded-lg border bg-gray-50 p-4">
              <h3 className="mb-3 text-sm font-medium text-gray-900">Deal Info</h3>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-gray-500">Type</dt>
                  <dd className="font-medium text-gray-900">
                    {deal.deal_type === 'persona' ? 'Persona' : 'Custom'}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500">Days in Stage</dt>
                  <dd className="font-medium text-gray-900">{deal.days_in_stage} days</dd>
                </div>
                {deal.scoped_hours && (
                  <div>
                    <dt className="text-gray-500">Hours</dt>
                    <dd className="font-medium text-gray-900">
                      {deal.hours_used} / {deal.scoped_hours}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-gray-500">Transcripts</dt>
                  <dd className="font-medium text-gray-900">{deal.transcript_count}</dd>
                </div>
                {deal.pending_creep_items > 0 && (
                  <div>
                    <dt className="text-gray-500">Pending Changes</dt>
                    <dd className="font-medium text-orange-600">{deal.pending_creep_items}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t bg-gray-50 px-6 py-4">
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </>
  )
}
