import { ListaResenas } from '@/components/ListaResenas';
import { Pantalla } from '@/components/Pantalla';

/**
 * Reseñas de las clientas (administradora). El corazón marca una reseña como destacada: solo esas se muestran
 * en la página de inicio de la web, en «Lo que dicen quienes nos visitan». Volver a tocarlo la quita.
 */
export default function Resenas() {
  return (
    <Pantalla>
      <ListaResenas />
    </Pantalla>
  );
}
