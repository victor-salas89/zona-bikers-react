// Validación destructiva SOLO dentro de un contenedor/volumen nuevos y etiquetados.
// No lee .env.local ni usa MySQL del host. Las credenciales viven en memoria.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';

const root = process.cwd();
const task = `zb-migration-${randomUUID()}`;
const work = path.join(root, 'Backend', 'target', task);
const container = task, volume = `${task}-data`;
const password = randomBytes(32).toString('hex');
const jwt = randomBytes(48).toString('hex');
const javaHome = process.env.JAVA_HOME;
const maven = process.env.MAVEN_CMD;
assert.ok(javaHome && maven, 'Definir JAVA_HOME y MAVEN_CMD explícitos.');
let createdVolume = false, createdContainer = false, pulledImage = false, child;
const evidence = { date: new Date().toISOString(), base: '4a5e62f', checks: [], cleanup: {} };
const clean = value => String(value).replaceAll(password, '[redacted]').replaceAll(jwt, '[redacted]');
function run(exe, args, options = {}) {
  const r = spawnSync(exe, args, { cwd: root, encoding: 'utf8', windowsHide: true, ...options });
  if (r.status !== 0) throw Error(clean(`${path.basename(exe)} failed (${r.status}): ${r.stderr || r.error || r.stdout}`));
  return r.stdout.trim();
}
const docker = (...args) => run('docker', args);
function sql(statement) {
  return run('docker', ['exec', '-i', '-e', 'MYSQL_PWD', container, 'mysql', '-uroot', '--batch', '--skip-column-names', 'migration_test'],
    { input: statement, env: { ...process.env, MYSQL_PWD: password } });
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function check(name) { evidence.checks.push(name); console.log(`PASS: ${name}`); }
async function port() {
  const s = net.createServer(); await new Promise(resolve => s.listen(0, '127.0.0.1', resolve));
  const p = s.address().port; await new Promise(resolve => s.close(resolve)); return p;
}
async function build(pom) {
  // cmd.exe is used solely for the installed Maven .cmd launcher, not file operations.
  const args = ['/d', '/s', '/c', `""${maven}" -f "${pom}" -DskipTests package"`];
  await new Promise((resolve, reject) => {
    const p = spawn('cmd.exe', args, { windowsHide: true, windowsVerbatimArguments: true, env: { ...process.env, JAVA_HOME: javaHome } });
    let output = ''; p.stdout.on('data', b => { output += b; }); p.stderr.on('data', b => { output += b; });
    p.on('error', reject); p.on('exit', code => code === 0 ? resolve() : reject(Error(clean(output.slice(-5000)))));
  });
}
async function stop() {
  if (!child) return;
  const p = child; child = undefined;
  if (p.exitCode !== null) return;
  p.kill(); await new Promise(resolve => p.once('exit', resolve));
}
async function start(jar, ddl, dbPort) {
  const httpPort = await port(); let logs = '';
  child = spawn(path.join(javaHome, 'bin', 'java.exe'), ['-jar', jar,
    '--spring.config.location=classpath:/application.properties', '--spring.profiles.active=',
    `--spring.datasource.url=jdbc:mysql://127.0.0.1:${dbPort}/migration_test?allowPublicKeyRetrieval=true&useSSL=false`,
    '--spring.datasource.username=root', `--spring.jpa.hibernate.ddl-auto=${ddl}`,
    '--server.address=127.0.0.1', `--server.port=${httpPort}`, '--app.seed.catalog=false',
    '--app.bootstrap.email=', '--app.bootstrap.password='], {
    cwd: work, windowsHide: true,
    env: { ...process.env, SPRING_APPLICATION_JSON: '', SPRING_DATASOURCE_PASSWORD: password, JWT_SECRET: jwt }
  });
  child.stdout.on('data', b => { logs += b; }); child.stderr.on('data', b => { logs += b; });
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw Error(clean(logs.slice(-5000)));
    try { if ((await fetch(`http://127.0.0.1:${httpPort}/api/prueba`)).ok) return `http://127.0.0.1:${httpPort}/api`; } catch { /* starting */ }
    await pause(500);
  }
  throw Error(clean(`Backend startup timeout: ${logs.slice(-5000)}`));
}
async function api(base, route, method = 'GET', body, token) {
  const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json() };
}
try {
  assert.equal(docker('info', '--format', '{{.OSType}}'), 'linux');
  mkdirSync(work, { recursive: true });
  const gitArgs = ['-c', `safe.directory=${root.replaceAll('\\', '/')}`];
  evidence.head = run('git', [...gitArgs, 'rev-parse', 'HEAD']);
  const archive = spawnSync('git', [...gitArgs, 'archive', '4a5e62f', 'Backend'], { cwd: root, windowsHide: true, maxBuffer: 20 * 1024 * 1024 });
  assert.equal(archive.status, 0); writeFileSync(path.join(work, 'old.tar'), archive.stdout);
  run('tar', ['-xf', path.join(work, 'old.tar'), '-C', work]);
  console.log('Building isolated old backend and current backend');
  await build(path.join(work, 'Backend', 'pom.xml'));
  await build(path.join(root, 'Backend', 'pom.xml'));
  console.log('Builds complete; preparing MySQL image');
  // Pull is explicit; no existing container, volume, network or Compose project is used.
  if (spawnSync('docker', ['image', 'inspect', 'mysql:8.4'], { windowsHide: true, stdio: 'ignore' }).status !== 0) {
    docker('pull', 'mysql:8.4'); pulledImage = true;
  }
  docker('volume', 'create', '--label', `zonabikers.validation=${task}`, volume); createdVolume = true;
  run('docker', ['run', '-d', '--name', container, '--label', `zonabikers.validation=${task}`,
    '--mount', `type=volume,source=${volume},target=/var/lib/mysql`, '-p', '127.0.0.1::3306',
    '-e', 'MYSQL_ROOT_PASSWORD', '-e', 'MYSQL_DATABASE=migration_test', 'mysql:8.4',
    '--character-set-server=utf8mb4', '--collation-server=utf8mb4_0900_ai_ci'], { env: { ...process.env, MYSQL_ROOT_PASSWORD: password } });
  createdContainer = true;
  const binding = JSON.parse(docker('inspect', '--format', '{{json .NetworkSettings.Ports}}', container))['3306/tcp'][0];
  assert.equal(binding.HostIp, '127.0.0.1');
  console.log(`Exclusive MySQL container ${container}, localhost:${binding.HostPort}`);
  for (let i = 0; ; i++) {
    try { sql('SELECT 1;'); break; } catch { if (i >= 120) throw Error('MySQL startup timeout'); await pause(500); }
  }
  evidence.mysql = sql('SELECT VERSION(), @@innodb_page_size, @@character_set_server, @@collation_server, @@sql_mode;');
  evidence.image = docker('image', 'inspect', '--format', '{{json .RepoDigests}}', 'mysql:8.4');
  assert.match(evidence.mysql, /^8\.4\./);
  const jarName = 'zona-bikers-backend-0.0.1-SNAPSHOT.jar';
  await start(path.join(work, 'Backend', 'target', jarName), 'create', binding.HostPort);
  await stop();
  evidence.beforeSchema = sql("SELECT table_name,column_name,column_type,is_nullable FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name IN ('productos','pedidos','pedido_items') ORDER BY table_name,ordinal_position;");
  console.log(evidence.beforeSchema);
  sql(`INSERT INTO productos (id,codigo,nombre,descripcion,precio,precio_oferta,stock,stock_critico,categoria,version) VALUES
    (1,'OLD001','Casco anterior','Descripcion conservada',10000,8000,10,2,'cascos',0),
    (2,'OLD002','Limite anterior','',999999999999,NULL,0,NULL,'otros',0);
    INSERT INTO pedidos (id,usuario_id,clave,fecha,estado,nombre,correo,direccion,region,comuna,entrega,subtotal,costo_entrega,total)
    VALUES ('historico',123,'anterior',CURRENT_TIMESTAMP,'aprobada','Comprador de prueba','test@example.com','Calle 123','Metropolitana','Santiago','domicilio',16000.25,3990,19990.25);
    INSERT INTO pedido_items (pedido_id,id,nombre,precio,cantidad) VALUES ('historico',1,'Nombre historico',8000.13,2);
    INSERT INTO pedidos (id,usuario_id,clave,subtotal,costo_entrega,total)
    VALUES ('historico-grande',123,'grande',999999999999999999999999999999999999.99,0,999999999999999999999999999999999999.99);
    INSERT INTO pedido_items (pedido_id,id,nombre,precio,cantidad) VALUES ('historico-grande',2,'Limite decimal anterior',999999999999999999999999999999999999.99,1);`);
  const snapshot = () => sql(`SELECT id,codigo,nombre,descripcion,CAST(precio AS DECIMAL(38,2)),CAST(precio_oferta AS DECIMAL(38,2)),stock,stock_critico,categoria,version FROM productos ORDER BY id;
    SELECT id,usuario_id,clave,fecha,estado,nombre,correo,direccion,region,comuna,entrega,CAST(subtotal AS DECIMAL(38,2)),CAST(costo_entrega AS DECIMAL(38,2)),CAST(total AS DECIMAL(38,2)) FROM pedidos ORDER BY id;
    SELECT pedido_id,id,nombre,CAST(precio AS DECIMAL(38,2)),cantidad FROM pedido_items ORDER BY pedido_id,id;`);
  const before = snapshot();
  const guide = readFileSync(path.join(root, 'docs', 'ajustes-productos.md'), 'utf8');
  const migration = guide.match(/```sql\s*([\s\S]*?)```/)[1];
  sql(migration);
  assert.equal(snapshot(), before); check('Existing rows and values preserved, including DECIMAL(38,2) maximum');
  evidence.afterSchema = sql("SELECT table_name,column_name,column_type,is_nullable FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name IN ('productos','pedidos','pedido_items') ORDER BY table_name,ordinal_position;");
  evidence.index = sql("SELECT index_name,non_unique,column_name,sub_part FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='productos' AND column_name='codigo';");
  assert.match(evidence.index, /\t0\tcodigo\tNULL/); check('Full unique code index preserved');
  const base = await start(path.join(root, 'Backend', 'target', jarName), 'validate', binding.HostPort);
  check('Current backend starts with ddl-auto=validate');
  const account = { correo: 'migration@gmail.com', contrasena: password, nombre: 'Prueba', apellidos: 'Local', run: '123456785', direccion: 'Calle 123', region: 'Región Metropolitana', comuna: 'Santiago', rol: 'cliente' };
  assert.equal((await api(base, '/auth/registro', 'POST', account)).status, 201);
  sql("UPDATE usuarios SET rol='administrador' WHERE correo='migration@gmail.com';");
  const login = await api(base, '/auth/login', 'POST', account); assert.equal(login.status, 200); const token = login.data.token;
  const product = { codigo: 'L'.repeat(768), nombre: 'Decimal', descripcion: '', precio: 12.35, precioOferta: 10.15, stock: 10, stockCritico: 2, categoria: 'otros' };
  const created = await api(base, '/productos', 'POST', product, token); assert.equal(created.status, 201);
  const id = created.data.id;
  assert.equal((await api(base, `/productos/${id}`)).data.precio, 12.35);
  assert.equal(sql(`SELECT precio,precio_oferta,CHAR_LENGTH(codigo),CHAR_LENGTH(descripcion) FROM productos WHERE id=${id};`), '12.35\t10.15\t768\t0');
  assert.equal((await api(base, '/productos', 'POST', product, token)).status, 409);
  assert.equal((await api(base, '/productos', 'POST', { ...product, codigo: 'L'.repeat(769) }, token)).status, 400);
  for (const descripcion of [null, undefined, '']) {
    assert.equal((await api(base, `/productos/${id}`, 'PUT', { ...product, descripcion, precio: 15.75 }, token)).status, 200);
    assert.equal((await api(base, `/productos/${id}`)).data.descripcion, '');
  }
  assert.equal((await api(base, `/productos/${id}`, 'PUT', { ...product, precio: 12.351 }, token)).status, 400);
  check('Create/edit decimal product, empty/null/absent description, 768-character unique code and invalid precision rejection');
  const order = await api(base, '/pedidos', 'POST', { productos: [{ id, cantidad: 2 }], estado: 'aprobada', clave: 'decimal-order', comprador: { nombre: 'Prueba Local', correo: account.correo, direccion: 'Calle 123', region: 'Región Metropolitana', comuna: 'Santiago', entrega: 'domicilio' } }, token);
  assert.equal(order.status, 201);
  const read = await api(base, `/pedidos/${order.data.id}`, 'GET', undefined, token);
  assert.equal(read.data.total, 4010.3); assert.equal(read.data.subtotal, 20.3); assert.equal(read.data.productos[0].precio, 10.15);
  assert.equal(sql(`SELECT subtotal,costo_entrega,total FROM pedidos WHERE id='${order.data.id}';`), '20.30\t3990.00\t4010.30');
  assert.equal(sql(`SELECT precio FROM pedido_items WHERE pedido_id='${order.data.id}';`), '10.15');
  check('Historical order prices and totals persist with two decimal places');
  evidence.success = true;
} catch (error) {
  evidence.success = false; evidence.error = clean(error.message); console.error(evidence.error); process.exitCode = 1;
} finally {
  await stop();
  if (createdContainer) {
    assert.equal(docker('inspect', '--format', '{{index .Config.Labels "zonabikers.validation"}}', container), task);
    docker('rm', '-f', container); evidence.cleanup.container = true;
  }
  if (createdVolume) {
    assert.equal(docker('volume', 'inspect', '--format', '{{index .Labels "zonabikers.validation"}}', volume), task);
    docker('volume', 'rm', volume); evidence.cleanup.volume = true;
  }
  if (pulledImage) { docker('image', 'rm', 'mysql:8.4'); evidence.cleanup.downloadedImage = true; }
  const expected = path.join(root, 'Backend', 'target') + path.sep;
  assert.ok(work.startsWith(expected) && path.basename(work) === task);
  rmSync(work, { recursive: true, force: true });
  writeFileSync(path.join(root, 'docs', 'validacion-mysql-productos.json'), JSON.stringify(evidence, null, 2) + '\n');
  console.log('Evidence saved; exclusive container and volume cleaned up.');
}
