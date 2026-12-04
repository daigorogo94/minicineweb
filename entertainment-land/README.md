# Entertainment Land

Sitio estático de muestra con una biblioteca inspirada en Steam. La página se encuentra en esta carpeta y puede servirse desde GitHub Pages como:

`https://daigorogo94.github.io/minicineweb/entertainment-land/`

## Publicación

En GitHub, abre **Settings → Pages** del repositorio y configura **Deploy from a branch**, branch `main`, carpeta `/(root)`. Luego abre la URL de arriba. La activación puede tardar unos minutos.

## Estado

- Incluye interfaz de biblioteca, inicio/registro de muestra y reproductor de demostración.
- La autenticación real requiere configurar Supabase en `auth-config.js` y habilitar Google OAuth en el proyecto de Supabase.
- No contiene los videos ni habilita streaming/DRM. Añade únicamente contenido propio o con licencia, usando un proveedor de video compatible.
- GitHub Pages publica el contenido como sitio público; no sirve para mantener capítulos privados o protegerlos detrás de un pago.
