import { describe, expect, it } from 'vitest';
import { arrangeCategories } from './categoryOrder.js';

const cat = (categoryId, displayOrder) => ({ categoryId, displayOrder });
const ids = (out) => out.map((c) => c.categoryId);
const orders = (out) => out.map((c) => c.displayOrder);

// A1 B2 C3 D4, ya ordenadas como las devuelve la base
const FOUR = [cat('A', 1), cat('B', 2), cat('C', 3), cat('D', 4)];

describe('arrangeCategories: orden siempre consecutivo', () => {
  it('nueva en el puesto 2: las demas desde el 2 se corren', () => {
    const sorted = [...FOUR, cat('N', null)];
    const out = arrangeCategories(sorted, 'N', 2);

    expect(ids(out)).toEqual(['A', 'N', 'B', 'C', 'D']);
    expect(orders(out)).toEqual([1, 2, 3, 4, 5]);
  });

  it('nueva sin orden (null) va al final', () => {
    const out = arrangeCategories([...FOUR, cat('N', null)], 'N', null);

    expect(ids(out)).toEqual(['A', 'B', 'C', 'D', 'N']);
    expect(orders(out)).toEqual([1, 2, 3, 4, 5]);
  });

  it('mover hacia arriba (4 -> 1) y hacia abajo (1 -> 3)', () => {
    expect(ids(arrangeCategories(FOUR, 'D', 1))).toEqual(['D', 'A', 'B', 'C']);
    expect(ids(arrangeCategories(FOUR, 'A', 3))).toEqual(['B', 'C', 'A', 'D']);
  });

  it('sin posicion (solo cambio de nombre) conserva el puesto', () => {
    const out = arrangeCategories(FOUR, 'C', undefined);

    expect(ids(out)).toEqual(['A', 'B', 'C', 'D']);
    expect(out.every((c) => c.from === c.displayOrder)).toBe(true);
  });

  it('fuera de rango se ajusta: 0 -> 1 y 99 -> ultimo', () => {
    expect(ids(arrangeCategories(FOUR, 'C', 0))).toEqual(['C', 'A', 'B', 'D']);
    expect(ids(arrangeCategories(FOUR, 'A', 99))).toEqual(['B', 'C', 'D', 'A']);
  });

  it('normaliza datos viejos con repetidos y huecos (1, 1, 1, 2, 3, 5)', () => {
    // Como en la base local: Entradas 1, Pizzas 1, prueba1 1, Bebidas 2, Pastas 3, Postres 5
    const legacy = [
      cat('Entradas', 1),
      cat('Pizzas', 1),
      cat('prueba1', 1),
      cat('Bebidas', 2),
      cat('Pastas', 3),
      cat('Postres', 5),
    ];
    const out = arrangeCategories(legacy, null);

    expect(ids(out)).toEqual(['Entradas', 'Pizzas', 'prueba1', 'Bebidas', 'Pastas', 'Postres']);
    expect(orders(out)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('despues de eliminar (sin categoria objetivo) cierra el hueco', () => {
    const out = arrangeCategories([cat('A', 1), cat('C', 3), cat('D', 4)], null);

    expect(orders(out)).toEqual([1, 2, 3]);
    expect(out.filter((c) => c.from !== c.displayOrder).map((c) => c.categoryId)).toEqual([
      'C',
      'D',
    ]);
  });

  it('una sola categoria queda en 1, pida el puesto que pida', () => {
    expect(orders(arrangeCategories([cat('A', null)], 'A', 7))).toEqual([1]);
  });
});
