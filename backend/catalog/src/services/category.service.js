import { Prisma } from '@prisma/client';
import { AppError } from '../errors/AppError.js';
import { categoryRepository } from '../repositories/category.repository.js';

const toCategory = ({ categoryId, name, displayOrder }) => ({ categoryId, name, displayOrder });

const isPrismaError = (err, code) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;

const nameTaken = () =>
  new AppError({
    status: 409,
    code: 'CONFLICT',
    message: 'Ya existe una categoria con ese nombre',
    details: { field: 'name' },
  });

export async function listCategories() {
  return (await categoryRepository.findAll()).map(toCategory);
}

export async function createCategory(input) {
  try {
    return toCategory(await categoryRepository.create(input));
  } catch (err) {
    if (isPrismaError(err, 'P2002')) throw nameTaken();
    throw err;
  }
}

const notFound = () =>
  new AppError({ status: 404, code: 'NOT_FOUND', message: 'Categoria no encontrada' });

const hasProducts = (productsCount) =>
  new AppError({
    status: 409,
    code: 'CONFLICT',
    message: 'La categoria tiene productos: muevelos o eliminalos antes de borrarla',
    details: { productsCount },
  });

export async function updateCategory(id, input) {
  try {
    return toCategory(await categoryRepository.update(id, input));
  } catch (err) {
    if (isPrismaError(err, 'P2002')) throw nameTaken();
    if (isPrismaError(err, 'P2025')) throw notFound();
    throw err;
  }
}

// Eliminar solo una categoria vacia. Las demas quedan renumeradas (1, 2, 3...).
export async function deleteCategory(id) {
  let result;
  try {
    result = await categoryRepository.remove(id);
  } catch (err) {
    // Se creo un producto en ella justo entre el conteo y el borrado (la base lo impide: ON DELETE RESTRICT)
    if (isPrismaError(err, 'P2003')) throw hasProducts(1);
    throw err;
  }
  if (result.notFound) throw notFound();
  if (result.productsCount) throw hasProducts(result.productsCount);
}
