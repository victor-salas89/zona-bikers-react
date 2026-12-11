import { beforeEach, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminNuevoProducto from './AdminNuevoProducto';
import { simularApi, sesionPrueba } from '../test/apiSimulada';
import { CarritoProvider, useCarrito } from '../context/CarritoContext';
import { resumenCompra } from '../utils/pedidos';
import ResumenPedido from '../components/ResumenPedido';

const producto = { id: 1, codigo: 'ABC', nombre: 'Casco', precio: 10, stock: 4, categoria: 'cascos' };
let api;
beforeEach(() => { api = simularApi([producto]); sesionPrueba(); });
const cambiar = (id, value) => fireEvent.change(document.getElementById(id), { target: { value } });
const enviar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
const escrituras = () => api.fetch.mock.calls.filter(([, o]) => ['POST', 'PUT'].includes(o?.method));
for (const edicion of [false, true]) {
  for (const descripcion of [undefined, null, '']) {
    it(`guarda descripción ${descripcion} y decimales al ${edicion ? 'editar' : 'crear'}`, async () => {
      api.estado.productos[0].descripcion = descripcion;
      render(<MemoryRouter initialEntries={[edicion ? '/?id=1' : '/']}><AdminNuevoProducto /></MemoryRouter>);
      await screen.findByLabelText('Nombre');
      cambiar('codigo', 'C'.repeat(100)); cambiar('nombre', 'Casco'); cambiar('precio', '12.35'); cambiar('stock', '4');
      cambiar('precioOferta', '10.15');
      expect(document.getElementById('precio').step).toBe('0.01');
      enviar();
      await waitFor(() => expect(escrituras()).toHaveLength(1));
      expect(escrituras()[0][1].method).toBe(edicion ? 'PUT' : 'POST');
      expect(JSON.parse(escrituras()[0][1].body)).toMatchObject({ codigo: 'C'.repeat(100), descripcion: '', precio: 12.35, precioOferta: 10.15 });
    });
  }
  it(`valida campos al ${edicion ? 'editar' : 'crear'}`, async () => {
    render(<MemoryRouter initialEntries={[edicion ? '/?id=1' : '/']}><AdminNuevoProducto /></MemoryRouter>);
    await screen.findByLabelText('Nombre');
    cambiar('nombre', 'Casco'); cambiar('stock', '4');
    for (const precio of ['', '-1', '1.234']) {
      cambiar('precio', precio); cambiar('codigo', ' A '); cambiar('descripcion', 'd'.repeat(501)); enviar();
      for (const id of ['precio', 'codigo', 'descripcion']) expect(document.getElementById(id).getAttribute('aria-invalid')).toBe('true');
      expect(escrituras()).toHaveLength(0);
    }
    cambiar('precio', '0'); cambiar('codigo', 'ABC'); cambiar('descripcion', 'd'.repeat(500)); enviar();
    await waitFor(() => expect(escrituras()).toHaveLength(1));
  });
}
it('conserva centavos al guardar y restaurar carrito y mostrar el resumen', () => {
  const { result, unmount } = renderHook(() => useCarrito(), { wrapper: CarritoProvider });
  act(() => result.current.agregar({ ...producto, precio: 0.1 }, 3));
  expect(result.current.total).toBe(0.3);
  unmount();
  const restaurado = renderHook(() => useCarrito(), { wrapper: CarritoProvider });
  expect(restaurado.result.current.total).toBe(0.3);
  expect(resumenCompra(restaurado.result.current.carrito, 'retiro').subtotal).toBe(0.3);
  render(<ResumenPedido productos={restaurado.result.current.carrito} {...resumenCompra(restaurado.result.current.carrito, 'retiro')} entrega="retiro" />);
  expect(screen.getByText('Subtotal: $0,3')).toBeTruthy();
});
