// ===== FORMULARIOS (ventana emergente) =====

const NOMBRES_TIPO = {
    venta: '💰 Venta',
    compra: '📦 Compra de inventario',
    gasto: '🧾 Gasto del negocio',
    gastoHogar: '🏠 Gasto del hogar',
    ingresoHogar: '💵 Otro ingreso del hogar'
};

const AYUDA_TIPO = {
    venta: {
        tienda: 'Lo que vendiste. Puedes registrar el total del día o de la semana.',
        taller: 'Registra el pedido el día que lo entregas y cobras.'
    },
    compra: {
        tienda: 'Mercadería que compras para vender. No es gasto todavía: se vuelve costo cuando se vende.',
        taller: 'Tela y avíos. No es gasto todavía: se vuelve costo cuando se usa en pedidos entregados.'
    },
    gasto: {
        tienda: 'Lo que cuesta mantener el negocio abierto: salarios, alquiler, energía, etc. Se resta antes de calcular la utilidad.',
        taller: 'Destajo, salarios fijos, alquiler, energía, mantenimiento, etc. Se resta antes de calcular la utilidad.'
    },
    gastoHogar: 'Gastos de la familia. Se pagan con la utilidad que dejan los negocios.',
    ingresoHogar: 'Ingresos que no vienen de los negocios (salario, remesa, etc.). No registres aquí préstamos.'
};

function abrirModal(html) {
    const modal = document.getElementById('modal');
    document.getElementById('modal-contenido').innerHTML = html;
    modal.classList.add('abierto');
    document.body.classList.add('modal-abierto');
}

function cerrarModal() {
    document.getElementById('modal').classList.remove('abierto');
    document.body.classList.remove('modal-abierto');
    document.getElementById('modal-contenido').innerHTML = '';
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('modal').addEventListener('click', e => {
        if (e.target.id === 'modal') cerrarModal();
    });
});

function fechaPorDefecto() {
    const hoy = hoyLocal();
    const clave = claveMes(estado.mes, estado.año);
    return hoy.slice(0, 7) === clave ? hoy : `${clave}-01`;
}

// ===== SELECTOR: ¿QUÉ QUIERES REGISTRAR? =====
function abrirSelectorRegistro(ambitoInicial = null) {
    const negocios = obtenerNegocios();
    const ambito = ambitoInicial || estado.negocioSeleccionado || (negocios[0] && negocios[0].id) || 'hogar';
    const esHogar = ambito === 'hogar';

    abrirModal(`
        <div class="modal-header">
            <h3>➕ ¿Qué vas a registrar?</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        <div class="opciones-registro">
            <div class="grupo-titulo">🏪 En un negocio</div>
            <button class="opcion" data-tipo="venta" data-ambito="${esHogar ? '' : esc(ambito)}">💰 Venta<small>Lo que vendiste o cobraste</small></button>
            <button class="opcion" data-tipo="compra" data-ambito="${esHogar ? '' : esc(ambito)}">📦 Compra de inventario<small>Mercadería, tela o avíos</small></button>
            <button class="opcion" data-tipo="gasto" data-ambito="${esHogar ? '' : esc(ambito)}">🧾 Gasto del negocio<small>Salarios, destajo, alquiler, energía…</small></button>
            <button class="opcion" data-inventario="1">📋 Conteo de inventario<small>Lo que quedó al cierre del mes</small></button>
            <div class="grupo-titulo">🏠 En el hogar</div>
            <button class="opcion" data-tipo="gastoHogar" data-ambito="hogar">🏠 Gasto del hogar<small>Comida, servicios, educación, cuotas…</small></button>
            <button class="opcion" data-tipo="ingresoHogar" data-ambito="hogar">💵 Otro ingreso<small>Salario, remesa (no préstamos)</small></button>
        </div>
    `);

    document.querySelectorAll('#modal .opcion').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.inventario) {
                abrirFormularioInventario(esHogar ? (negocios[0] && negocios[0].id) : ambito);
            } else {
                abrirFormularioMovimiento({ tipo: btn.dataset.tipo, ambito: btn.dataset.ambito || (negocios[0] && negocios[0].id) });
            }
        });
    });
}

// ===== FORMULARIO DE MOVIMIENTO =====
function abrirFormularioMovimiento({ movimiento = null, tipo = 'venta', ambito = '' } = {}) {
    const editando = !!movimiento;
    const m = movimiento || { tipo, ambito, fecha: fechaPorDefecto(), monto: '', iva: 0, descripcion: '', cuenta: '', categoria: '' };
    const negocios = obtenerNegocios(true).filter(n => n.activo !== false || n.id === m.ambito);
    const cuentas = obtenerCuentas();

    abrirModal(`
        <div class="modal-header">
            <h3>${editando ? '✏️ Editar movimiento' : NOMBRES_TIPO[m.tipo]}</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        ${editando && !m.ambito ? `<div class="alerta alerta-amarilla">⚠️ Este movimiento viene de la versión anterior y no tiene negocio. Escoge a cuál pertenece.</div>` : ''}
        <form id="form-mov" class="formulario">
            <div class="campo">
                <label for="mov-ambito">¿Dónde?</label>
                <select id="mov-ambito" required>
                    ${!m.ambito ? '<option value="">— Escoge —</option>' : ''}
                    ${negocios.map(n => `<option value="${esc(n.id)}" ${m.ambito === n.id ? 'selected' : ''}>${n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.nombre)}</option>`).join('')}
                    <option value="hogar" ${m.ambito === 'hogar' ? 'selected' : ''}>🏠 Hogar</option>
                </select>
            </div>
            <div class="campo">
                <label for="mov-tipo">¿Qué es?</label>
                <select id="mov-tipo"></select>
            </div>
            <div class="campo" id="campo-categoria">
                <label for="mov-categoria">Categoría</label>
                <select id="mov-categoria"></select>
            </div>
            <div class="ayuda" id="mov-ayuda"></div>
            <div class="fila-2">
                <div class="campo">
                    <label for="mov-fecha">Fecha</label>
                    <input type="date" id="mov-fecha" value="${esc(m.fecha)}" required>
                </div>
                <div class="campo">
                    <label for="mov-monto">Monto ($)</label>
                    <input type="number" id="mov-monto" inputmode="decimal" min="0.01" step="0.01" value="${m.monto || ''}" placeholder="0.00" required>
                </div>
            </div>
            <div class="campo campo-check" id="campo-iva" style="display:none">
                <label><input type="checkbox" id="mov-iva-check" ${m.iva > 0 ? 'checked' : ''}> El monto incluye IVA (13%)</label>
                <div class="ayuda" id="mov-iva-texto"></div>
            </div>
            <div class="campo">
                <label for="mov-cuenta">Forma de pago <span class="opcional">(opcional)</span></label>
                <select id="mov-cuenta">
                    <option value="">—</option>
                    ${cuentas.map(c => `<option value="${esc(c.id)}" ${m.cuenta === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
                </select>
            </div>
            <div class="campo">
                <label for="mov-desc">Descripción <span class="opcional">(opcional)</span></label>
                <input type="text" id="mov-desc" value="${esc(m.descripcion)}" placeholder="Ej: ventas de la semana, 20 yardas de dacrón…">
            </div>
            <button type="submit" class="btn btn-primario">${editando ? '💾 Guardar cambios' : '✅ Guardar'}</button>
        </form>
    `);

    const selAmbito = document.getElementById('mov-ambito');
    const selTipo = document.getElementById('mov-tipo');
    const selCat = document.getElementById('mov-categoria');
    const inMonto = document.getElementById('mov-monto');
    const chkIva = document.getElementById('mov-iva-check');

    function actualizarTipos() {
        const esHogar = selAmbito.value === 'hogar';
        const tipos = esHogar ? ['gastoHogar', 'ingresoHogar'] : ['venta', 'compra', 'gasto'];
        const actual = tipos.includes(selTipo.value) ? selTipo.value : (tipos.includes(m.tipo) ? m.tipo : tipos[0]);
        selTipo.innerHTML = tipos.map(t => `<option value="${t}" ${t === actual ? 'selected' : ''}>${NOMBRES_TIPO[t]}</option>`).join('');
        actualizarCategorias();
    }

    function actualizarCategorias() {
        const negocio = obtenerNegocio(selAmbito.value);
        const tipoNeg = negocio ? negocio.tipo : 'tienda';
        const t = selTipo.value;
        const cats = categoriasPara(t, tipoNeg);
        document.getElementById('campo-categoria').style.display = t === 'venta' ? 'none' : '';
        const previa = selCat.value || m.categoria;
        selCat.innerHTML = cats.map(c => `<option value="${c.id}" ${c.id === previa ? 'selected' : ''}>${c.nombre}</option>`).join('');

        // Ayuda
        const ayuda = AYUDA_TIPO[t];
        let texto = typeof ayuda === 'string' ? ayuda : (ayuda ? ayuda[tipoNeg] : '');
        if (t === 'gasto' && selCat.value === 'pago_iva') texto = 'El IVA cobrado no es tuyo, así que pagarlo a Hacienda no reduce tu utilidad. Solo se muestra como salida de dinero.';
        if (t === 'gasto' && selCat.value === 'destajo') texto = 'Pago por pieza a las costureras. Es parte del costo de producción de lo que entregaste.';
        if (t === 'gasto' && selCat.value === 'salarios') texto = 'Los salarios son gasto del negocio: se restan ANTES de calcular la utilidad.';
        document.getElementById('mov-ayuda').textContent = texto || '';

        // IVA solo para ventas y compras de negocios que declaran
        const conIva = negocio && negocio.sujetoIVA && (t === 'venta' || t === 'compra');
        document.getElementById('campo-iva').style.display = conIva ? '' : 'none';
        if (conIva && !editando && !chkIva.dataset.tocado) chkIva.checked = true;
        actualizarIva();
    }

    function ivaCalculado() {
        const visible = document.getElementById('campo-iva').style.display !== 'none';
        const monto = parseFloat(inMonto.value) || 0;
        return visible && chkIva.checked ? redondear(monto - monto / 1.13) : 0;
    }

    function actualizarIva() {
        const iva = ivaCalculado();
        const monto = parseFloat(inMonto.value) || 0;
        document.getElementById('mov-iva-texto').textContent = iva > 0
            ? `IVA: ${dinero(iva)} · Sin IVA: ${dinero(monto - iva)}`
            : '';
    }

    selAmbito.addEventListener('change', actualizarTipos);
    selTipo.addEventListener('change', actualizarCategorias);
    selCat.addEventListener('change', actualizarCategorias);
    inMonto.addEventListener('input', actualizarIva);
    chkIva.addEventListener('change', () => { chkIva.dataset.tocado = '1'; actualizarIva(); });

    actualizarTipos();

    document.getElementById('form-mov').addEventListener('submit', e => {
        e.preventDefault();
        const resultado = guardarMovimiento({
            id: m.id,
            ambito: selAmbito.value,
            tipo: selTipo.value,
            categoria: selCat.value,
            fecha: document.getElementById('mov-fecha').value,
            monto: parseFloat(inMonto.value),
            iva: ivaCalculado(),
            cuenta: document.getElementById('mov-cuenta').value,
            descripcion: document.getElementById('mov-desc').value
        });
        if (resultado.exito) {
            cerrarModal();
            aviso(editando ? '💾 Cambios guardados' : '✅ Guardado');
        } else {
            alert('❌ ' + resultado.errores.join('\n'));
        }
    });

    if (!editando) setTimeout(() => inMonto.focus(), 150);
}

// ===== FORMULARIO DE INVENTARIO =====
function abrirFormularioInventario(negocioId) {
    const negocios = obtenerNegocios();
    if (negocios.length === 0) { alert('Primero agrega un negocio en Configuración'); return; }
    const id = negocios.some(n => n.id === negocioId) ? negocioId : negocios[0].id;

    abrirModal(`
        <div class="modal-header">
            <h3>📋 Conteo de inventario</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        <form id="form-inv" class="formulario">
            <div class="campo">
                <label for="inv-negocio">Negocio</label>
                <select id="inv-negocio">
                    ${negocios.map(n => `<option value="${esc(n.id)}" ${n.id === id ? 'selected' : ''}>${n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.nombre)}</option>`).join('')}
                </select>
            </div>
            <div class="campo">
                <label>Cierre de</label>
                <div class="dato-fijo">${nombreMes(estado.mes, estado.año)}</div>
            </div>
            <div class="ayuda" id="inv-ayuda"></div>
            <div class="campo">
                <label for="inv-monto">Valor de lo que quedó, a precio de costo ($)</label>
                <input type="number" id="inv-monto" inputmode="decimal" min="0" step="0.01" placeholder="0.00" required>
            </div>
            <div class="campo">
                <label for="inv-nota">Nota <span class="opcional">(opcional)</span></label>
                <input type="text" id="inv-nota" placeholder="Ej: conté 14 rollos…">
            </div>
            <button type="submit" class="btn btn-primario">💾 Guardar conteo</button>
            <button type="button" id="inv-borrar" class="btn btn-peligro-suave" style="display:none">🗑️ Borrar este conteo</button>
        </form>
    `);

    const sel = document.getElementById('inv-negocio');

    function cargar() {
        const negocio = obtenerNegocio(sel.value);
        const existente = obtenerInventario(sel.value, estado.mes, estado.año);
        document.getElementById('inv-monto').value = existente ? existente.monto : '';
        document.getElementById('inv-nota').value = existente ? existente.nota || '' : '';
        document.getElementById('inv-borrar').style.display = existente ? '' : 'none';
        document.getElementById('inv-ayuda').innerHTML = negocio && negocio.tipo === 'taller'
            ? 'Suma la <strong>tela y avíos</strong> que quedan (en rollo y lo ya cortado para pedidos que todavía no entregas), a lo que te costaron.'
            : 'Suma la <strong>mercadería</strong> que queda en la tienda, a lo que te costó (no a precio de venta).';
    }

    sel.addEventListener('change', cargar);
    cargar();

    document.getElementById('inv-borrar').addEventListener('click', () => {
        const existente = obtenerInventario(sel.value, estado.mes, estado.año);
        if (existente && confirm('¿Borrar este conteo?')) {
            eliminarInventario(existente.id);
            cerrarModal();
            aviso('🗑️ Conteo borrado');
        }
    });

    document.getElementById('form-inv').addEventListener('submit', e => {
        e.preventDefault();
        const r = guardarInventario(sel.value, estado.mes, estado.año,
            document.getElementById('inv-monto').value, document.getElementById('inv-nota').value);
        if (r.exito) {
            cerrarModal();
            aviso('✅ Conteo guardado');
        } else {
            alert('❌ ' + r.errores.join('\n'));
        }
    });
}
