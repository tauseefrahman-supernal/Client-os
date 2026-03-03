import { Sidebar } from '@/components/layout/sidebar'
import { SearchCommand } from '@/components/shared/search-command'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
      <SearchCommand />
    </div>
  )
}
