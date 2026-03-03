'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { Search, ArrowUpDown, ExternalLink, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface Client {
  id: string
  name: string
  short_name: string | null
  domain: string | null
  primary_contact_name: string | null
  deal_count: number
  active_deals: number
  total_transcripts: number
  last_activity: string | null
}

type SortField = 'name' | 'deal_count' | 'active_deals' | 'total_transcripts' | 'last_activity'
type SortDirection = 'asc' | 'desc'

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  useEffect(() => {
    loadClients()
  }, [])

  useEffect(() => {
    filterAndSortClients()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients, search, sortField, sortDirection])

  async function loadClients() {
    setLoading(true)
    const supabase = createClient()

    try {
      // Get all clients
      const { data: clientsData, error: clientsError } = await (supabase as any)
        .from('clients')
        .select('id, name, short_name, domain, primary_contact_name')
        .order('name')

      if (clientsError) throw clientsError

      // For each client, get deal counts and transcript counts
      const clientsWithStats = await Promise.all(
        (clientsData || []).map(async (client: any) => {
          // Get deal counts
          const { data: deals } = await (supabase as any)
            .from('deals')
            .select('id, status')
            .eq('client_id', client.id)

          const dealCount = deals?.length || 0
          const activeDeals = deals?.filter((d: any) =>
            !['complete', 'churned'].includes(d.status)
          ).length || 0

          // Get transcript count
          const { count: transcriptCount } = await (supabase as any)
            .from('transcripts')
            .select('*', { count: 'exact', head: true })
            .eq('deal_id', deals?.[0]?.id || '')

          // Get last activity (most recent transcript or deal update)
          const { data: lastTranscript } = await (supabase as any)
            .from('transcripts')
            .select('meeting_date')
            .in('deal_id', deals?.map((d: any) => d.id) || [])
            .order('meeting_date', { ascending: false })
            .limit(1)
            .single()

          return {
            ...client,
            deal_count: dealCount,
            active_deals: activeDeals,
            total_transcripts: transcriptCount || 0,
            last_activity: lastTranscript?.meeting_date || null,
          }
        })
      )

      setClients(clientsWithStats)
    } catch (error) {
      console.error('Error loading clients:', error)
    } finally {
      setLoading(false)
    }
  }

  function filterAndSortClients() {
    let filtered = [...clients]

    // Apply search filter
    if (search) {
      const searchLower = search.toLowerCase()
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(searchLower) ||
          c.short_name?.toLowerCase().includes(searchLower) ||
          c.domain?.toLowerCase().includes(searchLower) ||
          c.primary_contact_name?.toLowerCase().includes(searchLower)
      )
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aVal: any = a[sortField]
      let bVal: any = b[sortField]

      // Handle null values
      if (aVal === null) aVal = sortDirection === 'asc' ? Infinity : -Infinity
      if (bVal === null) bVal = sortDirection === 'asc' ? Infinity : -Infinity

      // String comparison
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal)
      }

      // Number comparison
      if (sortDirection === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
      } else {
        return bVal < aVal ? -1 : bVal > aVal ? 1 : 0
      }
    })

    setFilteredClients(filtered)
  }

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  function getSortIcon(field: SortField) {
    if (sortField !== field) {
      return <ArrowUpDown className="ml-2 h-4 w-4 text-gray-400" />
    }
    return (
      <ArrowUpDown
        className={`ml-2 h-4 w-4 ${sortDirection === 'asc' ? 'rotate-180' : ''}`}
      />
    )
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    )
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
        <p className="mt-1 text-sm text-gray-500">
          {filteredClients.length} client{filteredClients.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            type="text"
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <button
                  onClick={() => handleSort('name')}
                  className="flex items-center font-semibold hover:text-gray-900"
                >
                  Client Name
                  {getSortIcon('name')}
                </button>
              </TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Domain</TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort('deal_count')}
                  className="flex items-center font-semibold hover:text-gray-900"
                >
                  Deals
                  {getSortIcon('deal_count')}
                </button>
              </TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort('active_deals')}
                  className="flex items-center font-semibold hover:text-gray-900"
                >
                  Active
                  {getSortIcon('active_deals')}
                </button>
              </TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort('total_transcripts')}
                  className="flex items-center font-semibold hover:text-gray-900"
                >
                  Transcripts
                  {getSortIcon('total_transcripts')}
                </button>
              </TableHead>
              <TableHead>
                <button
                  onClick={() => handleSort('last_activity')}
                  className="flex items-center font-semibold hover:text-gray-900"
                >
                  Last Activity
                  {getSortIcon('last_activity')}
                </button>
              </TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredClients.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-gray-500">
                  {search ? 'No clients found matching your search' : 'No clients yet'}
                </TableCell>
              </TableRow>
            ) : (
              filteredClients.map((client) => (
                <TableRow key={client.id} className="hover:bg-gray-50">
                  <TableCell className="font-medium">
                    <div>
                      <div className="text-gray-900">{client.name}</div>
                      {client.short_name && (
                        <div className="text-xs text-gray-500">{client.short_name}</div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-gray-700">
                      {client.primary_contact_name || '-'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-gray-700">{client.domain || '-'}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{client.deal_count}</Badge>
                  </TableCell>
                  <TableCell>
                    {client.active_deals > 0 ? (
                      <Badge className="bg-green-100 text-green-700">
                        {client.active_deals}
                      </Badge>
                    ) : (
                      <Badge variant="outline">0</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{client.total_transcripts}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-gray-700">
                      {client.last_activity
                        ? new Date(client.last_activity).toLocaleDateString()
                        : '-'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/clients/${client.id}`}
                      className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700"
                    >
                      View
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
