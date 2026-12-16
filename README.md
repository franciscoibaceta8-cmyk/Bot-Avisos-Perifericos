# Documentos legales de Radar de Ofertas

Sitio estático en español para publicar las condiciones de uso y la política de privacidad de **Radar de Ofertas**, un bot de Discord que envía alertas de restock y cambios de precio en periféricos.

## Archivos incluidos

- `index.html`: portada legal del proyecto.
- `terms.html`: condiciones de uso del servicio.
- `privacy.html`: política de privacidad y tratamiento de datos.
- `styles.css`: hoja de estilos compartida con diseño adaptable.
- `.github/workflows/pages.yml`: flujo de trabajo de GitHub Actions para despliegue automático en GitHub Pages desde la rama `main`.

## Estructura y funcionamiento del bot

El bot opera mediante consultas periódicas a páginas públicas de productos para detectar disponibilidad y variaciones de precio. Solo almacena localmente en formato JSON las URLs monitoreadas, el último precio registrado y el estado de stock de cada artículo, sin recopilar mensajes privados ni datos personales de los usuarios de Discord más allá de la configuración del canal o webhook donde se envían las notificaciones.
