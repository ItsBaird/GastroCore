// DELETE /api/staff/shifts/:id con la app real: solo ADMIN y solo un turno programado. El repositorio va simulado.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { shiftRepository } from '../repositories/shift.repository.js';
import { SHIFT_ID, call, makeShift, startApp, tokenFor } from '../test/helpers.js';

vi.mock('../repositories/shift.repository.js', () => ({
  shiftRepository: { deleteScheduled: vi.fn(), findById: vi.fn() },
}));

const URL = `/api/staff/shifts/${SHIFT_ID}`;
const del = (token) => call(app.base, 'DELETE', URL, { token });

let app;
beforeAll(async () => {
  app = await startApp();
});
afterAll(() => app.close());
beforeEach(() => {
  vi.resetAllMocks();
});

describe('DELETE /api/staff/shifts/:id', () => {
  it('el ADMIN elimina un turno programado: 204 sin cuerpo', async () => {
    shiftRepository.deleteScheduled.mockResolvedValue(true);

    const res = await del(tokenFor('ADMIN'));

    expect(res.status).toBe(204);
    expect(shiftRepository.deleteScheduled).toHaveBeenCalledWith(SHIFT_ID);
  });

  it.each(['activo', 'finalizado'])(
    'turno %s: 409 INVALID_TRANSITION con el estado (es registro de asistencia)',
    async (status) => {
      shiftRepository.deleteScheduled.mockResolvedValue(false);
      shiftRepository.findById.mockResolvedValue(
        makeShift({ status, actualStart: new Date('2026-11-09T13:05:00Z') }),
      );

      const res = await del(tokenFor('ADMIN'));

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({ code: 'INVALID_TRANSITION', details: { status } });
    },
  );

  it('no existe: 404', async () => {
    shiftRepository.deleteScheduled.mockResolvedValue(false);
    shiftRepository.findById.mockResolvedValue(null);

    const res = await del(tokenFor('ADMIN'));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it.each(['WAITER', 'COOK'])('%s: 403 sin llegar al repositorio', async (role) => {
    const res = await del(tokenFor(role));

    expect(res.status).toBe(403);
    expect(shiftRepository.deleteScheduled).not.toHaveBeenCalled();
  });

  it('sin token: 401', async () => {
    expect((await del()).status).toBe(401);
  });

  it('id que no es UUID: 400', async () => {
    const res = await call(app.base, 'DELETE', '/api/staff/shifts/no-es-uuid', {
      token: tokenFor('ADMIN'),
    });

    expect(res.status).toBe(400);
    expect(shiftRepository.deleteScheduled).not.toHaveBeenCalled();
  });
});
