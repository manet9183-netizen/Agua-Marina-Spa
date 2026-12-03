import { useLocalSearchParams } from 'expo-router';

import { PaginaError, codigoValido } from '@/components/PaginaError';

/* Pantalla genérica de error */
export default function Error() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  return <PaginaError codigo={codigoValido(Number(codigo ?? 500))} />;
}
