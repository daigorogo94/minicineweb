# Entertainment Land

Sitio estático con una biblioteca visual de 12 episodios de muestra.

## Estado de esta versión

- Cada uno de los 12 episodios tiene un botón individual para descargar y otro para reproducir.
- La reproducción está desactivada.
- Inicio de sesión, registro y activación de un código por cuenta están preparados para Supabase.
- Las descargas privadas usan una función de Supabase que registra solicitudes y entrega enlaces firmados de corta duración.
- El informe de descarga lo envía el usuario; la página no puede demostrar por sí sola que un archivo se guardó completo o que no se copió.
- No se han subido videos a GitHub. Usa únicamente videos propios o con licencia para distribuir.

## GitHub Pages

En el repositorio, ve a **Settings → Pages** y selecciona **Deploy from a branch**, branch `main`, carpeta `/(root)`. La ruta prevista de esta página es:

`https://daigorogo94.github.io/minicineweb/entertainment-land/`

## Configuración pendiente

1. Ejecuta `supabase/schema.sql` en el SQL Editor.
2. Crea un bucket privado `episodes` en Supabase Storage; sube los videos y registra cada ruta en `public.episode_assets`.
3. Despliega `supabase/functions/episode-download` y configura sus secretos `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. La clave `service_role` solo va en secretos del servidor.
4. En `auth-config.js`, configura Project URL y la clave pública anon/publishable.
5. Configura la URL de GitHub Pages en Supabase Authentication → URL Configuration.
6. Para Google OAuth, habilita Google en Supabase y configura también las credenciales de OAuth en Google Cloud.
7. Inserta el hash SHA-256 de cada código en `public.access_codes.code_hash`; el código queda vinculado a la primera cuenta que lo activa.

Nunca publiques `service_role`, contraseñas ni secretos OAuth en estos archivos. La función registra cada solicitud y el estado que reporte el usuario; esa confirmación no es una prueba técnica de descarga completa. GitHub Pages por sí solo no protege los videos.

