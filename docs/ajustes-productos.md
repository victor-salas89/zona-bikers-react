# Productos: despliegue del esquema

Estado de validación: la migración todavía NO se ha validado en MySQL ni se ha ejecutado sobre la base remota. Las pruebas automatizadas del backend se ejecutaron con H2 aislada; no sustituyen la validación del ALTER TABLE y del índice único en MySQL.

Descripción opcional: ausencia y null se normalizan a texto vacío, máximo 500 caracteres. Precios y ofertas admiten 12 enteros y 2 decimales; la API rechaza precisión adicional antes de persistir. Los pedidos usan DECIMAL(21,2) para admitir la suma de líneas y cantidades.

Código obligatorio, mínimo 3 caracteres después de trim. El máximo técnico es 768 caracteres: índice UNIQUE completo de 3072 bytes en MySQL InnoDB con utf8mb4, páginas de 16 KiB y formato DYNAMIC. No se usa índice por prefijo ni hash que altere la unicidad. Verificar estas condiciones y la collation existente antes del despliegue; servidores con límites de índice menores requieren adaptación previa. Se conserva la comparación de unicidad de la collation existente.

Migración propuesta, NO ejecutada. Hacer respaldo verificado y probar su restauración, detener escrituras y revisar SHOW CREATE TABLE e índices antes de aplicar. Mantener el índice único existente de codigo. Estas ampliaciones conservan los valores existentes; no recuperan decimales que ya se hubieran perdido por redondeo.

```sql
ALTER TABLE productos
  MODIFY codigo VARCHAR(768) NOT NULL,
  MODIFY precio DECIMAL(14,2) NOT NULL,
  MODIFY precio_oferta DECIMAL(14,2) NULL;
ALTER TABLE pedido_items MODIFY precio DECIMAL(21,2);
ALTER TABLE pedidos
  MODIFY subtotal DECIMAL(21,2),
  MODIFY costo_entrega DECIMAL(21,2),
  MODIFY total DECIMAL(21,2);
```

Confirmar los nombres y atributos reales de las columnas; conservar charset/collation explícitos si difieren del valor predeterminado de la tabla. Descripción sigue NOT NULL porque el servicio normaliza null a vacío. Ejecutar la migración antes de desplegar y usar ddl-auto=validate en producción, sin depender de update. ALTER TABLE puede reconstruir tablas y bloquear escrituras: planificar ventana según volumen. Verificar lectura de productos/pedidos históricos, creación y edición decimal y rechazo de códigos duplicados después del despliegue. No reducir las columnas para revertir sin comprobar antes los datos nuevos.
