'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Search, Users, Briefcase, FileText } from 'lucide-react'

interface SearchResult {
  id: string
  type: 'client' | 'deal' | 'transcript'
  title: string
  subtitle?: string
  url: string
}

export function SearchCommand() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)

  // Listen for ⌘K or Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  // Search when query changes
  useEffect(() => {
    if (query.length >= 2) {
      performSearch(query)
    } else {
      setResults([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  async function performSearch(searchQuery: string) {
    setLoading(true)
    const supabase = createClient()
    const searchLower = searchQuery.toLowerCase()
    const allResults: SearchResult[] = []

    try {
      // Search clients
      const { data: clients } = await (supabase as any)
        .from('clients')
        .select('id, name, short_name, domain')
        .or(`name.ilike.%${searchQuery}%,short_name.ilike.%${searchQuery}%`)
        .limit(5)

      if (clients) {
        allResults.push(
          ...clients.map((client: any) => ({
            id: client.id,
            type: 'client' as const,
            title: client.name,
            subtitle: client.domain || undefined,
            url: `/clients/${client.id}`,
          }))
        )
      }

      // Search deals via v_deal_summary
      const { data: deals } = await (supabase as any)
        .from('v_deal_summary')
        .select('id, client_id, client_name, employee_name, status')
        .or(`client_name.ilike.%${searchQuery}%,employee_name.ilike.%${searchQuery}%`)
        .limit(5)

      if (deals) {
        allResults.push(
          ...deals.map((deal: any) => ({
            id: deal.id,
            type: 'deal' as const,
            title: `${deal.client_name} - ${deal.status}`,
            subtitle: deal.employee_name || undefined,
            url: `/clients/${deal.client_id}`,
          }))
        )
      }

      // Search transcripts
      const { data: transcripts } = await (supabase as any)
        .from('transcripts')
        .select(`
          id,
          title,
          meeting_date,
          deals!inner(
            client_id,
            clients!inner(name)
          )
        `)
        .ilike('title', `%${searchQuery}%`)
        .limit(5)

      if (transcripts) {
        allResults.push(
          ...transcripts.map((t: any) => ({
            id: t.id,
            type: 'transcript' as const,
            title: t.title,
            subtitle: t.deals?.clients?.name
              ? `${t.deals.clients.name} - ${new Date(t.meeting_date).toLocaleDateString()}`
              : new Date(t.meeting_date).toLocaleDateString(),
            url: `/clients/${t.deals?.client_id}`,
          }))
        )
      }

      setResults(allResults)
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setLoading(false)
    }
  }

  function handleSelect(result: SearchResult) {
    setOpen(false)
    setQuery('')
    router.push(result.url)
  }

  function getIcon(type: SearchResult['type']) {
    switch (type) {
      case 'client':
        return <Users className="h-4 w-4" />
      case 'deal':
        return <Briefcase className="h-4 w-4" />
      case 'transcript':
        return <FileText className="h-4 w-4" />
    }
  }

  function getGroupTitle(type: SearchResult['type']) {
    switch (type) {
      case 'client':
        return 'Clients'
      case 'deal':
        return 'Deals'
      case 'transcript':
        return 'Transcripts'
    }
  }

  // Group results by type
  const groupedResults = results.reduce(
    (acc, result) => {
      if (!acc[result.type]) {
        acc[result.type] = []
      }
      acc[result.type].push(result)
      return acc
    },
    {} as Record<SearchResult['type'], SearchResult[]>
  )

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search clients, deals, or transcripts..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>
          {loading ? 'Searching...' : query.length < 2 ? 'Type at least 2 characters to search' : 'No results found'}
        </CommandEmpty>

        {Object.entries(groupedResults).map(([type, items]) => (
          <CommandGroup key={type} heading={getGroupTitle(type as SearchResult['type'])}>
            {items.map((result) => (
              <CommandItem
                key={result.id}
                onSelect={() => handleSelect(result)}
                className="cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  {getIcon(result.type)}
                  <div>
                    <div className="font-medium">{result.title}</div>
                    {result.subtitle && (
                      <div className="text-xs text-gray-500">{result.subtitle}</div>
                    )}
                  </div>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
