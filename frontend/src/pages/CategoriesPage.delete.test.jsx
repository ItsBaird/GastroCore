import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as catalogApi from '../api/catalog.js'
import { ApiError } from '../api/errors.js'
import { AuthContext } from '../auth/authContext.js'
import { ToastProvider } from '../components/Toast.jsx'
import CategoriesPage from './CategoriesPage.jsx'

// Eliminar categoria: solo aparece en las vacias, pide confirmacion y recarga la lista (el backend renumera).
vi.mock('../api/catalog.js')

const ME = { userId: 'me', email: 'admin@lapizzeta.com', role: 'ADMIN', isActive: true }
const CATS = [
  { categoryId: 'c1', name: 'Pizzas', displayOrder: 1 },
  { categoryId: 'c2', name: 'prueba1', displayOrder: 2 },
  { categoryId: 'c3', name: 'Bebidas', displayOrder: 3 },
]
const PRODUCTS = [
  { productId: 'p1', categoryId: 'c1' },
  { productId: 'p2', categoryId: 'c3' },
]

function renderPage() {
  const auth = { status: 'authenticated', user: ME, login: vi.fn(), logout: vi.fn() }
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <ToastProvider>
          <CategoriesPage />
        </ToastProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

const deleteBtn = (name) => screen.queryByRole('button', { name: `Eliminar categoría ${name}` })

beforeEach(() => {
  vi.resetAllMocks()
  catalogApi.listCategories.mockResolvedValue(CATS)
  catalogApi.listProducts.mockResolvedValue(PRODUCTS)
})

describe('CategoriesPage: eliminar categoría vacía', () => {
  it('solo las categorías sin productos tienen "Eliminar"', async () => {
    renderPage()
    await screen.findByText('prueba1')

    expect(deleteBtn('prueba1')).toBeInTheDocument()
    expect(deleteBtn('Pizzas')).toBeNull()
    expect(deleteBtn('Bebidas')).toBeNull()
  })

  it('si no se pudieron contar los productos, no se ofrece eliminar', async () => {
    catalogApi.listProducts.mockRejectedValue(new ApiError(500, 'INTERNAL', 'x'))
    renderPage()
    await screen.findByText('prueba1')

    expect(deleteBtn('prueba1')).toBeNull()
  })

  it('confirma, elimina y muestra la lista renumerada', async () => {
    catalogApi.deleteCategory.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar categoría prueba1' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/La categoría prueba1 no tiene productos/)).toBeInTheDocument()
    expect(catalogApi.deleteCategory).not.toHaveBeenCalled()

    catalogApi.listCategories.mockResolvedValue([
      { categoryId: 'c1', name: 'Pizzas', displayOrder: 1 },
      { categoryId: 'c3', name: 'Bebidas', displayOrder: 2 },
    ])
    await user.click(within(dialog).getByRole('button', { name: 'Sí, eliminar' }))

    expect(catalogApi.deleteCategory).toHaveBeenCalledWith('c2')
    expect(await screen.findByText('Categoría prueba1 eliminada')).toBeInTheDocument()
    expect(screen.queryByText('prueba1')).toBeNull()
    expect(screen.getByText('Orden 2')).toBeInTheDocument()
    expect(screen.queryByText('Orden 3')).toBeNull()
  })

  it('cancelar no elimina', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar categoría prueba1' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))

    expect(catalogApi.deleteCategory).not.toHaveBeenCalled()
    expect(screen.getByText('prueba1')).toBeInTheDocument()
  })

  it('si el backend responde 409 (le agregaron un producto), muestra el motivo y recarga', async () => {
    catalogApi.deleteCategory.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'La categoria tiene productos: muevelos o eliminalos antes de borrarla'),
    )
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Eliminar categoría prueba1' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sí, eliminar' }))

    expect(await screen.findByText(/La categoria tiene productos/)).toBeInTheDocument()
    expect(catalogApi.listCategories).toHaveBeenCalledTimes(2)
  })
})
