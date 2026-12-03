import { useLocalSearchParams } from 'expo-router';

import { ContenidoAjustes, TITULOS, type Seccion } from '@/components/PanelAjustes';
import { Pantalla } from '@/components/Pantalla';
import { PageHeader } from '@/components/ui/Layout';

/** Pantalla de ajustes (la misma información que el panel del menú de la cabecera): /ajustes?seccion=agenda|inventario|cuenta. */
export default function Ajustes() {
  const { seccion } = useLocalSearchParams<{ seccion?: string }>();
  const s: Seccion = seccion === 'inventario' || seccion === 'cuenta' ? seccion : 'agenda';
  return (
    <Pantalla>
      <PageHeader sobretitulo="Ajustes" titulo={TITULOS[s].titulo} descripcion={TITULOS[s].descripcion} />
      <ContenidoAjustes seccion={s} />
    </Pantalla>
  );
}
