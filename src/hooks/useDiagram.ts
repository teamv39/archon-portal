import { useQuery } from '@tanstack/react-query'
import type { C4ViewLevel, DiagramResponse } from '@/types/diagram'
import { apiFetch } from '@/lib/api-client'

export function useDiagram(level: C4ViewLevel = 'container', product?: string) {
  return useQuery({
    queryKey: ['diagram', 'c4', level, product ?? 'default'],
    queryFn: () => {
      const params = new URLSearchParams({ level })
      if (product) {
        params.set('product', product)
      }
      return apiFetch<DiagramResponse>(`/api/diagrams/c4?${params.toString()}`)
    },
  })
}
