// ===== PANTALLA: NEGOCIOS =====

function renderNegocios(contenedor) {
    const r = calcularMes(estado.mes, estado.año);
    const visibles = r.negocios.filter(n => n.negocio.activo !== false || n.cantidad > 0);

    if (visibles.length === 0) {
        contenedor.innerHTML = `<div class="vacio grande">No hay negocios. Agrégalos en ⚙️ Configuración.</div>`;
        return;
    }

    const ids = visibles.map(n => n.negocio.id);
    if (r.sinAsignar.cantidad > 0) ids.push('sin-asignar');
    if (!ids.includes(estado.negocioSeleccionado)) {
        // Preferir un negocio que tenga movimientos este mes
        const conMovs = visibles.find(n => n.cantidad > 0);
        estado.negocioSeleccionado = conMovs ? conMovs.negocio.id : ids[0];
    }
    const sel = estado.negocioSeleccionado;

    const chips = `
        <div class="chips-negocios">
            ${visibles.map(n => `<button class="chip-negocio ${sel === n.negocio.id ? 'activo' : ''}" data-id="${esc(n.negocio.id)}">${n.negocio.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.negocio.nombre)}</button>`).join('')}
            ${r.sinAsignar.cantidad > 0 ? `<button class="chip-negocio alerta-chip ${sel === 'sin-asignar' ? 'activo' : ''}" data-id="sin-asignar">⚠️ Sin asignar (${r.sinAsignar.cantidad})</button>` : ''}
        </div>`;

    let cuerpo;
    if (sel === 'sin-asignar') {
        cuerpo = `
            <div class="alerta alerta-amarilla">
                Estos movimientos vienen de la versión anterior, que no guardaba a qué negocio pertenecían.
                Toca ✏️ en cada uno y escoge el negocio (y si es compra de mercadería, tela, salario, etc.).
            </div>
            <div class="tarjeta">${htmlListaMovimientos(r.sinAsignar.movimientos)}</div>`;
    } else {
        const n = visibles.find(x => x.negocio.id === sel);
        cuerpo = htmlEstadoResultados(n) + `
            <div class="acciones-negocio">
                <button class="btn btn-accion" data-nuevo="venta">💰 Venta</button>
                <button class="btn btn-accion" data-nuevo="compra">📦 Compra</button>
                <button class="btn btn-accion" data-nuevo="gasto">🧾 Gasto</button>
                <button class="btn btn-accion" data-inventario="1">📋 Conteo</button>
            </div>
            <h3 class="seccion-titulo">Movimientos de ${nombreMes(estado.mes, estado.año)}</h3>
            <div class="tarjeta">${htmlListaMovimientos(n.movimientos)}</div>`;
    }

    contenedor.innerHTML = chips + cuerpo;

    contenedor.querySelectorAll('.chip-negocio').forEach(b => {
        b.addEventListener('click', () => {
            estado.negocioSeleccionado = b.dataset.id;
            renderNegocios(contenedor);
        });
    });
    contenedor.querySelectorAll('[data-nuevo]').forEach(b => {
        b.addEventListener('click', () => abrirFormularioMovimiento({ tipo: b.dataset.nuevo, ambito: sel }));
    });
    const binv = contenedor.querySelector('[data-inventario]');
    if (binv) binv.addEventListener('click', () => abrirFormularioInventario(sel));

    conectarListaMovimientos(contenedor);
}

function htmlEstadoResultados(n) {
    const neg = n.negocio;
    const esTaller = neg.tipo === 'taller';
    const filasGastos = Object.entries(n.gastosPorCategoria)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, monto]) => `<div class="fila detalle"><span>${esc(nombreCategoria('gasto', cat))}</span><span>${menos(monto)}</span></div>`)
        .join('');

    let detalleCosto = '';
    if (n.metodoCosto === 'conteo') {
        detalleCosto = `
            <div class="fila detalle"><span>Inventario al inicio</span><span>${dinero(n.invInicial)}</span></div>
            <div class="fila detalle"><span>＋ ${esTaller ? 'Tela y avíos comprados' : 'Mercadería comprada'}</span><span>${dinero(n.comprasNetas)}</span></div>
            <div class="fila detalle"><span>－ Inventario al cierre</span><span>${menos(n.invFinal)}</span></div>`;
    } else if (n.metodoCosto === 'estimado') {
        detalleCosto = `<div class="fila detalle"><span>Aproximado: ${100 - neg.margenEstimado}% de las ventas</span><span></span></div>`;
    } else {
        detalleCosto = `<div class="fila detalle"><span>Aproximado: tela y avíos comprados este mes</span><span></span></div>`;
    }

    const notaMetodo = n.metodoCosto === 'conteo'
        ? '<span class="chip verde">✓ Costo exacto (con conteo)</span>'
        : `<span class="chip gris">Costo aproximado</span>`;

    const faltaConteo = [];
    if (n.metodoCosto !== 'conteo') {
        if (n.invInicial === null) faltaConteo.push(`el del cierre del mes anterior`);
        if (n.invFinal === null) faltaConteo.push(`el de este mes`);
    }

    return `
        <div class="tarjeta">
            <div class="tarjeta-titulo-fila">
                <h3 class="tarjeta-titulo">${esTaller ? '🧵' : '🏪'} ${esc(neg.nombre)}</h3>
                ${notaMetodo}
            </div>
            <div class="cascada">
                <div class="fila"><span>${esTaller ? 'Pedidos entregados y cobrados' : 'Ventas'}</span><span>${dinero(n.ventasBrutas)}</span></div>
                ${n.ivaVentas ? `<div class="fila detalle"><span>－ IVA cobrado (es de Hacienda)</span><span>${menos(n.ivaVentas)}</span></div>
                <div class="fila subtotal"><span>＝ Ventas sin IVA</span><span>${dinero(n.ventasNetas)}</span></div>` : ''}

                <div class="fila"><span>－ ${esTaller ? 'Tela y avíos usados' : 'Costo de la mercadería vendida'}</span><span class="negativo">${menos(n.costoMateriales)}</span></div>
                ${detalleCosto}
                ${esTaller ? `<div class="fila"><span>－ Mano de obra a destajo</span><span class="negativo">${menos(n.destajo)}</span></div>` : ''}
                <div class="fila subtotal"><span>＝ ${esTaller ? 'Margen de producción' : 'Ganancia bruta'}</span><span class="${claseSigno(n.margenBruto)}">${dinero(n.margenBruto)}</span></div>

                <div class="fila"><span>－ Gastos del negocio</span><span class="negativo">${menos(n.totalOperativos)}</span></div>
                ${filasGastos}
                <div class="fila total"><span>＝ Utilidad</span><span class="${claseSigno(n.utilidad)}">${dinero(n.utilidad)}</span></div>
            </div>
            ${n.ventasNetas > 0 ? `<div class="pie-tarjeta">La utilidad es el <strong>${n.margenPorcentaje}%</strong> de las ventas.</div>` : ''}
        </div>

        ${n.metodoCosto === 'compras' && n.ventasNetas > 0 && n.comprasNetas === 0 ? `<div class="alerta alerta-amarilla">⚠️ Hay ventas pero no hay tela ni avíos registrados este mes, así que la utilidad sale más alta de lo real. Registra las compras de tela o haz el conteo de inventario.</div>` : ''}
        ${faltaConteo.length && n.cantidad > 0 ? `<div class="alerta alerta-gris">ℹ️ Para el costo exacto falta el conteo de inventario: ${faltaConteo.join(' y ')}. Usa el botón 📋 Conteo al cierre de cada mes.</div>` : ''}

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">📦 Inventario y caja</h3>
            <div class="cascada">
                <div class="fila"><span>${esTaller ? 'Tela y avíos comprados' : 'Mercadería comprada'} (sin IVA)</span><span>${dinero(n.comprasNetas)}</span></div>
                ${n.variacionInventario !== null ? `
                <div class="fila"><span>${n.variacionInventario >= 0 ? '📈 El inventario subió' : '📉 El inventario bajó'}</span>
                    <span class="${n.variacionInventario >= 0 ? 'positivo' : 'negativo'}">${dinero(Math.abs(n.variacionInventario))}</span></div>` : ''}
                ${neg.sujetoIVA ? `
                <div class="fila"><span>🧾 IVA cobrado − IVA de compras</span><span>${dinero(n.ivaPorPagar)}</span></div>
                ${n.pagosIva ? `<div class="fila detalle"><span>IVA pagado a Hacienda este mes</span><span>${dinero(n.pagosIva)}</span></div>` : ''}` : ''}
            </div>
            ${n.variacionInventario !== null && n.variacionInventario < 0 ? `<div class="pie-tarjeta negativo">Se repuso menos de lo que se vendió. Si pasa varios meses seguidos, el negocio se va quedando sin mercadería.</div>` : ''}
        </div>
    `;
}
