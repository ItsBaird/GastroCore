import { z } from 'zod';

export const categoryIdParamsSchema = z.object({
  id: z.uuid('El id debe ser un UUID valido'),
});

// CategoryInput del contrato. displayOrder es el puesto en el menu: con N la categoria queda en el puesto N y las
// demas se corren (siempre 1, 2, 3...); fuera de rango se ajusta. En POST, omitido o null la deja al final; en
// PUT, omitido conserva su puesto y null la manda al final.
export const categoryInputSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(1, 'El nombre es obligatorio')
    .max(80, 'El nombre admite hasta 80 caracteres'),
  displayOrder: z
    .number({ error: 'El orden debe ser un numero entero' })
    .int('El orden debe ser un numero entero')
    .min(0, 'El orden no puede ser negativo')
    .max(10000, 'El orden admite hasta 10000')
    .nullable()
    .optional(),
});
