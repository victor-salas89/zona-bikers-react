import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import Form from 'react-bootstrap/Form';
import Button from 'react-bootstrap/Button';
import AdminMenu from '../components/AdminMenu';
import CampoFormulario from '../components/CampoFormulario';
import { obtenerUsuario, guardarUsuario } from '../utils/cuentas';
import { validarLogin, validarRegistro } from '../utils/validaciones';
import { regionesYComunas } from '../data/usuarios';
/** Crea o edita cuentas persistentes mediante la API de administrador. */
export default function AdminNuevoUsuario() {
  const [params] = useSearchParams();
  const anterior = params.get('id');
  const navigate = useNavigate();
  const [listo, setListo] = useState(!anterior);
  const [datos, setDatos] = useState(() => ({
    nombre: '',
    correo: '',
    contrasena: '',
    rol: 'cliente'
  }));
  const [errores, setErrores] = useState({});
  useEffect(() => {
    if (anterior) obtenerUsuario(anterior).then(u => { setDatos({ ...u, contrasena: '' }); setListo(true); }).catch(e => setErrores({ general: e.message }));
  }, [anterior]);
  const cambiar = e => setDatos({
    ...datos,
    [e.target.name]: e.target.value,
    ...(e.target.name === 'region' ? { comuna: '' } : {})
  });
  const enviar = async e => {
    e.preventDefault();
    const errores = { ...validarLogin(datos.correo, datos.contrasena), ...validarRegistro(datos) };
    if (anterior && !datos.contrasena) delete errores.contrasena;
    setErrores(errores);
    if (Object.keys(errores).length) return;
    try {
      await guardarUsuario(datos, anterior);
      navigate('/admin-usuarios');
    } catch (error) {
      setErrores({
        ...(error.errores || { general: error.message })
      });
    }
  };
  return <><AdminMenu /><section className="mx-auto" style={{
      maxWidth: 720
    }}><h1>{anterior ? 'Editar usuario' : 'Nuevo usuario'}</h1>
 {errores.general && <p role="alert">{errores.general}</p>}
 {anterior && <p>Deja la contraseña vacía para conservarla. Al guardar se cerrarán las sesiones de esta cuenta.</p>}
 {listo && <Form noValidate onSubmit={enviar}>
  {[['nombre', 'Nombre'], ['apellidos', 'Apellidos'], ['run', 'RUN'], ['correo', 'Correo', 'email'], ['contrasena', 'Contraseña', 'password'], ['fechaNacimiento', 'Fecha de nacimiento', 'date'], ['direccion', 'Dirección']].map(([id, etiqueta, tipo]) => <CampoFormulario key={id} id={id} etiqueta={etiqueta} tipo={tipo} valor={datos[id] || ''} onChange={cambiar} error={errores[id]} required={['nombre', 'apellidos', 'run', 'correo', 'direccion'].includes(id)} placeholder={id === 'run' ? 'Sin puntos ni guion, entre 7 y 9 caracteres' : undefined} />)}
  <Form.Group controlId="region" className="mb-3"><Form.Label>Región</Form.Label><Form.Select name="region" value={datos.region || ''} onChange={cambiar}><option value="">Seleccione una región</option>{Object.keys(regionesYComunas).map(r => <option key={r}>{r}</option>)}</Form.Select></Form.Group>
  <Form.Group controlId="comuna" className="mb-3"><Form.Label>Comuna</Form.Label><Form.Select name="comuna" value={datos.comuna || ''} onChange={cambiar} disabled={!datos.region}><option value="">Seleccione una comuna</option>{(regionesYComunas[datos.region] || []).map(c => <option key={c}>{c}</option>)}</Form.Select></Form.Group>
  <Form.Group controlId="rol" className="mb-3"><Form.Label>Rol</Form.Label><Form.Select name="rol" value={datos.rol} onChange={cambiar}>{['cliente', 'vendedor', 'administrador'].map(r => <option key={r}>{r}</option>)}</Form.Select></Form.Group>
  <Button type="submit">Guardar usuario</Button> <Button as={Link} to="/admin-usuarios" variant="outline-secondary">Cancelar</Button>
 </Form>}</section></>;
}
