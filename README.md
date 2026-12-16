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

## Lista de verificación antes de publicar

1. Confirmar que el nombre **Radar de Ofertas** coincida con el nombre registrado en el Portal de Desarrolladores de Discord.
2. Verificar que en `privacy.html` figuren los datos de contacto del responsable del proyecto (**Francisco Ibaceta**) y el plazo de conservación de registros técnicos.
3. Revisar que `terms.html` y `privacy.html` reflejen con exactitud las tiendas monitoreadas, el alojamiento utilizado y la ausencia de enlaces de afiliado o acuerdos comerciales (o declarar su existencia si se incorporan en el futuro).
4. Validar ambos documentos de acuerdo con la legislación aplicable en Chile y las políticas vigentes para desarrolladores de Discord.

## Despliegue en GitHub Pages

1. Inicializar el repositorio local y vincularlo a GitHub bajo la cuenta `franciscoibaceta8-cmyk` en la rama `main`.
2. Subir todos los archivos de esta carpeta, incluyendo `.github/workflows/pages.yml`.
3. En el repositorio en GitHub, ir a **Settings > Pages** y seleccionar **GitHub Actions** como fuente de compilación y despliegue.
4. Una vez finalizado el flujo de trabajo, el sitio quedará disponible en `https://franciscoibaceta8-cmyk.github.io/NOMBRE-DEL-REPOSITORIO/`, con los enlaces directos `/terms.html` y `/privacy.html` listos para registrar en la configuración de la aplicación en Discord.
