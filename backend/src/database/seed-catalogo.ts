import { DataSource } from 'typeorm';
import { Categoria } from '../catalogo/entities/categoria.entity';
import { Servicio, TipoServicio } from '../catalogo/entities/servicio.entity';

/** Categorías definidas en la especificación, en el orden de la landing. */
export const CATEGORIAS_BASE = [
  'Pilates',
  'Spa & masajes',
  'Faciales',
  'Nails',
  'Cejas y pestañas',
  'Depilación definitiva',
];

/**
 * Pilates es un único servicio de tipo CLASE (decisión del handoff).
 * Los precios quedan sin definir ([PRECIO]): se cargan desde el panel.
 */
const PILATES = {
  nombre: 'Clase de Pilates',
  tipo: TipoServicio.CLASE,
  duracionMin: 50,
  descripcion:
    'Clases en grupos reducidos para todos los niveles. Trabajamos fuerza, postura, respiración y movilidad, con atención personalizada.',
  descripcionLarga:
    'Clases en grupos reducidos, abiertas a todas las personas sin importar su experiencia. La profesional adapta cada ejercicio a quien lo hace, para trabajar fuerza, postura, respiración y movilidad de forma segura.',
  indicaciones: 'Llegá 10 minutos antes y traé medias antideslizantes.',
};

/** Crea lo que falte; no modifica lo que ya existe. Devuelve qué creó. */
export async function seedCatalogo(ds: DataSource): Promise<string[]> {
  const creados: string[] = [];
  const categorias = ds.getRepository(Categoria);
  const servicios = ds.getRepository(Servicio);

  for (const [orden, nombre] of CATEGORIAS_BASE.entries()) {
    if (!(await categorias.existsBy({ nombre }))) {
      await categorias.save(
        categorias.create({
          nombre,
          orden,
          permiteClases: nombre === 'Pilates',
        }),
      );
      creados.push(`categoría ${nombre}`);
    }
  }

  const pilates = await categorias.findOneByOrFail({ nombre: 'Pilates' });
  if (!(await servicios.existsBy({ tipo: TipoServicio.CLASE }))) {
    await servicios.save(
      servicios.create({ ...PILATES, categoriaId: pilates.id }),
    );
    creados.push(`servicio ${PILATES.nombre}`);
  }
  return creados;
}
