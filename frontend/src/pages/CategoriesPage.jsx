import { Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createCategory,
  deleteCategory,
  listCategories,
  listProducts,
  updateCategory,
} from '../api/catalog.js'
import { ConfirmDialog } from '../components/ConfirmDialog.jsx'
import { useToast } from '../components/Toast.jsx'
import { AdminPage } from '../layouts/AdminLayout.jsx'
import { CategoryFormModal } from './CategoryFormModal.jsx'
import './CatalogPages.css'

// Franja de color de cada tarjeta (decorativa, como en el mockup)
const ACCENTS = ['red-600', 'orange-500', 'green-600', 'blue-600', 'purple-600', 'yellow-400']

const byOrder = (a, b) =>
  (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity) || a.name.localeCompare(b.name, 'es')

function SkeletonCards() {
  return Array.from({ length: 6 }, (_, i) => (
    <div key={i} className="category-card category-card--skeleton" aria-hidden="true" />
  ))
}

export default function CategoriesPage() {
  const toast = useToast()
  const [{ status, categories, counts, error }, setData] = useState({
    status: 'loading',
    categories: [],
    counts: {},
    error: '',
  })
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const categories = await listCategories()
      // El conteo es informativo: si los productos no cargan, se muestran las categorias sin el
      const counts = {}
      try {
        ;(await listProducts()).forEach((p) => {
          counts[p.categoryId] = (counts[p.categoryId] ?? 0) + 1
        })
      } catch {
        counts.unavailable = true
      }
      return { status: 'ready', categories, counts, error: '' }
    } catch {
      return {
        status: 'error',
        categories: [],
        counts: {},
        error: 'No se pudo cargar la lista de categorías.',
      }
    }
  }, [])

  // Carga inicial (el estado ya arranca en "loading")
  useEffect(() => {
    let active = true
    fetchData().then((result) => active && setData(result))
    return () => {
      active = false
    }
  }, [fetchData])

  const retry = () => {
    setData((d) => ({ ...d, status: 'loading', error: '' }))
    fetchData().then(setData)
  }

  const sorted = useMemo(() => [...categories].sort(byOrder), [categories])

  // El backend reordena las demas categorias al crear, editar o eliminar: se vuelve a pedir la lista completa.
  // Si esa recarga falla se conserva lo que se ve (el cambio ya quedo guardado).
  const reload = () =>
    fetchData().then((result) => setData((d) => (result.status === 'ready' ? result : d)))

  const handleCreate = async (values) => {
    await createCategory(values)
    setCreating(false)
    toast.success('Categoría creada')
    await reload()
  }

  const handleEdit = async (values) => {
    await updateCategory(editing.categoryId, values)
    setEditing(null)
    toast.success('Cambios guardados')
    await reload()
  }

  const handleDelete = async () => {
    setDeletingBusy(true)
    try {
      await deleteCategory(deleting.categoryId)
      toast.success(`Categoría ${deleting.name} eliminada`)
    } catch (err) {
      toast.error(err?.message || 'No se pudo eliminar la categoría.')
    } finally {
      setDeletingBusy(false)
      setDeleting(null)
    }
    await reload()
  }

  return (
    <AdminPage
      title="Gestión de Categorías"
      actions={
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setCreating(true)}
          aria-label="Nueva categoría"
        >
          <Plus size={18} aria-hidden="true" />
          <span className="btn__text">Nueva Categoría</span>
        </button>
      }
    >
      {status === 'error' ? (
        <div className="catalog-state catalog-state--card" role="alert">
          <TriangleAlert size={28} />
          <p>{error}</p>
          <button type="button" className="btn btn--ghost" onClick={retry}>
            <RefreshCw size={16} /> Reintentar
          </button>
        </div>
      ) : status === 'ready' && categories.length === 0 ? (
        <div className="catalog-state catalog-state--card">
          <p>Todavía no hay categorías. Crea la primera para poder agregar productos.</p>
        </div>
      ) : (
        <section className="category-grid" aria-label="Lista de categorías">
          {status === 'loading' ? (
            <SkeletonCards />
          ) : (
            sorted.map((c, i) => {
              const count = counts[c.categoryId] ?? 0
              return (
                <article
                  key={c.categoryId}
                  className="category-card"
                  style={{ '--accent-bar': `var(--${ACCENTS[i % ACCENTS.length]})` }}
                >
                  <h3 className="category-card__name">{c.name}</h3>
                  <p className="category-card__meta">
                    {counts.unavailable ? '' : `${count} ${count === 1 ? 'producto' : 'productos'}`}
                    {c.displayOrder != null && (
                      <span className="category-card__order">Orden {c.displayOrder}</span>
                    )}
                  </p>
                  <div className="category-card__actions">
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setEditing(c)}
                      aria-label={`Editar categoría ${c.name}`}
                    >
                      Editar
                    </button>
                    {/* Solo vacia: con productos el backend responde 409 */}
                    {!counts.unavailable && count === 0 && (
                      <button
                        type="button"
                        className="link-btn category-card__delete"
                        onClick={() => setDeleting(c)}
                        aria-label={`Eliminar categoría ${c.name}`}
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </article>
              )
            })
          )}
        </section>
      )}

      {creating && (
        <CategoryFormModal mode="create" onSubmit={handleCreate} onClose={() => setCreating(false)} />
      )}
      {deleting && (
        <ConfirmDialog
          title="Eliminar categoría"
          message={`La categoría ${deleting.name} no tiene productos y se eliminará. Las demás se reordenan.`}
          confirmLabel="Sí, eliminar"
          busy={deletingBusy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
      {editing && (
        <CategoryFormModal
          mode="edit"
          category={editing}
          onSubmit={handleEdit}
          onClose={() => setEditing(null)}
        />
      )}
    </AdminPage>
  )
}
