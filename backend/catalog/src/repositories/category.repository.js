import { prisma } from '../config/prisma.js';
import { arrangeCategories } from '../services/categoryOrder.js';

// Las categorias sin orden explicito van al final, y entre iguales se ordena por nombre
const ORDER = [{ displayOrder: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }];

// Crear, editar y eliminar reordenan varias filas: un candado de transaccion serializa esas escrituras para que
// dos cambios simultaneos no dejen numeros repetidos. Se suelta solo al terminar la transaccion.
const lockOrder = (tx) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog:categories-order'))`;

// Deja el orden consecutivo (ver categoryOrder.js) y escribe solo las filas cuyo numero cambia
async function applyOrder(tx, targetId, position) {
  const sorted = await tx.category.findMany({
    orderBy: ORDER,
    select: { categoryId: true, displayOrder: true },
  });
  for (const c of arrangeCategories(sorted, targetId, position)) {
    if (c.from !== c.displayOrder) {
      await tx.category.update({
        where: { categoryId: c.categoryId },
        data: { displayOrder: c.displayOrder },
      });
    }
  }
}

export const categoryRepository = {
  findAll: () => prisma.category.findMany({ orderBy: ORDER }),
  findById: (categoryId) => prisma.category.findUnique({ where: { categoryId } }),

  // Sin orden (o null) va al final; con orden N ocupa el puesto N y las demas se corren
  create: ({ name, displayOrder }) =>
    prisma.$transaction(async (tx) => {
      await lockOrder(tx);
      const created = await tx.category.create({ data: { name, displayOrder: null } });
      await applyOrder(tx, created.categoryId, displayOrder ?? null);
      return tx.category.findUnique({ where: { categoryId: created.categoryId } });
    }),

  // displayOrder omitido conserva el puesto; null la manda al final; N la mueve al puesto N.
  // Lanza P2025 (no existe) o P2002 (nombre repetido) como antes.
  update: (categoryId, data) =>
    prisma.$transaction(async (tx) => {
      await lockOrder(tx);
      await tx.category.update({ where: { categoryId }, data: { name: data.name } });
      await applyOrder(tx, categoryId, 'displayOrder' in data ? data.displayOrder : undefined);
      return tx.category.findUnique({ where: { categoryId } });
    }),

  // Solo una categoria sin productos (products.category_id es ON DELETE RESTRICT). Las demas se renumeran.
  // Devuelve { deleted: true }, { notFound: true } o { productsCount }.
  remove: (categoryId) =>
    prisma.$transaction(async (tx) => {
      await lockOrder(tx);
      const category = await tx.category.findUnique({ where: { categoryId } });
      if (!category) return { notFound: true };
      const productsCount = await tx.product.count({ where: { categoryId } });
      if (productsCount > 0) return { productsCount };
      await tx.category.delete({ where: { categoryId } });
      await applyOrder(tx, null);
      return { deleted: true };
    }),

  // Menu publico: solo categorias con al menos un producto disponible, y solo esos productos
  findMenu: () =>
    prisma.category.findMany({
      where: { products: { some: { isAvailable: true } } },
      include: { products: { where: { isAvailable: true }, orderBy: { name: 'asc' } } },
      orderBy: ORDER,
    }),
};
