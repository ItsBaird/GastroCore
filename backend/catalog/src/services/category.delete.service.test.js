import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryRepository } from '../repositories/category.repository.js';
import { CATEGORY_ID } from '../test/helpers.js';
import { deleteCategory } from './category.service.js';

vi.mock('../repositories/category.repository.js', () => ({
  categoryRepository: { remove: vi.fn() },
}));

const prismaError = (code) =>
  new Prisma.PrismaClientKnownRequestError('x', { code, clientVersion: 'test' });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('deleteCategory: solo categorias vacias', () => {
  it('vacia: se elimina', async () => {
    categoryRepository.remove.mockResolvedValue({ deleted: true });

    await expect(deleteCategory(CATEGORY_ID)).resolves.toBeUndefined();
    expect(categoryRepository.remove).toHaveBeenCalledWith(CATEGORY_ID);
  });

  it('con productos: 409 CONFLICT con la cantidad', async () => {
    categoryRepository.remove.mockResolvedValue({ productsCount: 3 });

    await expect(deleteCategory(CATEGORY_ID)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
      details: { productsCount: 3 },
    });
  });

  it('no existe: 404', async () => {
    categoryRepository.remove.mockResolvedValue({ notFound: true });

    await expect(deleteCategory(CATEGORY_ID)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('un producto entro justo antes del borrado (P2003): 409, no 500', async () => {
    categoryRepository.remove.mockRejectedValue(prismaError('P2003'));

    await expect(deleteCategory(CATEGORY_ID)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
  });

  it('otro error de la base se propaga', async () => {
    categoryRepository.remove.mockRejectedValue(new Error('caida'));

    await expect(deleteCategory(CATEGORY_ID)).rejects.toThrow('caida');
  });
});
