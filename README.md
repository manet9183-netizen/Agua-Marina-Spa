# Agua Marina Spa · App móvil

App móvil de **Agua Marina · Clínica de Belleza & Spa** (BridgeCode Solutions) para la **administradora**
(las clientas usan la web). Hecha con **Expo SDK 58 + Expo Router** (React Native nativo, Android e iOS).

Habla con la misma API y la misma base que la web: una cita agendada en la web aparece en la agenda de la
app, y una venta o promoción hecha en la app se ve en la web.

## Inicio rápido

```bash
npm install
npx expo start        # abre en el teléfono con Expo Go o en un emulador
npm run lint
npx tsc --noEmit
```

Necesitas la API corriendo (repo/carpeta `AguaMarinaServer`, puerto 4000) y entrar con una cuenta de administradora.
La dirección de la API está en `config.json`:

| `apiUrl` | Uso |
|---|---|
| `"auto"` (por defecto) | En desarrollo usa la IP de la computadora que sirve Expo, puerto 4000 (teléfono y PC en la misma Wi-Fi) |
| `"https://tu-dominio/api"` | Producción |

`EXPO_PUBLIC_API_URL`, si existe, tiene prioridad. Las librerías con código nativo (como el escáner) pueden
requerir un *development build* (`npx expo run:android|ios` o `eas build --profile development`).

## Qué incluye

| Pestaña / pantalla | Para qué |
|---|---|
| Agenda | Citas del día, agendar para un cliente, cerrar o cancelar |
| Venta | Punto de venta con tickets (popup), clientes buscables y ventas de los últimos 30 días |
| Apartados | Click & collect: confirmar pago al recoger, cancelar; los no recogidos en 3 días se pierden |
| Inventario | Existencias, movimientos y alertas, con escáner de códigos de barras |
| Catálogo | Servicios y productos con fotos de la galería, categorías y eliminar |
| Promociones | Con varios servicios y productos relacionados y hasta 4 imágenes |
| Reportes | Gráficas y comparativos |
| Ajustes | Mi perfil, reseñas de clientes (destacar con el corazón) y configuración |

La **campanita** avisa de citas, cancelaciones, reseñas y apartados, con acciones según el aviso. Las pantallas
se actualizan al volver a ellas, sin deslizar para recargar.

## Estructura

```
app/          Rutas (Expo Router); (admin) son las pestañas
components/   Campanita, Avatar, BuscadorClienta, EditorImagenes, TicketModal… y ui/
constants/    Tema (mismos colores y tipografía que la web)
hooks/        useAsync (carga con estados cargando / error / datos)
lib/          api (cliente HTTP), types, store, validation, dates, format, ticket
```

## Más información

La guía para publicar, probar web y móvil a la vez y subir a GitHub está en
`AguaMarinaSpaWeb/docs/GUIA-FINAL.md`.
