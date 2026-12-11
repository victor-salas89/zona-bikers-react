import { beforeEach, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminNuevoUsuario from './AdminNuevoUsuario';
import { simularApi, sesionPrueba } from '../test/apiSimulada';
import { validarRegistro } from '../utils/validaciones';

const valido = { run: '123456785', nombre: 'Ana', apellidos: 'Soto', correo: 'ana@gmail.com', direccion: 'Calle 1', contrasena: 'Prueba123', rol: 'cliente' };
let api;
beforeEach(() => { api = simularApi(); sesionPrueba(); });
async function abrir(edicion) {
  api.estado.usuarios[2] = { ...valido, id: 3 };
  render(<MemoryRouter initialEntries={[edicion ? '/?id=3' : '/']}><AdminNuevoUsuario /></MemoryRouter>);
  await screen.findByLabelText('Nombre');
}
function llenar(datos) {
  for (const [campo, valor] of Object.entries(datos)) {
    fireEvent.change(document.getElementById(campo), { target: { value: valor } });
  }
}
function enviar() { fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' })); }
function escrituras() { return api.fetch.mock.calls.filter(([, o]) => ['POST', 'PUT'].includes(o?.method)); }

for (const edicion of [false, true]) {
  it(`exige los cinco campos al ${edicion ? 'editar' : 'crear'}`, async () => {
    await abrir(edicion);
    llenar({ ...valido, run: ' ', nombre: ' ', apellidos: ' ', correo: ' ', direccion: ' ' });
    enviar();
    for (const campo of ['run', 'nombre', 'apellidos', 'correo', 'direccion']) {
      expect(document.getElementById(campo).getAttribute('aria-invalid')).toBe('true');
      expect(document.getElementById(`${campo}-error`).textContent).toMatch(/requerid/);
    }
    expect(escrituras()).toHaveLength(0);
  });
  it(`rechaza límites y RUN inválido al ${edicion ? 'editar' : 'crear'}`, async () => {
    await abrir(edicion);
    llenar({ ...valido, run: '123456784', nombre: 'n'.repeat(51), apellidos: 'a'.repeat(101), correo: 'a'.repeat(91) + '@gmail.com', direccion: 'd'.repeat(301) });
    enviar();
    for (const campo of ['run', 'nombre', 'apellidos', 'correo', 'direccion']) expect(document.getElementById(campo).getAttribute('aria-invalid')).toBe('true');
    expect(escrituras()).toHaveLength(0);
  });
  it(`guarda límites exactos y contraseña ${edicion ? 'vacía' : 'válida'}`, async () => {
    await abrir(edicion);
    llenar({ ...valido, nombre: 'n'.repeat(50), apellidos: 'a'.repeat(100), correo: 'a'.repeat(90) + '@gmail.com', direccion: 'd'.repeat(300), contrasena: edicion ? '' : valido.contrasena });
    enviar();
    await waitFor(() => expect(escrituras()).toHaveLength(1));
    expect(escrituras()[0][1].method).toBe(edicion ? 'PUT' : 'POST');
    expect(JSON.parse(escrituras()[0][1].body).contrasena).toBe(edicion ? '' : valido.contrasena);
  });
}
it('muestra errores devueltos por la API junto a su campo', async () => {
  await abrir(false);
  llenar(valido);
  api.fetch.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ message: 'Revisa los datos enviados.', errores: { run: 'RUN rechazado por el servidor.' } }) });
  enviar();
  await screen.findByText('RUN rechazado por el servidor.');
  expect(document.getElementById('run').getAttribute('aria-describedby')).toBe('run-error');
});
it('acepta campos ausentes sin lanzar excepciones y valida formato y dominio', () => {
  expect(Object.keys(validarRegistro({}))).toHaveLength(5);
  for (const run of ['12345K', '1234567890', '12.345.678-5', '12345678-5', '123456784']) expect(validarRegistro({ ...valido, run }).run).toBeTruthy();
  for (const correo of ['a@duoc.cl', 'a@profesor.duoc.cl', 'A@GMAIL.COM']) expect(validarRegistro({ ...valido, correo })).toEqual({});
  expect(validarRegistro({ ...valido, correo: 'a@example.com' }).correo).toBeTruthy();
});
