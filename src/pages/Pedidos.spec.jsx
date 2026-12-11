import { beforeEach, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { CarritoProvider } from '../context/CarritoContext';
import { simularApi, sesionPrueba } from '../test/apiSimulada';

const pedido = { id: 'pedido-1', fecha: '2026-12-11T15:00:00Z', estado: 'aprobada',
  comprador: { nombre: 'Ana', correo: 'ana@example.com', direccion: 'Calle 123', comuna: 'Santiago', region: 'Metropolitana', entrega: 'domicilio' },
  productos: [{ id: 1, nombre: 'Casco histórico', precio: 12.35, cantidad: 2 }], subtotal: 24.7, costoEntrega: 3990, total: 4014.7 };
let api;
beforeEach(() => { api = simularApi(); api.estado.pedidos = [pedido]; });
const abrir = ruta => render(<MemoryRouter initialEntries={[ruta]}><CarritoProvider><App /></CarritoProvider></MemoryRouter>);
for (const rol of ['administrador', 'vendedor', 'cliente']) {
  it(`lista y abre precios históricos como ${rol}`, async () => {
    sesionPrueba(rol);
    const ruta = rol === 'cliente' ? '/pedidos' : '/admin-pedidos';
    abrir(ruta);
    expect(screen.getByRole('status').textContent).toContain('Cargando pedidos');
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.getByText('$4.014,7')).toBeTruthy();
    expect(screen.getByRole('link', { name: rol === 'cliente' ? 'Mis pedidos' : 'Pedidos' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Ver pedido pedido-1' }));
    expect(await screen.findByText(/Casco histórico — Cantidad: 2 — \$12,35 c\/u — \$24,7/)).toBeTruthy();
    expect(screen.getByText('Subtotal: $24,7')).toBeTruthy();
    expect(screen.getByText(/Despacho a domicilio — \$3.990/)).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Volver a pedidos' }));
    expect(await screen.findByText('Ana')).toBeTruthy();
    if (rol === 'vendedor') expect(screen.queryByRole('link', { name: 'Usuarios' })).toBeNull();
  });
}
it('muestra lista vacía', async () => {
  sesionPrueba(); api.estado.pedidos = []; abrir('/admin-pedidos');
  expect(await screen.findByText('No hay pedidos disponibles.')).toBeTruthy();
});
for (const ruta of ['/admin-pedidos', '/admin-pedidos/pedido-1']) {
  it(`muestra error de red en ${ruta}`, async () => {
    sesionPrueba(); const original = api.handler;
    api.fetch.mockImplementation((url, options) => String(url).includes('/api/pedidos') ? Promise.reject(Error('sin red')) : original(url, options));
    abrir(ruta);
    expect((await screen.findByRole('alert')).textContent).toMatch(/No se pud/);
    expect(screen.queryByText(/Casco histórico/)).toBeNull();
  });
}
it('muestra pedido no disponible al alterar la URL del cliente', async () => {
  sesionPrueba('cliente'); abrir('/pedidos/ajeno');
  expect(await screen.findByText('Pedido no disponible.')).toBeTruthy();
  expect(screen.queryByText(/Casco histórico/)).toBeNull();
});
for (const ruta of ['/pedidos', '/pedidos/pedido-1', '/admin-pedidos', '/admin-pedidos/pedido-1']) {
  it(`exige sesión en ${ruta}`, async () => {
    abrir(ruta);
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeTruthy();
    expect(api.fetch.mock.calls.some(([url]) => String(url).includes('/api/pedidos'))).toBe(false);
  });
}
it('bloquea rutas administrativas al cliente', async () => {
  sesionPrueba('cliente'); abrir('/admin-pedidos/pedido-1');
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Detalle del pedido' })).toBeNull());
  expect(api.fetch.mock.calls.some(([url]) => String(url).includes('/api/pedidos'))).toBe(false);
});
it('ignora respuestas tardías después de cambiar de detalle', async () => {
  sesionPrueba(); let resolver;
  const original = api.handler;
  api.fetch.mockImplementation((url, options) => String(url).endsWith('/pedidos/pedido-1')
    ? new Promise(resolve => { resolver = resolve; }) : original(url, options));
  abrir('/admin-pedidos/pedido-1');
  expect(screen.getByRole('status').textContent).toContain('Cargando pedido');
  fireEvent.click(screen.getByRole('link', { name: 'Volver a pedidos' }));
  await screen.findByText('Ana');
  resolver({ ok: true, status: 200, json: async () => pedido });
  await waitFor(() => expect(screen.queryByText(/Casco histórico/)).toBeNull());
});
