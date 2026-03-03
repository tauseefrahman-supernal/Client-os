import { createClient } from '@/lib/supabase/server'
import { DeliveryTable } from '@/components/delivery/delivery-table'

async function getDeliveryProjects() {
  const supabase = await createClient()

  // Query the v_delivery_health view
  const { data: projects, error } = await (supabase as any)
    .from('v_delivery_health')
    .select('*')
    .order('health_status', { ascending: false })

  if (error) {
    console.error('Error fetching delivery projects:', error)
    return []
  }

  return projects || []
}

export default async function DeliveryPage() {
  const projects = await getDeliveryProjects()

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Delivery Dashboard</h1>
        <p className="mt-2 text-gray-600">
          Monitor all active delivery projects and their health status
        </p>
      </div>

      <DeliveryTable projects={projects} />
    </div>
  )
}
