// Orden de las categorias siempre consecutivo (1, 2, 3...), sin repetidos ni huecos. Funcion pura: recibe las
// categorias ya ordenadas como las muestra el menu (displayOrder ascendente, sin orden al final, desempate por
// nombre) y decide la posicion final de cada una.
//   - position undefined: la categoria conserva su lugar actual (p. ej. al cambiar solo el nombre).
//   - position null: va al final.
//   - position N: queda en el puesto N y las demas desde N se corren una posicion. Fuera de rango se ajusta a
//     1..total (0 o un numero mayor que la cantidad de categorias).
//   - targetId null: solo se renumera (p. ej. despues de eliminar una).
// Devuelve [{ categoryId, from, displayOrder }]; `from` es el valor anterior, para escribir solo las que cambian.
export function arrangeCategories(sorted, targetId, position) {
  const target = targetId ? sorted.find((c) => c.categoryId === targetId) : undefined;
  let list = sorted;

  if (target) {
    const others = sorted.filter((c) => c.categoryId !== targetId);
    let place;
    if (position === undefined) place = sorted.indexOf(target) + 1;
    else if (position === null) place = others.length + 1;
    else place = Math.min(Math.max(position, 1), others.length + 1);
    list = [...others.slice(0, place - 1), target, ...others.slice(place - 1)];
  }

  return list.map((c, i) => ({
    categoryId: c.categoryId,
    from: c.displayOrder,
    displayOrder: i + 1,
  }));
}
