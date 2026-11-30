// DELETE /api/catalog/categories/:id con la app real: solo ADMIN, 204 si estaba vacia. El repositorio va simulado.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryRepository } from '../repositories/category.repository.js';
import { CATEGORY_ID, call, startApp, tokenFor } from '../test/helpers.js';

vi.mock(
  '../repositories/photo.repository.js',
  async () => (await import('../test/photoStore.js')).photoMock,
);
vi.mock('../repositories/category.repository.js', () => ({
  categoryRepository: { remove: vi.fn() },
}));

const URL = `/api/catalog/categories/${CATEGORY_ID}`;

let app;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.close());
beforeEach(() => {
  vi.resetAllMocks();
});

describe('DELETE /api/catalog/categories/:id', () => {
  it('el ADMIN elimina una categoria vacia: 204 sin cuerpo', async () => {
    categoryRepository.remove.mockResolvedValue({ deleted: true });

    const res = await call(app.base, 'DELETE', URL, { token: tokenFor('ADMIN') });

    expect(res.status).toBe(204);
    expect(categoryRepository.remove).toHaveBeenCalledWith(CATEGORY_ID);
  });

  it('con productos: 409 CONFLICT con productsCount', async () => {
    categoryRepository.remove.mockResolvedValue({ productsCount: 2 });

    const res = await call(app.base, 'DELETE', URL, { token: tokenFor('ADMIN') });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT', details: { productsCount: 2 } });
  });

  it('no existe: 404', async () => {
    categoryRepository.remove.mockResolvedValue({ notFound: true });

    const res = await call(app.base, 'DELETE', URL, { token: tokenFor('ADMIN') });

    expect(res.status).toBe(404);
  });

  it.each(['WAITER', 'COOK'])('%s: 403 sin llegar al repositorio', async (role) => {
    const res = await call(app.base, 'DELETE', URL, { token: tokenFor(role) });

    expect(res.status).toBe(403);
    expect(categoryRepository.remove).not.toHaveBeenCalled();
  });

  it('sin token: 401', async () => {
    expect((await call(app.base, 'DELETE', URL)).status).toBe(401);
  });

  it('id que no es UUID: 400', async () => {
    const res = await call(app.base, 'DELETE', '/api/catalog/categories/no-es-uuid', {
      token: tokenFor('ADMIN'),
    });

    expect(res.status).toBe(400);
    expect(categoryRepository.remove).not.toHaveBeenCalled();
  });
});
