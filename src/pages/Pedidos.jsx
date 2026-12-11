import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminMenu from '../components/AdminMenu';
import { listarPedidos } from '../utils/pedidos';

export default function Pedidos({ administrativo = false }) {
  const [resultado, setResultado] = useState({ cargando: true });
  useEffect(() => {
    let vigente = true;
    listarPedidos().then(pedidos => { if (vigente) setResultado({ pedidos }); })
      .catch(() => { if (vigente) setResultado({ error: true }); });
    return () => { vigente = false; };
  }, []);
  const base = administrativo ? '/admin-pedidos' : '/pedidos';
  return <>
    {administrativo && <AdminMenu />}
    <section><h1>{administrativo ? 'Pedidos' : 'Mis pedidos'}</h1>
      {resultado.cargando && <p role="status">Cargando pedidos…</p>}
      {resultado.error && <p role="alert">No se pudieron cargar los pedidos. Intenta nuevamente más tarde.</p>}
      {resultado.pedidos?.length === 0 && <p role="status">No hay pedidos disponibles.</p>}
      {!!resultado.pedidos?.length && <div className="table-responsive"><table className="table table-striped">
        <caption>Pedidos disponibles para tu cuenta</caption>
        <thead><tr>{['Identificador', 'Fecha', 'Comprador', 'Estado', 'Total', 'Detalle'].map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
        <tbody>{resultado.pedidos.map(p => <tr key={p.id}>
          <th scope="row">{p.id}</th><td>{new Date(p.fecha).toLocaleString('es-CL')}</td>
          <td>{p.comprador}</td><td>{p.estado}</td><td>${p.total.toLocaleString('es-CL', { maximumFractionDigits: 2 })}</td>
          <td><Link to={`${base}/${encodeURIComponent(p.id)}`}>Ver pedido {p.id}</Link></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}
