import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AdminMenu from '../components/AdminMenu';
import ResumenPedido from '../components/ResumenPedido';
import { leerPedido } from '../utils/pedidos';

export default function DetallePedido({ administrativo = false }) {
  const { id } = useParams();
  // Remontar al cambiar la URL impide mostrar el pedido anterior mientras carga otro.
  return <ConsultaPedido key={id} id={id} administrativo={administrativo} />;
}
function ConsultaPedido({ id, administrativo }) {
  const [resultado, setResultado] = useState({ cargando: true });
  useEffect(() => {
    let vigente = true;
    leerPedido(id).then(pedido => { if (vigente) setResultado({ pedido }); })
      .catch(error => { if (vigente) setResultado({ error: error.status === 404 ? 'noDisponible' : 'error' }); });
    return () => { vigente = false; };
  }, [id]);
  const p = resultado.pedido;
  return <>
    {administrativo && <AdminMenu />}
    <section><h1>Detalle del pedido</h1>
      {resultado.cargando && <p role="status">Cargando pedido…</p>}
      {resultado.error === 'noDisponible' && <p role="alert">Pedido no disponible.</p>}
      {resultado.error === 'error' && <p role="alert">No se pudo cargar el pedido. Intenta nuevamente más tarde.</p>}
      {p && <>
        <p>Pedido: {p.id}</p><p>Fecha: {new Date(p.fecha).toLocaleString('es-CL')}</p><p>Estado: {p.estado}</p>
        <p>{p.comprador.nombre} — {p.comprador.correo}</p>
        <p>{p.comprador.direccion}, {p.comprador.comuna}, {p.comprador.region}</p>
        <ResumenPedido {...p} entrega={p.comprador.entrega} />
      </>}
      <Link to={administrativo ? '/admin-pedidos' : '/pedidos'}>Volver a pedidos</Link>
    </section>
  </>;
}
