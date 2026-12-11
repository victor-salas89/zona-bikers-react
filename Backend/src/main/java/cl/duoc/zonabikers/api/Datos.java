package cl.duoc.zonabikers.api;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import cl.duoc.zonabikers.model.Usuario;
public final class Datos {
 private Datos() {}
 public record Login(@NotBlank @Email @Size(max=100) String correo, @NotBlank @Size(max=72) String contrasena) {}
 public record Cuenta(
  @NotBlank(message="El correo es requerido.") @Email(message="El correo no es válido.") @Size(max=100,message="El correo no puede superar los 100 caracteres.") String correo, @Size(max=72) String contrasena,
  @NotBlank(message="El nombre es requerido.") @Size(max=50,message="El nombre no puede superar los 50 caracteres.") String nombre,
  @NotBlank(message="Los apellidos son requeridos.") @Size(max=100,message="Los apellidos no pueden superar los 100 caracteres.") String apellidos,
  @NotBlank(message="El RUN es requerido.") @Size(min=7,max=9,message="El RUN debe tener entre 7 y 9 caracteres, sin puntos ni guion.") String run,
  @Size(max=100) String region, @Size(max=100) String comuna,
  @NotBlank(message="La dirección es requerida.") @Size(max=300,message="La dirección no puede superar los 300 caracteres.") String direccion, @Size(max=10) String fechaNacimiento,
  @Pattern(regexp="cliente|vendedor|administrador") String rol) {
  public Cuenta {
   correo=limpiar(correo); nombre=limpiar(nombre); apellidos=limpiar(apellidos); run=limpiar(run); direccion=limpiar(direccion);
  }
  private static String limpiar(String valor) { return valor==null?null:valor.trim(); }
 }
 public record UsuarioVista(Long id,String correo,String rol,String nombre,String apellidos,String run,
   String region,String comuna,String direccion,String fechaNacimiento) {
  public static UsuarioVista de(Usuario u) { return new UsuarioVista(u.id,u.correo,u.rol,u.nombre,u.apellidos,u.run,u.region,u.comuna,u.direccion,u.fechaNacimiento); }
 }
 public record ProductoDatos(
  @NotBlank @Size(min=3,max=768) String codigo, @NotBlank @Size(max=100) String nombre,
  @Size(max=500) String descripcion,
  @NotNull @DecimalMin("0") @Digits(integer=12,fraction=2) BigDecimal precio,
  @DecimalMin(value="0",inclusive=false) @Digits(integer=12,fraction=2) BigDecimal precioOferta,
  @NotNull @Min(0) Integer stock, @Min(0) Integer stockCritico,
  @NotBlank @Pattern(regexp="cascos|guantes|chaquetas|protecciones|otros") String categoria,
  @Size(max=2000) @Pattern(regexp="^(https?://|\\.?/).*") String imagen, @Size(max=255) String alt) { public ProductoDatos { codigo=codigo==null?null:codigo.trim(); } }
 public record CompradorDatos(
  @NotBlank @Size(min=2,max=100) String nombre, @NotBlank @Email @Size(max=100) String correo,
  @NotBlank @Size(min=5,max=300) String direccion, @NotBlank String region, @NotBlank String comuna,
  @NotBlank @Pattern(regexp="retiro|domicilio") String entrega) {}
 public record Linea(@NotNull @Positive Long id, @Min(1) @Max(999) int cantidad) {}
 public record Compra(@NotEmpty @Size(max=100) List<@Valid Linea> productos,
  @NotNull @Valid CompradorDatos comprador, @NotBlank @Pattern(regexp="aprobada|rechazada") String estado,
  @NotBlank @Size(max=80) String clave) {}
}

