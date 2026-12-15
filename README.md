# Documentos legales de Radar de Ofertas

Sitio estático en español para publicar las condiciones de uso y la política de privacidad de un bot de Discord que avisa de restock y cambios de precio en periféricos.

## Archivos

- `index.html`: portada legal.
- `terms.html`: condiciones de uso.
- `privacy.html`: política de privacidad.
- `styles.css`: estilos compartidos y diseño adaptable.
- `.github/workflows/pages.yml`: publicación automática en GitHub Pages al actualizar la rama `main`.

## Antes de publicar

1. Sustituye el nombre provisional “Radar de Ofertas” por el nombre real del bot, si es distinto.
2. En `privacy.html`, completa la identidad del operador, un medio de contacto y el plazo real de conservación de registros y copias de seguridad.
3. Verifica los datos que almacena realmente el bot, cómo se borran, dónde se alojan y qué proveedores acceden a ellos. Ajusta la política para que coincida con esa implementación.
4. Confirma si existen enlaces de afiliado o acuerdos comerciales y revela claramente cualquier relación aplicable.
5. Revisa ambos textos conforme a la jurisdicción donde operas y a los países de tus usuarios. Estos documentos son una base informativa, no asesoramiento legal.

## Publicar con GitHub Pages

1. Crea un repositorio en GitHub y sube el contenido de esta carpeta, incluida la carpeta `.github/workflows`.
2. Usa la rama `main`. El flujo de trabajo de GitHub Actions publicará el sitio automáticamente después de cada actualización.
3. En el repositorio, abre **Settings → Pages** y selecciona **GitHub Actions** como origen si todavía no está seleccionado.
4. Cuando termine la primera publicación, GitHub mostrará la URL del sitio en esa misma sección. Tendrá esta forma: `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`.
5. Los documentos estarán en `/terms.html` y `/privacy.html` dentro de esa dirección.

Sin un repositorio remoto en GitHub, la página solo existe como archivo local `file:///` y no se puede abrir públicamente desde Discord u otros dispositivos.
