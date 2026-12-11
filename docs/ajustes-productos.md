# Productos: despliegue del esquema

Estado de validación: migración comprobada en MySQL **8.4.13 local y aislado**, el 11 de diciembre de 2026. **No se ha ejecutado sobre la base remota ni se ha validado contra sus datos o configuración.** Evidencia: [reporte de la ejecución](validacion-mysql-productos.json). Script utilizado: [validar-migracion-mysql.mjs](../scripts/validar-migracion-mysql.mjs).

Se confirmó Docker Engine Linux 29.4.3. La ejecución exitosa comenzó a las 15:37:58 de America/Santiago (18:37:58 UTC); el campo `date` del reporte registra el inicio, no el final. Se reconstruyó el backend de `4a5e62f` (anterior a `8170a26`) para generar el esquema real con Hibernate. Se compiló también el backend actual de `aa644f0`, usando Java 21 y Maven instalado. La compilación usa `-DskipTests`: los resultados de este reporte son las comprobaciones SQL y HTTP del script, no una nueva ejecución de JUnit.

Comprobaciones realizadas:

- Comparación antes/después de los registros y campos seleccionados por `snapshot()` en productos, pedidos y líneas: valores conservados, incluidos precio anterior `999999999999`, importes históricos con centavos y el máximo de `DECIMAL(38,2)`. No es una comparación de todos los campos de todas las tablas.
- Productos pasaron de `DECIMAL(12,0)` a `DECIMAL(14,2)` y código de `VARCHAR(40)` a `VARCHAR(768)`. Se mantuvo el índice único completo, sin prefijo (`sub_part = NULL`).
- Backend actual arrancó sobre el esquema migrado con `ddl-auto=validate`. No se modificaron las validaciones del proyecto.
- API local: creación con precio `12.35`, oferta `10.15`, descripción vacía y código ASCII de 768 caracteres; lectura y consulta SQL comprobaron los valores. Código duplicado: HTTP 409; longitud 769: HTTP 400.
- Ediciones con descripción null, ausente y vacía aceptadas y leídas como texto vacío. Precio con tres decimales (`12.351`): HTTP 400.
- Pedido nuevo de dos unidades: precio histórico `10.15`, subtotal `20.30`, despacho `3990.00` y total `4010.30`, comprobados por API y SQL.

Entorno de MySQL comprobado: `utf8mb4`, collation `utf8mb4_0900_ai_ci`, páginas InnoDB de 16384 bytes y modo `STRICT_TRANS_TABLES`. El reporte incluye el digest exacto de la imagen. No se probaron otras collations, tamaños de página ni el límite con caracteres multibyte.

El contenedor y volumen tenían nombres aleatorios exclusivos y etiqueta `zonabikers.validation`; el puerto se publicó únicamente en `127.0.0.1`. Las credenciales se generaron en memoria. Al terminar se detuvo el proceso Java y se eliminaron el contenedor, volumen, copia temporal del backend e imagen descargada por esta prueba. No se usaron ni modificaron `socialcloud10`, Laragon, AWS o `.env.local`.

El intento inicial sin motor Docker no ejecutó SQL. Un ensayo posterior quedó incompleto por datos de registro de prueba sin región/comuna; se completaron esos datos para la ejecución exitosa, sin rebajar las validaciones. El reporte enlazado corresponde a esta última ejecución, no a los intentos incompletos.

Descripción opcional: ausencia y null se normalizan a texto vacío, máximo 500 caracteres. Precios y ofertas admiten 12 enteros y 2 decimales; la API rechaza precisión adicional antes de persistir. El modelo actual declara DECIMAL(21,2) para pedidos nuevos, pero el esquema anterior generado por Hibernate en MySQL usa DECIMAL(38,2). La migración conserva DECIMAL(38,2) en pedidos y sus líneas: reducir a 21 podría rechazar valores históricos grandes y no es necesario para conservar dos decimales. No usar ddl-auto=update en el despliegue sobre este esquema preservado.

Código obligatorio, mínimo 3 caracteres después de trim. El máximo técnico es 768 caracteres: índice UNIQUE completo de 3072 bytes en MySQL InnoDB con utf8mb4, páginas de 16 KiB y formato DYNAMIC. No se usa índice por prefijo ni hash que altere la unicidad. Verificar estas condiciones y la collation existente antes del despliegue; servidores con límites de índice menores requieren adaptación previa. Se conserva la comparación de unicidad de la collation existente.

SQL ejecutado y comprobado únicamente en el entorno aislado. Antes de aplicarlo en otro entorno: hacer respaldo verificado y probar su restauración, detener escrituras y revisar SHOW CREATE TABLE e índices. Mantener el índice único existente de codigo. Estos cambios conservan los valores del esquema anterior reproducido; no recuperan decimales que ya se hubieran perdido por redondeo. Se corrigió el borrador que reducía las columnas monetarias de pedidos a `DECIMAL(21,2)`; el SQL siguiente conserva su capacidad anterior de `DECIMAL(38,2)`.

```sql
ALTER TABLE productos
  MODIFY codigo VARCHAR(768) NOT NULL,
  MODIFY precio DECIMAL(14,2) NOT NULL,
  MODIFY precio_oferta DECIMAL(14,2) NULL;
ALTER TABLE pedido_items MODIFY precio DECIMAL(38,2);
ALTER TABLE pedidos
  MODIFY subtotal DECIMAL(38,2),
  MODIFY costo_entrega DECIMAL(38,2),
  MODIFY total DECIMAL(38,2);
```

Confirmar los nombres y atributos reales de las columnas; conservar charset/collation explícitos si difieren del valor predeterminado de la tabla. Descripción sigue NOT NULL porque el servicio normaliza null a vacío. Ejecutar la migración antes de desplegar y usar ddl-auto=validate en producción, sin depender de update. ALTER TABLE puede reconstruir tablas y bloquear escrituras: planificar ventana según volumen. Verificar lectura de productos/pedidos históricos, creación y edición decimal y rechazo de códigos duplicados después del despliegue. No reducir las columnas para revertir sin comprobar antes los datos nuevos.
