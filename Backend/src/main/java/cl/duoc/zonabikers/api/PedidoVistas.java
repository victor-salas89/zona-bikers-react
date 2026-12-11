package cl.duoc.zonabikers.api;

import cl.duoc.zonabikers.model.Pedido;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Contrato explícito: nunca serializa usuarios, sesiones ni claves de reintento. */
public final class PedidoVistas {
 private PedidoVistas() {}
 public record Resumen(String id, Instant fecha, String comprador, String estado, BigDecimal total) {
  public static Resumen de(Pedido p) { return new Resumen(p.id,p.fecha,p.comprador.nombre,p.estado,p.total); }
 }
 public record Comprador(String nombre,String correo,String direccion,String region,String comuna,String entrega) {}
 public record Linea(Long id,String nombre,BigDecimal precio,int cantidad) {}
 public record Detalle(String id,Instant fecha,String estado,Comprador comprador,List<Linea> productos,
                       BigDecimal subtotal,BigDecimal costoEntrega,BigDecimal total) {
  public static Detalle de(Pedido p) {
   var c=p.comprador;
   return new Detalle(p.id,p.fecha,p.estado,new Comprador(c.nombre,c.correo,c.direccion,c.region,c.comuna,c.entrega),
    p.productos.stream().map(i->new Linea(i.id,i.nombre,i.precio,i.cantidad)).toList(),p.subtotal,p.costoEntrega,p.total);
  }
 }
}
