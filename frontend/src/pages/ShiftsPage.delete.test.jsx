import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/errors.js'
import * as staffApi from '../api/staff.js'
import { AuthContext } from '../auth/authContext.js'
import { ToastProvider } from '../components/Toast.jsx'
import { mondayOf, todayKey, toIso } from '../utils/shift.js'
import ShiftsPage from './ShiftsPage.jsx'

// Eliminar turno: solo los programados (nunca iniciados), con confirmacion.
vi.mock('../api/staff.js')

const ME = { userId: 'me', email: 'admin@lapizzeta.co', role: 'ADMIN', isActive: true }
const U1 = '11111111-1111-4111-8111-111111111111'
const U2 = '22222222-2222-4222-8222-222222222222'
const U3 = '33333333-3333-4333-8333-333333333333'
const EMPLOYEES = [
  { userId: U1, fullName: 'Carlos Rodríguez', position: 'Mesero' },
  { userId: U2, fullName: 'Ana Martínez', position: 'Cocinera' },
  { userId: U3, fullName: 'Luis Pérez', position: 'Mesero' },
]

const MONDAY = mondayOf(todayKey())
const shift = (id, userId, start, end, status) => ({
  shiftId: id,
  userId,
  scheduledStart: new Date(toIso(MONDAY, start)).toISOString(),
  scheduledEnd: new Date(toIso(MONDAY, end)).toISOString(),
  actualStart: status === 'programado' ? null : new Date(toIso(MONDAY, start)).toISOString(),
  actualEnd: status === 'finalizado' ? new Date(toIso(MONDAY, end)).toISOString() : null,
  status,
})
const SHIFTS = [
  shift('s1', U1, '08:00', '16:00', 'programado'),
  shift('s2', U2, '10:00', '14:30', 'activo'),
  shift('s3', U3, '07:00', '09:00', 'finalizado'),
]

// La pantalla tambien pide los turnos propios del ADMIN (panel "Mi turno"): para el se devuelve vacio
function mockSchedule(list) {
  staffApi.listShifts.mockImplementation(async ({ userId } = {}) => (userId === ME.userId ? [] : list))
}

function renderPage() {
  const auth = { status: 'authenticated', user: ME, login: vi.fn(), logout: vi.fn() }
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <ToastProvider>
          <ShiftsPage />
        </ToastProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

const deleteBtn = (name) => screen.queryByRole('button', { name: `Eliminar turno de ${name}` })

beforeEach(() => {
  vi.resetAllMocks()
  staffApi.listEmployees.mockResolvedValue(EMPLOYEES)
  mockSchedule(SHIFTS)
})

describe('ShiftsPage: eliminar turno programado', () => {
  it('solo los turnos programados tienen "Eliminar"', async () => {
    renderPage()
    await screen.findAllByText('Carlos Rodríguez')

    expect(deleteBtn('Carlos Rodríguez')).toBeInTheDocument()
    expect(deleteBtn('Ana Martínez')).toBeNull() // activo: tiene "Finalizar"
    expect(deleteBtn('Luis Pérez')).toBeNull() // finalizado
  })

  it('confirma, elimina y quita la fila', async () => {
    staffApi.deleteShift.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar turno de Carlos Rodríguez' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Eliminar el turno programado de Carlos Rodríguez/)).toBeInTheDocument()
    expect(staffApi.deleteShift).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar' }))

    expect(staffApi.deleteShift).toHaveBeenCalledWith('s1')
    expect(await screen.findByText('Turno eliminado')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).queryByText('Carlos Rodríguez')).toBeNull()
  })

  it('cancelar no elimina', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar turno de Carlos Rodríguez' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))

    expect(staffApi.deleteShift).not.toHaveBeenCalled()
    expect(deleteBtn('Carlos Rodríguez')).toBeInTheDocument()
  })

  it('si el empleado lo inició justo antes (409), muestra el motivo y recarga la semana', async () => {
    staffApi.deleteShift.mockRejectedValue(
      new ApiError(409, 'INVALID_TRANSITION', 'Solo se puede eliminar un turno programado (que no se ha iniciado)'),
    )
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar turno de Carlos Rodríguez' }))
    const calls = staffApi.listShifts.mock.calls.length
    mockSchedule([{ ...SHIFTS[0], status: 'activo', actualStart: SHIFTS[0].scheduledStart }, ...SHIFTS.slice(1)])

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByText(/Solo se puede eliminar un turno programado/)).toBeInTheDocument()
    expect(staffApi.listShifts.mock.calls.length).toBeGreaterThan(calls)
    expect(await screen.findByRole('button', { name: 'Finalizar turno de Carlos Rodríguez' })).toBeInTheDocument()
    expect(deleteBtn('Carlos Rodríguez')).toBeNull()
  })
})
