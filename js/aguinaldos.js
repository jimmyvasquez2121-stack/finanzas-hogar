// ===== AGUINALDOS =====
// Un registro por persona y por año:
// { id, nombre, negocio, periodo:'2026', monto, fecha:'', firma:'', firmadoEn:0, actualizado, eliminado }
// Automático: el periodo es el año que se está viendo y la fecha de entrega
// es el día en que la persona firma. Una vez firmado, el registro se bloquea.

const estadoAg = { año: new Date().getFullYear(), negocio: 'todos' };

function obtenerAguinaldos(año) {
    return obtenerDatos().aguinaldos.filter(a => !a.eliminado && (!año || a.periodo === String(año)));
}

function obtenerAguinaldo(id) {
    return obtenerDatos().aguinaldos.find(a => a.id === id && !a.eliminado) || null;
}

function nombreDeNegocio(id) {
    const n = obtenerNegocio(id);
    return n ? n.nombre : '—';
}

function resumenAguinaldos(lista) {
    const firmados = lista.filter(a => a.firma);
    const pendientes = lista.filter(a => !a.firma);
    return {
        total: sumar(lista),
        totalFirmado: sumar(firmados),
        totalPendiente: sumar(pendientes),
        nFirmados: firmados.length,
        nPendientes: pendientes.length
    };
}

function guardarAguinaldo(datos) {
    const nombre = (datos.nombre || '').trim();
    const monto = redondear(datos.monto);
    if (!nombre) return { exito: false, errores: ['Escribe el nombre de la persona'] };
    if (!obtenerNegocio(datos.negocio)) return { exito: false, errores: ['Escoge el negocio'] };
    if (!(monto > 0)) return { exito: false, errores: ['El monto debe ser mayor a 0'] };

    const almacen = obtenerDatos();
    const existente = datos.id ? almacen.aguinaldos.find(a => a.id === datos.id) : null;
    if (existente && existente.firma) {
        return { exito: false, errores: ['Este aguinaldo ya está firmado y no se puede cambiar'] };
    }

    const item = copiaLimpia({
        id: datos.id || nuevoId('ag'),
        nombre,
        negocio: datos.negocio,
        periodo: existente ? existente.periodo : String(estadoAg.año),
        monto,
        fecha: '',
        firma: '',
        firmadoEn: 0,
        actualizado: Date.now()
    });
    const i = almacen.aguinaldos.findIndex(a => a.id === item.id);
    if (i >= 0) almacen.aguinaldos[i] = item; else almacen.aguinaldos.push(item);

    guardarDatosLocal(almacen);
    if (window.Sync) Sync.subir('aguinaldos', item);
    avisarCambio();
    return { exito: true, item };
}

function eliminarAguinaldo(id) {
    const almacen = obtenerDatos();
    const i = almacen.aguinaldos.findIndex(a => a.id === id);
    if (i < 0 || almacen.aguinaldos[i].firma) return false;
    almacen.aguinaldos[i] = { id, eliminado: true, actualizado: Date.now() };
    guardarDatosLocal(almacen);
    if (window.Sync) Sync.subir('aguinaldos', almacen.aguinaldos[i]);
    avisarCambio();
    return true;
}

// Guarda la firma y pone la fecha de hoy automáticamente
function firmarAguinaldo(id, firma) {
    const almacen = obtenerDatos();
    const i = almacen.aguinaldos.findIndex(a => a.id === id && !a.eliminado);
    if (i < 0) return { exito: false, error: 'No se encontró el aguinaldo' };
    if (almacen.aguinaldos[i].firma) return { exito: false, error: 'Ya está firmado' };

    const ahora = Date.now();
    const item = Object.assign({}, almacen.aguinaldos[i], {
        firma,
        fecha: hoyLocal(),
        firmadoEn: ahora,
        actualizado: ahora
    });
    almacen.aguinaldos[i] = item;

    guardarDatosLocal(almacen);
    if (window.Sync) Sync.subir('aguinaldos', item);
    avisarCambio();
    return { exito: true, item };
}

function cambiarPinAdmin() {
    const actual = prompt('PIN de administrador actual:');
    if (actual === null) return;
    if (actual !== obtenerConfig().pinAdmin) { alert('PIN incorrecto'); return; }
    const nuevo = prompt('Nuevo PIN (4 números):');
    if (!nuevo || !/^\d{4}$/.test(nuevo)) { alert('El PIN debe tener 4 números'); return; }
    actualizarConfig({ pinAdmin: nuevo });
    aviso('🔐 PIN cambiado');
}

// ===== PANTALLA =====
function renderAguinaldos(contenedor) {
    const negocios = obtenerNegocios(true);
    const todos = obtenerAguinaldos(estadoAg.año);
    const r = resumenAguinaldos(todos);

    const visibles = todos
        .filter(a => estadoAg.negocio === 'todos' || a.negocio === estadoAg.negocio)
        .sort((x, y) => nombreDeNegocio(x.negocio).localeCompare(nombreDeNegocio(y.negocio)) || x.nombre.localeCompare(y.nombre));

    const porNegocio = negocios
        .map(n => {
            const lista = todos.filter(a => a.negocio === n.id);
            return { n, cant: lista.length, total: sumar(lista), firmados: lista.filter(a => a.firma).length };
        })
        .filter(x => x.cant > 0);

    const filas = visibles.map(a => `
        <div class="ag-fila">
            <div class="ag-info">
                <div class="ag-nombre">${esc(a.nombre)}</div>
                <div class="mov-meta">${esc(nombreDeNegocio(a.negocio))} · ${a.firma
                    ? `<span class="positivo">✓ Firmado ${fechaCorta(a.fecha)}</span>`
                    : '<span class="negativo">Falta firmar</span>'}</div>
            </div>
            <div class="ag-lado">
                <div class="mov-monto">${dinero(a.monto)}</div>
                <div class="mov-acciones">
                    ${a.firma
                        ? `<button class="btn-mini btn-ver-firma" data-id="${esc(a.id)}">🖊️ Firma</button>`
                        : `<button class="btn-mini btn-entregar" data-id="${esc(a.id)}">✍️ Entregar</button>
                           <button class="btn-mini btn-editar-ag" data-id="${esc(a.id)}" aria-label="Editar">✏️</button>
                           <button class="btn-mini btn-borrar-ag" data-id="${esc(a.id)}" aria-label="Eliminar">🗑️</button>`}
                </div>
            </div>
        </div>`).join('');

    contenedor.innerHTML = `
        <div class="ag-anio">
            <button class="ag-flecha" id="ag-ant" aria-label="Año anterior">◀</button>
            <strong>Aguinaldo ${estadoAg.año}</strong>
            <button class="ag-flecha" id="ag-sig" aria-label="Año siguiente">▶</button>
        </div>

        <div class="ag-resumen">
            <div class="ag-caja"><small>Total del aguinaldo</small><strong>${dinero(r.total)}</strong></div>
            <div class="ag-caja"><small>Firmados</small><strong>${r.nFirmados} de ${todos.length}</strong></div>
            <div class="ag-caja"><small>Ya entregado</small><strong class="positivo">${dinero(r.totalFirmado)}</strong></div>
            <div class="ag-caja"><small>Falta firmar</small><strong class="negativo">${dinero(r.totalPendiente)}</strong></div>
        </div>

        <div class="chips-negocios">
            <button class="chip-negocio ${estadoAg.negocio === 'todos' ? 'activo' : ''}" data-id="todos">👥 Todos</button>
            ${negocios.map(n => `<button class="chip-negocio ${estadoAg.negocio === n.id ? 'activo' : ''}" data-id="${esc(n.id)}">${n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.nombre)}</button>`).join('')}
        </div>

        ${porNegocio.length ? `
        <div class="tarjeta">
            <h3 class="tarjeta-titulo">Por negocio</h3>
            <div class="cascada">
                ${porNegocio.map(x => `
                    <div class="fila"><span>${x.n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(x.n.nombre)} <span class="texto-suave">(${x.firmados}/${x.cant} firmados)</span></span><span>${dinero(x.total)}</span></div>`).join('')}
                <div class="fila total"><span>＝ Total</span><span>${dinero(r.total)}</span></div>
            </div>
        </div>` : ''}

        <div class="acciones-negocio dos">
            <button class="btn btn-accion" id="ag-nuevo">➕ Agregar persona</button>
            <button class="btn btn-accion" id="ag-pin">🔐 Cambiar PIN</button>
        </div>

        <h3 class="seccion-titulo">Personas${estadoAg.negocio === 'todos' ? '' : ' · ' + esc(nombreDeNegocio(estadoAg.negocio))}</h3>
        <div class="tarjeta">
            ${visibles.length ? `<div class="lista-movs">${filas}</div>` : '<div class="vacio">No hay personas registradas.</div>'}
        </div>
        <p class="texto-suave">Cuando la persona esté lista, toca ✍️ <strong>Entregar</strong>: la pantalla le mostrará solo sus datos para que firme. La fecha de entrega y el periodo se llenan solos.</p>
    `;

    document.getElementById('ag-ant').addEventListener('click', () => { estadoAg.año--; renderAguinaldos(contenedor); });
    document.getElementById('ag-sig').addEventListener('click', () => { estadoAg.año++; renderAguinaldos(contenedor); });
    document.getElementById('ag-nuevo').addEventListener('click', () => abrirFormularioAguinaldo(null));
    document.getElementById('ag-pin').addEventListener('click', cambiarPinAdmin);

    contenedor.querySelectorAll('.chip-negocio').forEach(b => {
        b.addEventListener('click', () => { estadoAg.negocio = b.dataset.id; renderAguinaldos(contenedor); });
    });
    contenedor.querySelectorAll('.btn-entregar').forEach(b => {
        b.addEventListener('click', () => abrirEntrega(b.dataset.id));
    });
    contenedor.querySelectorAll('.btn-ver-firma').forEach(b => {
        b.addEventListener('click', () => verFirma(b.dataset.id));
    });
    contenedor.querySelectorAll('.btn-editar-ag').forEach(b => {
        b.addEventListener('click', () => abrirFormularioAguinaldo(b.dataset.id));
    });
    contenedor.querySelectorAll('.btn-borrar-ag').forEach(b => {
        b.addEventListener('click', () => {
            if (confirm('¿Quitar a esta persona del aguinaldo?')) {
                eliminarAguinaldo(b.dataset.id);
                aviso('🗑️ Quitado');
            }
        });
    });
}

// ===== FORMULARIO (lo usa el administrador) =====
function abrirFormularioAguinaldo(id) {
    const a = id ? obtenerAguinaldo(id) : null;
    const negocios = obtenerNegocios(true);
    if (negocios.length === 0) { alert('Primero agrega un negocio en Configuración'); return; }

    abrirModal(`
        <div class="modal-header">
            <h3>${a ? '✏️ Editar aguinaldo' : '➕ Nueva persona'}</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        <form id="form-ag" class="formulario">
            <div class="campo">
                <label for="ag-nombre">Nombre completo</label>
                <input type="text" id="ag-nombre" value="${esc(a ? a.nombre : '')}" required>
            </div>
            <div class="campo">
                <label for="ag-negocio">Negocio donde trabaja</label>
                <select id="ag-negocio">
                    ${negocios.map(n => `<option value="${esc(n.id)}" ${(a ? a.negocio : estadoAg.negocio) === n.id ? 'selected' : ''}>${n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.nombre)}</option>`).join('')}
                </select>
            </div>
            <div class="campo">
                <label for="ag-monto">Cantidad que recibe ($)</label>
                <input type="number" id="ag-monto" inputmode="decimal" min="0.01" step="0.01" value="${a ? a.monto : ''}" placeholder="0.00" required>
            </div>
            <div class="ayuda">Periodo: <strong>Aguinaldo ${a ? a.periodo : estadoAg.año}</strong> (automático). La fecha de entrega se pone sola cuando la persona firma.</div>
            <button type="submit" class="btn btn-primario">💾 Guardar</button>
        </form>
    `);

    document.getElementById('form-ag').addEventListener('submit', e => {
        e.preventDefault();
        const r = guardarAguinaldo({
            id: a ? a.id : null,
            nombre: document.getElementById('ag-nombre').value,
            negocio: document.getElementById('ag-negocio').value,
            monto: parseFloat(document.getElementById('ag-monto').value)
        });
        if (r.exito) {
            cerrarModal();
            aviso('✅ Guardado');
        } else {
            alert('❌ ' + r.errores.join('\n'));
        }
    });
}

// ===== FIRMA EN PANTALLA =====
// Dibuja con el dedo o el lápiz y devuelve la firma como imagen PNG
function iniciarFirma(canvas) {
    const ctx = canvas.getContext('2d');
    const caja = canvas.getBoundingClientRect();
    const ancho = caja.width;
    const alto = caja.height;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = ancho * ratio;
    canvas.height = alto * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1f2933';

    let dibujando = false;
    let hayTrazo = false;
    let ultimo = null;

    const posicion = e => {
        const b = canvas.getBoundingClientRect();
        return { x: e.clientX - b.left, y: e.clientY - b.top };
    };

    canvas.addEventListener('pointerdown', e => {
        dibujando = true;
        ultimo = posicion(e);
        canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => {
        if (!dibujando) return;
        const p = posicion(e);
        ctx.beginPath();
        ctx.moveTo(ultimo.x, ultimo.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ultimo = p;
        hayTrazo = true;
        e.preventDefault();
    });
    const terminar = () => { dibujando = false; };
    canvas.addEventListener('pointerup', terminar);
    canvas.addEventListener('pointercancel', terminar);

    return {
        limpiar() { ctx.clearRect(0, 0, ancho, alto); hayTrazo = false; },
        vacia() { return !hayTrazo; },
        png() { return canvas.toDataURL('image/png'); }
    };
}

// Pantalla para entregar el teléfono: solo muestra los datos de esta persona
function abrirEntrega(id) {
    const a = obtenerAguinaldo(id);
    if (!a) return;
    if (a.firma) { verFirma(a.id); return; }

    const hoja = document.createElement('div');
    hoja.id = 'entrega';
    hoja.className = 'entrega';
    hoja.innerHTML = `
        <div class="entrega-caja">
            <div class="entrega-cabecera">🎁 Aguinaldo ${esc(a.periodo)}</div>
            <div class="entrega-dato">Nombre</div>
            <div class="entrega-nombre">${esc(a.nombre)}</div>
            <div class="entrega-dato">Negocio</div>
            <div class="entrega-texto">${esc(nombreDeNegocio(a.negocio))}</div>
            <div class="entrega-dato">Cantidad que recibe</div>
            <div class="entrega-monto">${dinero(a.monto)}</div>
            <div class="entrega-dato">Fecha de entrega</div>
            <div class="entrega-texto">Se registra sola al firmar</div>
            <p class="entrega-legal">Confirmo que recibí la cantidad indicada arriba.</p>
            <div class="entrega-dato">Firma aquí</div>
            <canvas id="firma-canvas" class="firma-canvas"></canvas>
            <div class="entrega-botones">
                <button type="button" id="firma-limpiar" class="btn btn-secundario">Borrar firma</button>
                <button type="button" id="firma-confirmar" class="btn btn-primario">✅ Firmar y confirmar</button>
            </div>
            <button type="button" id="entrega-admin" class="entrega-admin">Administrador</button>
        </div>`;
    document.body.appendChild(hoja);
    document.body.classList.add('modal-abierto');

    const cerrar = () => {
        hoja.remove();
        document.body.classList.remove('modal-abierto');
    };

    const firma = iniciarFirma(document.getElementById('firma-canvas'));

    document.getElementById('firma-limpiar').addEventListener('click', () => firma.limpiar());

    document.getElementById('firma-confirmar').addEventListener('click', () => {
        if (firma.vacia()) { alert('Por favor firme en el recuadro'); return; }
        const r = firmarAguinaldo(a.id, firma.png());
        if (!r.exito) { alert('❌ ' + r.error); return; }
        hoja.innerHTML = `
            <div class="entrega-caja gracias">
                <div class="gracias-icono">✅</div>
                <h2>¡Gracias, ${esc(a.nombre)}!</h2>
                <p>Su firma quedó registrada.</p>
                <p class="entrega-texto">Fecha: ${fechaCorta(hoyLocal())}</p>
            </div>`;
        setTimeout(cerrar, 3000);
    });

    // Solo el administrador puede salir de esta pantalla
    document.getElementById('entrega-admin').addEventListener('click', () => {
        const pin = prompt('PIN de administrador:');
        if (pin === null) return;
        if (pin === obtenerConfig().pinAdmin) cerrar(); else alert('PIN incorrecto');
    });
}

function verFirma(id) {
    const a = obtenerAguinaldo(id);
    if (!a || !a.firma) return;
    abrirModal(`
        <div class="modal-header">
            <h3>🖊️ Firma de ${esc(a.nombre)}</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        <div class="dato-fijo">${dinero(a.monto)} · Aguinaldo ${esc(a.periodo)}</div>
        <p class="ayuda" style="margin:0.6rem 0">Entregado el ${fechaCorta(a.fecha)} · ${esc(nombreDeNegocio(a.negocio))}</p>
        <img src="${a.firma}" alt="Firma" class="firma-vista">
    `);
}
