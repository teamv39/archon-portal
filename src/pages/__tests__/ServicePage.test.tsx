import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ServicesPage } from '@/pages/ServicePage'
import type { Service } from '@/types/services'

const mockNavigate = vi.fn()
const mockUseServices = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/hooks/useService', () => ({
  useServices: () => mockUseServices(),
}))

const SAMPLE_SERVICES: Service[] = [
  {
    id: 'order-service',
    name: 'Order Service',
    owner: 'Checkout',
    stack: 'Kotlin / Spring Boot 3',
    driftStatus: 'in_sync',
    dependenciesCount: 4,
    tier: 2,
    endpoints: ['POST /api/v1/orders'],
  },
  {
    id: 'billing-service',
    name: 'Billing Service',
    owner: 'Payments',
    stack: 'Java / Spring Boot 3',
    driftStatus: 'drift_detected',
    dependenciesCount: 2,
    tier: 2,
    endpoints: ['POST /api/v1/invoices'],
  },
  {
    id: 'inventory-service',
    name: 'Inventory Service',
    owner: 'Logistics',
    stack: 'Go / Chi',
    driftStatus: 'in_sync',
    dependenciesCount: 1,
    tier: 2,
    endpoints: ['POST /api/v1/stock/reserve'],
  },
]

function renderServicesPage() {
  return render(
    <MemoryRouter>
      <ServicesPage />
    </MemoryRouter>
  )
}

describe('Таблица каталога сервисов (ServicePage)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseServices.mockReturnValue({
      data: SAMPLE_SERVICES,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })
  })

  it('отображает список сервисов и корректные бейджи статуса дрейфа', () => {
    renderServicesPage()

    expect(screen.getByText('Order Service')).toBeInTheDocument()
    expect(screen.getByText('Billing Service')).toBeInTheDocument()
    expect(screen.getByText('Inventory Service')).toBeInTheDocument()

    const table = screen.getByRole('table')
    expect(within(table).getByText('Обнаружен дрейф')).toBeInTheDocument()
    expect(within(table).getAllByText('Актуально')).toHaveLength(2)
  })

  it('фильтрует таблицу по поисковому запросу и сбрасывает пустую выдачу', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    const searchInput = screen.getByPlaceholderText('Поиск по названию или ID сервиса...')
    await user.type(searchInput, 'billing')

    expect(screen.getByText('Billing Service')).toBeInTheDocument()
    expect(screen.queryByText('Order Service')).not.toBeInTheDocument()
    expect(screen.queryByText('Inventory Service')).not.toBeInTheDocument()

    // Пустой результат поиска
    await user.clear(searchInput)
    await user.type(searchInput, 'unknown-service-xyz')

    expect(screen.getByText('Сервисы по заданным критериям не найдены')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Сбросить фильтры' }))
    expect(screen.getByText('Order Service')).toBeInTheDocument()
    expect(screen.getByText('Billing Service')).toBeInTheDocument()
  })

  it('фильтрует таблицу по кнопкам статуса дрейфа', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    await user.click(screen.getByRole('button', { name: 'Дрейф' }))
    expect(screen.getByText('Billing Service')).toBeInTheDocument()
    expect(screen.queryByText('Order Service')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Актуально' }))
    expect(screen.getByText('Order Service')).toBeInTheDocument()
    expect(screen.getByText('Inventory Service')).toBeInTheDocument()
    expect(screen.queryByText('Billing Service')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Все' }))
    expect(screen.getByText('Billing Service')).toBeInTheDocument()
  })

  it('фильтрует таблицу по команде-владельцу через выпадающий список', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    const teamTrigger = screen.getByRole('button', { name: /Все команды \(3\)/i })
    await user.click(teamTrigger)

    const menuItem = await screen.findByRole('menuitem', { name: 'Payments' })
    await user.click(menuItem)

    expect(screen.getByText('Billing Service')).toBeInTheDocument()
    expect(screen.queryByText('Order Service')).not.toBeInTheDocument()
    expect(screen.queryByText('Inventory Service')).not.toBeInTheDocument()
  })

  it('переходит в паспорт сервиса при клике на строку таблицы', async () => {
    const user = userEvent.setup()
    renderServicesPage()

    const row = screen.getByText('Billing Service').closest('tr')
    expect(row).not.toBeNull()
    if (row) {
      await within(row).getByText('Billing Service')
      await user.click(row)
    }

    expect(mockNavigate).toHaveBeenCalledWith('/services/billing-service')
  })
})
