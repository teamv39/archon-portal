import '@testing-library/jest-dom/vitest'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FindingSeverityBadge } from '@/components/findings/FindingSeverityBadge'
import { FindingStatusBadge } from '@/components/findings/FindingStatusBadge'
import type { FindingStatus, Severity } from '@/types/findings'

describe('Бейджи статусов дрейфа и критичности находок', () => {
  it.each<[Severity, string, string]>([
    ['CRITICAL', 'Critical', 'text-rose-500'],
    ['HIGH', 'High', 'text-orange-500'],
    ['MEDIUM', 'Medium', 'text-amber-500'],
    ['LOW', 'Low', 'text-blue-400'],
  ])('FindingSeverityBadge корректно рендерит уровень %s', (severity, expectedLabel, expectedClass) => {
    render(<FindingSeverityBadge severity={severity} />)

    const badge = screen.getByText(expectedLabel)
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain(expectedClass)
  })

  it.each<[FindingStatus, string, string]>([
    ['NEW', 'Новая', 'text-indigo-400'],
    ['CONFIRMED', 'Подтвержден', 'text-rose-500'],
    ['RISK_ACCEPTED', 'Риск принят', 'text-amber-500'],
    ['FALSE_POSITIVE', 'Ложная тревога', 'text-emerald-500'],
  ])('FindingStatusBadge корректно рендерит статус %s', (status, expectedLabel, expectedClass) => {
    render(<FindingStatusBadge status={status} />)

    const badge = screen.getByText(expectedLabel)
    expect(badge).toBeInTheDocument()
    expect(badge.className).toContain(expectedClass)
  })
})
