# Zona Bikers — Entrega final, Full Stack II

React + API REST Spring Boot + MySQL. Se mantiene el diseño, catálogo, ofertas, carrito y chat de Zona Bikers. Los productos, usuarios, sesiones y pedidos se persisten en el servidor. El pago sigue siendo una **simulación sin cobros**.

## Equipo

- Camilo Contreras: estilos y vistas.
- Víctor Salas: estructura e integración.
- Kevin Valdes: lógica y validaciones.

## Arquitectura de entrega

Rama de entrega: **`ajustes-examen`**.

| Componente | Ejecución |
|---|---|
| Frontend React con Vite | Local: `http://localhost:5173` |
| Backend Spring Boot con Java 21 | AWS EC2, servicio `zona-bikers` |
| Base de datos MySQL 8.4 | Docker dentro de EC2, contenedor `zona-bikers-mysql` |
| Proxy Nginx | Entrada HTTPS hacia el backend |

- API: [https://3-89-129-226.sslip.io/api](https://3-89-129-226.sslip.io/api).
- Swagger: [Swagger UI en AWS](https://3-89-129-226.sslip.io/swagger-ui/index.html).

El navegador ejecuta el frontend local y consulta la API por HTTPS mediante Nginx en EC2; Spring Boot persiste los datos en MySQL dentro de esa instancia.

## Inicio rápido: frontend local conectado a AWS

Requiere Node.js y npm compatibles con el `package-lock.json`. Desde la raíz del proyecto, en la rama `ajustes-examen`:

```powershell
npm ci
```

Abrir `.env.local` en la raíz (crearlo si no existe) y agregar o reemplazar **únicamente** la variable siguiente, conservando todas las demás variables y sin duplicar la clave. No sobrescribir el archivo con `.env.example` si ya existe.

```dotenv
VITE_API_URL=https://3-89-129-226.sslip.io/api
```

```powershell
npm.cmd run dev -- --port 5173 --strictPort
```

Abrir [http://localhost:5173](http://localhost:5173). Reiniciar Vite después de cambiar variables. `--strictPort` impide que Vite cambie de puerto si el 5173 está ocupado; liberar ese puerto antes de reintentar. Se conserva HashRouter, por ejemplo `http://localhost:5173/#/login`.

**En esta modalidad no se inicia el backend local, Laragon ni Docker Desktop.** MySQL y Spring Boot ya se ejecutan en EC2. `VITE_API_URL` es una URL pública: nunca colocar contraseñas, tokens ni secretos en variables `VITE_` ni subir archivos `.env.local` al repositorio.

## Alternativa: instalación completamente local

### Requisitos

- Node.js y npm compatibles con el package-lock (verificado con Node 26.7.0).
- **JDK 21**, `JAVA_HOME` apuntando a su carpeta.
- MySQL local, puerto 3306 (Laragon). Base creada: `zona_bikers`.
- Backend en **Backend/**, artifact `zona-bikers-backend`, paquete real `cl.duoc.zonabikers`.
- Spring Boot **4.2.0**, springdoc **3.2.1**. No copiar las dependencias Boot 3 de los ejemplos del profesor.

### MySQL y backend locales

Si la base aún no existe, ejecutar en MySQL:

```sql
CREATE DATABASE IF NOT EXISTS zona_bikers CHARACTER SET utf8mb4;
```

Crear `Backend/.env.local` a partir de `Backend/.env.example` si aún no existe; si existe, editarlo conservando sus otras variables. Completar:

| Variable | Uso |
|---|---|
| `DB_URL` | `jdbc:mysql://127.0.0.1:3306/zona_bikers` |
| `DB_USERNAME`, `DB_PASSWORD` | Credenciales propias de la instancia MySQL local. |
| `JWT_SECRET` | Secreto aleatorio de al menos 32 bytes, obligatorio. |
| `JWT_MINUTES` | Duración de sesión, 60 por defecto; entre 1 y 1440. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creación inicial opcional de administrador. No modifica una cuenta existente. Correo @duoc.cl, @profesor.duoc.cl o @gmail.com; contraseña de 8 caracteres como mínimo, hasta 72 bytes. |
| `FRONTEND_ORIGINS` | Orígenes CORS exactos separados por coma; localhost:5173 y 127.0.0.1:5173 por defecto. |
| `SERVER_PORT` | 8080 por defecto. |
| `SEED_CATALOG` | true carga los cuatro productos originales si la tabla está vacía. Poner false después de la primera carga si se desea mantener un catálogo vacío. |

Generar un secreto local, copiarlo a `JWT_SECRET` y no compartirlo:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"
```

Arrancar desde la raíz:

```powershell
$env:JAVA_HOME = 'RUTA_A_TU_JDK_21'
powershell -ExecutionPolicy Bypass -File Backend/run.ps1
```

El script lee `Backend/.env.local` sin ejecutar su contenido y lanza el Maven Wrapper. Como alternativa, definir las variables en el entorno/IDE y ejecutar `Backend/mvnw.cmd -f Backend/pom.xml spring-boot:run`. Spring Boot por sí solo **no lee archivos .env**.

Comprobar `http://localhost:8080/api/prueba`. Hibernate crea las tablas mediante `ddl-auto=update`; esta configuración está destinada al desarrollo local. Para gestionar cambios de esquema en producción se requieren migraciones versionadas; el despliegue de entrega ya utiliza HTTPS mediante Nginx.

Los archivos .env.local, logs y target están ignorados por Git. No poner secretos en variables `VITE_`. Después de crear el administrador se pueden retirar ADMIN_EMAIL y ADMIN_PASSWORD del entorno; la cuenta y su hash permanecen en MySQL. No hay contraseñas predeterminadas en el código.

### Frontend local

En otra terminal, desde la raíz:

```powershell
npm ci
npm.cmd run dev -- --port 5173 --strictPort
```

Para esta alternativa, agregar o reemplazar únicamente `VITE_API_URL` en `.env.local` de la raíz, conservando las demás variables:

```dotenv
VITE_API_URL=http://localhost:8080/api
```

Esta también es la URL predeterminada si la variable no está definida. Reiniciar Vite tras editar variables.

Abrir `http://localhost:5173`. Mantener el puerto 5173 con `--strictPort`, correspondiente al origen CORS local configurado por defecto.

## Chat

El chat sigue usando `server/chat.js`: Vite conserva su middleware `/api/chat`, independiente de la API de negocio. Para ejecutar el servidor Node separado: `npm run server`. Configurar GEMINI_API_KEY únicamente en el entorno del servidor o .env.local de la raíz. Ver [configuración del chat](docs/chat-gemini.md). Las pruebas del chat no llaman a Google ni necesitan una clave.

## Funcionalidades y permisos

- Catálogo, búsqueda, categorías, ofertas y detalle de productos.
- Carrito persistente en el navegador y checkout con retiro o despacho; pago simulado sin cobros.
- Registro, login, renovación y cierre de sesión JWT; usuarios, sesiones y pedidos persistidos en MySQL.
- Administración de productos y usuarios; consulta de pedidos y detalles según el rol.
- Noticias, equipo, contacto y chat; el formulario de contacto no envía correos reales.

| Acción | Visitante | Cliente | Vendedor | Administrador |
|---|---|---|---|---|
| Consultar catálogo/ofertas y preparar carrito | Sí | Sí | Sí | Sí |
| Registro público | Solo crea cliente | Solo crea cliente | Solo crea cliente | Solo crea cliente |
| Crear y consultar pedidos propios | No | Sí | Sí | Sí |
| Consultar todos los pedidos y detalles | No | No | Sí | Sí |
| Crear/editar/eliminar productos | No | No | No | Sí |
| CRUD de usuarios y asignación de roles | No | No | No | Sí |
| Importación de datos locales antiguos | No | No | No | Sí |

La API aplica las restricciones independientemente del navegador. Las contraseñas se guardan con BCrypt y nunca aparecen en respuestas. El registro público rechaza roles privilegiados.

### Sesión

React persiste token, vencimiento y perfil en `sesionBikers`; no guarda contraseñas. La sesión sobrevive a recargas y cierres del navegador hasta expirar. El servidor verifica firma, emisor, expiración, sesión vigente y usuario actual. Logout revoca la sesión en MySQL; editar una cuenta invalida sus sesiones. Un 401 limpia la sesión de React. El administrador no puede eliminarse ni cambiar su propio rol.

La renovación usa `POST /api/auth/refresh` con el JWT vigente. Entrega un JWT nuevo y revoca el anterior dentro de una transacción. React la solicita antes de una operación privada cuando quedan menos de cinco minutos y coordina solicitudes simultáneas. Una sesión inactiva vence; un token vencido, revocado o alterado no permite renovar y requiere iniciar sesión otra vez. Este mecanismo no usa un refresh token separado ni almacena la contraseña.

## Modelo de datos: cinco tablas

| Tabla | Contenido y relaciones |
|---|---|
| `usuarios` | Perfil, correo único, rol, hash BCrypt y versión de sesión. Un usuario puede tener muchas sesiones y muchos pedidos. |
| `sesiones` | Identificador JWT, vencimiento y versión del usuario; relación lógica con `usuarios` mediante `usuarioId`. |
| `productos` | Código único, categoría, descripción, precios, stock e imagen; fuente del catálogo y de los datos al comprar. |
| `pedidos` | Propietario (`usuarioId`), entrega, fecha, estado y totales. Relación lógica con `usuarios`; combinación usuario/clave única para evitar duplicados por reintento. |
| `pedido_items` | Líneas de cada pedido: identificador de producto, nombre, precio histórico y cantidad. Relación uno a muchos desde `pedidos`, persistida como colección JPA con clave foránea al pedido. |

Las referencias `usuarioId` se modelan como identificadores escalares, no como asociaciones JPA con clave foránea declarada. El identificador del producto en `pedido_items` es una referencia histórica sin clave foránea al catálogo: las líneas conservan nombre y precio aunque se edite o elimine el producto. Los datos del comprador están embebidos en `pedidos`; no constituyen una sexta tabla.

## Migración y compra

Para desplegar los ajustes de productos y conservar datos existentes, consultar [migración de columnas y límites técnicos](docs/ajustes-productos.md). La migración está documentada y no se ejecuta automáticamente.

El catálogo inicial se copia desde `Backend/src/main/resources/catalogo-inicial.json`. Los JSON de noticias/equipo siguen siendo recursos estáticos.

Los datos antiguos de localStorage **no autorizan acceso ni se usan como catálogo activo**. En el mismo navegador que contiene `productosBikers` o `usuariosBikers`, iniciar sesión como administrador y abrir el panel. La sección de importación:

- Importa nuevos códigos y correos usando la API protegida.
- No sobrescribe registros existentes; muestra los conflictos para resolverlos desde los formularios.
- Solicita una contraseña nueva para las cuentas importadas y no envía las antiguas.
- Retira de las listas antiguas únicamente los registros importados con éxito; conserva fallos para reintentar.

El carrito continúa en localStorage para poder prepararlo sin sesión. Al confirmar se exige login y se vuelve al checkout. El navegador envía IDs y cantidades, nunca precios como autoridad. El servidor valida datos, entrega, región/comuna, stock y cantidades; aplica la oferta vigente y calcula despacho ($3.990) o retiro ($0).

Una compra simulada aprobada guarda pedido y líneas históricas y descuenta stock en una transacción. Una rechazada guarda el resultado sin descontar ni vaciar el carrito. Los bloqueos impiden sobreventa concurrente; la clave de intento evita duplicados al reintentar una solicitud desde el checkout. Administrador y vendedor consultan todos los pedidos y detalles desde «Pedidos» en el menú administrativo. Cliente consulta únicamente los propios desde «Mis pedidos». Sin sesión no hay acceso.

Se reutilizan GET `/api/pedidos` (resúmenes) y GET `/api/pedidos/{id}` (detalle histórico). La API obtiene identidad y rol de la sesión validada; ignora parámetros de propietario/rol enviados por el navegador. Un pedido ajeno al cliente responde 404 igual que uno inexistente; sin sesión responde 401. Los DTO omiten usuarioId, clave de reintento, contraseñas y datos de sesión. Las rutas `/admin-pedidos` y `/admin-pedidos/:id` requieren administrador o vendedor; `/pedidos` y `/pedidos/:id` requieren sesión. Checkout y resultado de compra conservan su flujo.

El resumen previo del carrito es orientativo: el total definitivo usa los precios vigentes del servidor. No se integró pasarela de pago, despacho real ni envío de correos. Los pedidos antiguos del navegador no se importan como ventas.

El video de defensa **ya está grabado y se incluirá en la diapositiva 8** de la presentación.

## Swagger y pruebas manuales

Para la entrega, abrir [Swagger UI en AWS](https://3-89-129-226.sslip.io/swagger-ui/index.html). En la alternativa local, abrir [Swagger UI local](http://localhost:8080/swagger-ui/index.html). OpenAPI JSON: `/v3/api-docs` en el servidor correspondiente. Los pasos siguientes son un guion para reproducir pruebas, no un registro de nuevas verificaciones en AWS; las operaciones de escritura modifican datos del entorno elegido.

1. Consultar GET /api/prueba y GET /api/productos sin token.
2. Registrar un cliente en POST /api/auth/registro.
3. Hacer login en POST /api/auth/login y copiar solo el campo token.
4. En **Authorize**, pegar el JWT (sin escribir Bearer) y probar GET /api/auth/me.
5. Con cliente, POST /api/productos y GET /api/usuarios deben devolver 403.
6. Con vendedor, consultar productos; POST, PUT y DELETE de productos y acceso a usuarios deben devolver 403.
7. Con administrador, probar CRUD de usuarios y productos. No se devuelven hashes.
8. Crear un pedido, consultar su ID y comprobar stock; probar cantidades inválidas, falta de stock y otro propietario.
9. Cerrar sesión con POST /api/auth/logout; reutilizar ese token debe devolver 401.
10. Con una sesión nueva, ejecutar POST /api/auth/refresh. Debe devolver 200 con un token diferente y vencimiento nuevo. El anterior debe devolver 401 en /api/auth/me; el nuevo debe devolver 200 y conservar los permisos. Cerrar la sesión nueva y comprobar que tampoco permite renovar.

Ver [guion completo, cuerpos de ejemplo y evidencias](docs/EVALUACION_3.md).

## Verificación automatizada

### Evidencias existentes

- [Resultados de Vitest](docs/RESULTADOS.md): ejecución registrada el 11 de diciembre de 2026, con 181/181 casos frontend y 6/6 del chat Node aprobados.
- [Salida JSON frontend](docs/resultados-vitest-chromium.json), [salida JSON del chat](docs/resultados-vitest-servidor.json) y [metadatos](docs/resultados-migracion.json).
- [Cobertura y alcance](docs/COBERTURA.md).
- [Integración con MySQL y Chromium](docs/evaluacion3-integracion.json).
- [Validación de productos en MySQL](docs/validacion-mysql-productos.json) y [detalle de ajustes](docs/ajustes-productos.md).

Estas evidencias corresponden a las ejecuciones registradas en sus archivos; no acreditan una nueva ejecución ni una validación del despliegue AWS. Los informes JUnit se generan en `Backend/target/surefire-reports/` y no se presentan como evidencia versionada. La cobertura del chat Node no es cobertura de Spring Boot.

### Cómo reproducir las pruebas localmente

```powershell
npm run test:browser:install
npm test
npm run lint
npm run build
Backend/mvnw.cmd -f Backend/pom.xml test
Backend/mvnw.cmd -f Backend/pom.xml package
```

- Vitest: casos frontend en Chromium y del chat en Node, incluidos renovación concurrente y respuestas tardías después de cerrar sesión. Los dobles HTTP prueban la UI; no se presentan como prueba del servidor. Ver conteos de la última ejecución en docs/RESULTADOS.md.
- JUnit: servidor HTTP real y H2 aislada, incluyendo CRUD, BCrypt, JWT, renovación y revocación, roles, CORS, Swagger, stock y concurrencia. Nunca borran zona_bikers.
- Se mantienen umbrales de cobertura frontend: 90% sentencias/funciones/líneas y 85% ramas.
- `npm test` actualiza resultados y cobertura en docs. [Resultados Vitest](docs/RESULTADOS.md).
- JUnit genera `Backend/target/surefire-reports/`.

Prueba integral opcional (requiere JAR generado, MySQL local y Chromium):

```powershell
node scripts/verificar-integracion.mjs
```

Usa JAVA_HOME, DB_USERNAME y DB_PASSWORD del entorno. MYSQL_BIN permite indicar otra ruta del cliente mysql.exe. Crea una base aleatoria `zona_bikers_test_*` y la elimina al terminar; requiere permisos para crear bases. Inicia servicios en 18080 y 15173, los cierra al finalizar y no modifica zona_bikers. La evidencia se guarda en `docs/evaluacion3-integracion.json`, sin secretos. Captura local: `test-results/checkout-mysql.png`.

## Estructura y referencias

```text
Backend/src/main/java/cl/duoc/zonabikers/
  api/          controladores, DTO y errores
  model/        entidades persistentes
  repository/   Spring Data JPA
  service/      reglas y transacciones
  security/     JWT, sesiones y permisos
  config/       Swagger y datos iniciales
src/pages/      pantallas React existentes
src/utils/      cliente HTTP, sesión, catálogo, cuentas, pedidos
server/         chat Node existente
docs/           evidencias y guiones
```

Referencias revisadas: [BackEnd-productos del profesor](https://github.com/marihuertas-ui/CarritoCompra-react/tree/main/BackEnd-productos/productos), [carrito-JWT](https://github.com/marihuertas-ui/CarritoCompra-react/tree/main/carrito-JWT/carrito-JWT) y [compatibilidad springdoc](https://springdoc.org/#what-is-the-compatibility-matrix-of-springdoc-openapi-with-spring-boot).

La rama de entrega final es **`ajustes-examen`**. El frontend se ejecuta localmente y el backend/MySQL en AWS EC2; la instalación completamente local queda como alternativa. El workflow de GitHub Pages no despliega Spring Boot ni MySQL.

Los documentos de Evaluación 2 se conservan como antecedentes. La [guía de Evaluación 3](docs/EVALUACION_3.md) conserva contratos y guiones útiles, pero sus menciones a ejecución exclusivamente local, exclusión de EC2 y grabación pendiente son históricas: para arquitectura, rama de entrega y estado del video prevalece este README.
