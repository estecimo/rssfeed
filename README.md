# Lector Web de RSS Feeds

Una aplicación web moderna y personalizable para la gestión y lectura de canales RSS (RSS Feeds). Construida con un backend ligero en PHP, almacenamiento en base de datos automatizada SQLite y un frontend altamente estilizado con Vanilla JS y CSS empleando técnicas de diseño Glassmorphism en modo claro.

## 🚀 Características Principales

- **Gestión de Feeds**: Permite agregar y eliminar URLs de feeds RSS de forma dinámica.
- **Actualización Bajo Demanda**: Extracción manual de noticias mediante un botón.
- **Base de Datos Embebida**: Toda la información de fuentes (feeds) y noticias se almacena localmente mediante SQLite.
- **Visualización Completa**: Las noticias se presentan en un moderno grid de tarjetas (cards) exponiendo el Título, Fecha de publicación, URL original, Descripción y Categorías (etiquetas).
- **Ordenamiento Dinámico**: Permite al usuario organizar las noticias:
  - Por fecha (Más recientes / Más antiguas).
  - Alfabéticamente por Título (A-Z / Z-A).
  - Alfabéticamente por Categorías.
- **Búsqueda en Tiempo Real**: Función Live Search con *debouncing* para filtrar instantáneamente por coincidencia de texto en títulos, descripciones y categorías.
- **Diseño Premium**: Interfaz adaptable (responsive) con combinaciones de grises, paneles translúcidos borrosos (Mica / Glassmorphism) y animaciones sutiles sin requerir frameworks CSS masivos.

## 🛠️ Stack Tecnológico

- **Frontend**: HTML5 Semántico, CSS3 nativo (Variables CSS, Flexbox, CSS Grid) y JavaScript Vanilla (con promesas y async/await para peticiones AJAX al API).
- **Backend / API**: PHP Puro (PHP Data Objects PDO).
- **Motor de Base de Datos**: SQLite3.
- **Procesamiento XML / RSS**: Librería `simplepie/simplepie` (Añadida mediante Composer) para un parseo infalible de diferentes formatos (RSS 0.9x, 1.0, 2.0 y Atom).

## 📥 Prerequisitos del Servidor

Para correr este proyecto necesitas:
- **PHP >= 8.0**
- Extensión **PDO SQLite** habilitada en tu archivo `php.ini` (`extension=pdo_sqlite`, `extension=sqlite3`).
- Extensión **cURL** habilitada en `php.ini` (`extension=curl`) requerida por SimplePie para buscar el contenido externo.
- **Composer** (Opcional, pero recomendado si necesitas reinstalar `simplepie`).

## ⚙️ Instalación y Uso Local

1.  **Clonar el proyecto** o colocar la carpeta de archivos en tu directorio de servidor local (Htdocs de XAMPP, WWW de Wamp, o simplemente un directorio general si usarás el servidor nativo de PHP).
2.  **Instalar dependencias**:
    Abre tu terminal en la carpeta principal del proyecto y asegúrate de instalar SimplePie:
    ```bash
    composer install
    ```
    *(Si el proyecto ya tiene la carpeta `/vendor`, puedes omitir este paso).*
3.  **Iniciar el Servidor**:
    Si utilizas el servidor integrado de PHP, navega hacia la carpeta del proyecto en tu terminal y corre:
    ```bash
    php -S localhost:8000
    ```
4.  **Acceder a la Aplicación**:
    Abre tu navegador web en `http://localhost:8000`. 
    
    *Nota: En tu primera visita, el archivo de la base de datos `rssfeed.sqlite` junto a sus tablas (`feeds` y `news`) se crearán automática y mágicamente gracias a las instrucciones codificadas en `config.php`.*

## 📝 Uso de la Interfaz

1. Escribe la ruta de tu XML en el panel izquierdo (Ej. `http://feeds.bbci.co.uk/news/world/rss.xml` o cualquier otro compatible) y haz clic en el botón de "**+**" .
2. Pulsa el botón principal **"Actualizar Noticias"** para que el backend acuda al archivo XML de tu nueva fuente y descargue todas las noticias para insertarlas en la red de tu SQLite.
3. Utiliza la caja superior central de la pantalla para buscar titulares específicos o el menú desplegable adyacente para cambiar el esquema de orden.
4. para quitar una fuente y todas las noticias arrastradas por ella, haz un clic en el icono rojo miniatura de la papelera en la barra lateral debajo de su enlace.

## 🛠️ Solución de Problemas (Troubleshooting)

### Error 500 al Actualizar Noticias o Cargar la Aplicación
Si observas errores de código **500 Internal Server Error** en tu consola (por ejemplo, al solicitar `api.php?action=get_feeds` o `api.php?action=get_news`), lo más probable es que tu entorno PHP no esté cargando los drivers de **SQLite**.

**¿Para qué sirve el archivo `php.ini` en este directorio?**
Este proyecto incluye un archivo `php.ini` local preconfigurado que habilita automáticamente las extensiones de `pdo_sqlite` y `sqlite3` necesarias para que la base de datos funcione de forma local sin modificar la instalación global de PHP en tu computadora.

**Cómo solucionarlo:**
Si usas el servidor integrado de PHP, asegúrate de levantar el entorno instruyéndolo a que cargue el archivo `php.ini` local, añadiendo la bandera `-c php.ini`:
```bash
php -c php.ini -S localhost:8000
```
Alternativamente, puedes modificar el archivo `php.ini` **global** de tu instalación de PHP (usualmente dentro de `C:\Program Files\php\php.ini`) descomentando las líneas `;extension=pdo_sqlite` y `;extension=sqlite3`. Si haces esto, los drivers se cargarán siempre en todos tus proyectos y entonces podrás omitir la bandera `-c php.ini`.