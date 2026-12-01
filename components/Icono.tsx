import { SymbolView } from 'expo-symbols';

/**
 * Icono del sistema: SF Symbols en iOS y Material Symbols en Android/web (mismo patrón que la barra inferior).
 * Se pasa el nombre de cada plataforma para no depender de un mapeo oculto.
 */
export function Icono({ ios, material, color, size = 20 }: { ios: string; material: string; color: string; size?: number }) {
  // El tipo de `name` es una unión enorme de símbolos válidos; los nombres se validan en el desarrollo con la propia librería.
  const nombre = { ios, android: material, web: material } as never;
  return <SymbolView name={nombre} tintColor={color} size={size} />;
}
