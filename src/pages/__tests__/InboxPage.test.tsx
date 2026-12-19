import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { InboxPage } from '@/pages/InboxPage'
import type { Finding } from '@/types/findings'

const mockMutate = vi.fn()
const mockUseFindings = vi.fn()

vi.mock('@/hooks/useFindings', () => ({
  useFindings: () => mockUseFindings(),
  useResolveFinding: () => ({
    mutate: mockMutate,
    isPending: false,
  }),
}))

const SAMPLE_FINDINGS: Finding[] = [
  {
    id: 'FINDING-101',
    serviceId: 'billing-service',
    title: 'Нарушена политика No-Cycles: цикл billing → order',
    category: 'CIRCULAR_DEPENDENCY',
    severity: 'HIGH',
    status: 'NEW',
    createdAt: '2026-11-14T18:30:00.000Z',
    evidence: {
      docFile: 'docs/architecture/sample-architecture.md',
      docQuote: 'Циклические вызовы запрещены.',
      codeFile: 'src/client/OrderClient.java',
      codeLines: 'L14-L22',
      codeSnippet: 'restTemplate.getForObject("http://order-service/orders")',
      verdict: 'Обнаружен синхронный цикл вызовов.',
    },
  },
  {
    id: 'FINDING-102',
    serviceId: 'order-service',
    title: 'Недокументированный эндпоинт DELETE /api/v1/orders/force',
    category: 'UNDOCUMENTED_ENDPOINT',
    severity: 'CRITICAL',
    status: 'CONFIRMED',
    createdAt: '2026-11-15T10:00:00.000Z',
    evidence: {
      docFile: 'docs/api/order-openapi.yaml',
      docQuote: 'paths: /orders',
      codeFile: 'src/controller/OrderController.kt',
      codeLines: 'L45-L52',
      codeSnippet: '@DeleteMapping("/force")',
      verdict: 'Маршрут не описан в OpenAPI.',
    },
  },
]

function renderInboxPage() {
  return render(
    <MemoryRouter>
      <InboxPage />
    </MemoryRouter>
  )
}

describe('Инбокс находок и действия ревью (InboxPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseFindings.mockReturnValue({
      data: SAMPLE_FINDINGS,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })
  })

  it('отрисовывает список находок и панель доказательств для активной записи', () => {
    renderInboxPage()

    expect(screen.getAllByText('FINDING-101').length).toBeGreaterThan(0)
    expect(screen.getByText('FINDING-102')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /billing-service/i })).toHaveAttribute(
      'href',
      '/services/billing-service'
    )
    expect(screen.getByText('Заключение анализатора')).toBeInTheDocument()
    expect(screen.getByText('Обнаружен синхронный цикл вызовов.')).toBeInTheDocument()
  })

  it('вызывает мутацию CONFIRMED при нажатии «Подтвердить дефект»', async () => {
    const user = userEvent.setup()
    renderInboxPage()

    await user.click(screen.getByRole('button', { name: 'Подтвердить дефект' }))

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({
      id: 'FINDING-101',
      status: 'CONFIRMED',
    })
  })

  it('вызывает мутацию FALSE_POSITIVE при нажатии «Ложная тревога»', async () => {
    const user = userEvent.setup()
    renderInboxPage()

    await user.click(screen.getByRole('button', { name: 'Ложная тревога' }))

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({
      id: 'FINDING-101',
      status: 'FALSE_POSITIVE',
    })
  })

  it('открывает модалку принятия риска и отправляет обоснование', async () => {
    const user = userEvent.setup()
    renderInboxPage()

    await user.click(screen.getByRole('button', { name: 'Принять риск' }))

    expect(screen.getByText('Принятие архитектурного риска')).toBeInTheDocument()

    const submitButton = screen.getByRole('button', { name: 'Подтвердить принятие риска' })
    expect(submitButton).toBeDisabled()

    const textarea = screen.getByPlaceholderText(/Например: Запланирован рефакторинг/i)
    await user.type(textarea, 'Временное исключение до миграции на Kafka')

    expect(submitButton).toBeEnabled()
    await user.click(submitButton)

    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate.mock.calls[0][0]).toEqual({
      id: 'FINDING-101',
      status: 'RISK_ACCEPTED',
      duration: '3 месяца',
      reason: 'Временное исключение до миграции на Kafka',
    })
  })

  it('фильтрует находки по поиску и показывает EmptyState при пустом результате', async () => {
    const user = userEvent.setup()
    renderInboxPage()

    const searchInput = screen.getByPlaceholderText('Поиск по файлам, коду, сервисам...')
    await user.type(searchInput, 'order-service')

    expect(screen.getAllByText('FINDING-102').length).toBeGreaterThan(0)
    expect(screen.queryByText('FINDING-101')).not.toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'no-such-finding')

    expect(screen.getByText('Находки не найдены')).toBeInTheDocument()
  })
})
