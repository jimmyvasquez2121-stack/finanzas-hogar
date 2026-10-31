// ===== RESUMEN (DASHBOARD) =====

function renderResumen(contenedor) {
    const r = calcularMes(estado.mes, estado.año);

    if (r.cantidadMovimientos === 0) {
        contenedor.innerHTML = `
            <div class="vacio grande">
                <div class="vacio-icono">📭</div>
                <p>No hay movimientos en ${nombreMes(estado.mes, estado.año)}.</p>
                <button class="btn btn-primario" onclick="abrirSelectorRegistro()">➕ Registrar el primero</button>
            </div>`;
        return;
    }

    const positivo = r.resultado >= 0;
    const alertas = [];

    if (r.sinAsignar.cantidad > 0) {
        alertas.push(`<div class="alerta alerta-amarilla clicable" data-ir="sin-asignar">
            ⚠️ <strong>${r.sinAsignar.cantidad} movimientos sin negocio</strong> (vienen de la versión anterior).
            Toca aquí para asignarlos: hasta entonces la utilidad no es exacta.</div>`);
    }
    if (r.utilidadNegocios + r.otrosIngresos - r.diezmo < r.totalGastosHogar) {
        alertas.push(`<div class="alerta alerta-roja">
            🔴 Los gastos del hogar (${dinero(r.totalGastosHogar)}) son mayores que lo que dejaron los negocios
            después del diezmo (${dinero(r.disponibleFamilia)}). La diferencia sale del capital de los negocios.</div>`);
    }
    if (r.variacionInventario < 0) {
        alertas.push(`<div class="alerta alerta-amarilla">
            📉 El inventario bajó unos <strong>${dinero(Math.abs(r.variacionInventario))}</strong> este mes:
            se repuso menos mercadería de la que se vendió.</div>`);
    }
    if (r.ivaPorPagar > 0) {
        alertas.push(`<div class="alerta alerta-azul">
            🧾 IVA estimado por pagar a Hacienda: <strong>${dinero(r.ivaPorPagar)}</strong> (no es dinero tuyo).</div>`);
    }
    if (r.reservaSugerida > 0) {
        alertas.push(`<div class="alerta alerta-verde">
            💚 Sobró dinero. Sugerencia: aparta <strong>${dinero(r.reservaSugerida)}</strong> para la reserva del negocio.</div>`);
    }
    const estimados = r.negocios.filter(n => n.cantidad > 0 && n.metodoCosto !== 'conteo');
    if (estimados.length > 0) {
        alertas.push(`<div class="alerta alerta-gris">
            ℹ️ El costo de ${estimados.map(n => esc(n.negocio.nombre)).join(', ')} es aproximado.
            Registra el conteo de inventario al cierre de cada mes para que sea exacto.</div>`);
    }

    contenedor.innerHTML = `
        <div class="tarjeta-resultado ${positivo ? 'bien' : 'mal'}">
            <div class="tr-label">Resultado familiar del mes</div>
            <div class="tr-valor">${dinero(r.resultado)}</div>
            <div class="tr-texto">${positivo
                ? 'Lo que dejaron los negocios alcanzó para el diezmo y los gastos del hogar.'
                : `La familia gastó ${dinero(Math.abs(r.resultado))} más de lo que dejaron los negocios.`}</div>
        </div>

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">¿Cómo se calcula?</h3>
            <div class="cascada">
                <div class="fila"><span>🏪 Utilidad de los negocios</span><span class="${claseSigno(r.utilidadNegocios)}">${dinero(r.utilidadNegocios)}</span></div>
                ${r.otrosIngresos ? `<div class="fila"><span>＋ Otros ingresos del hogar</span><span>${dinero(r.otrosIngresos)}</span></div>` : ''}
                <div class="fila"><span>－ Diezmo (${r.pctDiezmo}%)</span><span class="negativo">${menos(r.diezmo)}</span></div>
                <div class="fila subtotal"><span>＝ Disponible para la familia</span><span class="${claseSigno(r.disponibleFamilia)}">${dinero(r.disponibleFamilia)}</span></div>
                <div class="fila"><span>－ Gastos del hogar</span><span class="negativo">${menos(r.totalGastosHogar)}</span></div>
                <div class="fila total"><span>＝ Resultado</span><span class="${claseSigno(r.resultado)}">${dinero(r.resultado)}</span></div>
            </div>
        </div>

        ${alertas.join('')}

        <h3 class="seccion-titulo">Negocios</h3>
        <div class="grid-negocios">
            ${r.negocios.filter(n => n.cantidad > 0 || n.negocio.activo !== false).map(n => `
                <div class="tarjeta-negocio clicable" data-negocio="${esc(n.negocio.id)}">
                    <div class="tn-nombre">${n.negocio.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.negocio.nombre)}</div>
                    <div class="tn-fila"><span>Ventas</span><span>${dinero(n.ventasNetas)}</span></div>
                    <div class="tn-fila"><span>Utilidad</span><strong class="${claseSigno(n.utilidad)}">${dinero(n.utilidad)}</strong></div>
                    <div class="tn-pie">
                        ${n.ventasNetas > 0 ? `<span class="chip">${n.margenPorcentaje}% de las ventas</span>` : '<span class="chip gris">Sin ventas</span>'}
                        ${n.cantidad > 0 ? `<span class="chip ${n.metodoCosto === 'conteo' ? 'verde' : 'gris'}">${n.metodoCosto === 'conteo' ? '✓ Con conteo' : 'Aproximado'}</span>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">🏠 Gastos del hogar</h3>
            ${htmlBarrasCategorias(r.gastosHogarPorCategoria, 'gastoHogar', r.totalGastosHogar)}
        </div>
    `;

    contenedor.querySelectorAll('[data-negocio]').forEach(el => {
        el.addEventListener('click', () => {
            estado.negocioSeleccionado = el.dataset.negocio;
            cambiarTab('negocios');
        });
    });
    const sa = contenedor.querySelector('[data-ir="sin-asignar"]');
    if (sa) sa.addEventListener('click', () => {
        estado.negocioSeleccionado = 'sin-asignar';
        cambiarTab('negocios');
    });
}

// Barras horizontales por categoría
function htmlBarrasCategorias(grupos, tipo, total) {
    const filas = Object.entries(grupos).sort((a, b) => b[1] - a[1]);
    if (filas.length === 0) return '<div class="vacio">Sin gastos registrados</div>';
    return `<div class="barras">${filas.map(([cat, monto]) => {
        const pct = total > 0 ? Math.round(monto / total * 100) : 0;
        return `
            <div class="barra-fila">
                <div class="barra-texto"><span>${esc(nombreCategoria(tipo, cat))}</span><span>${dinero(monto)} · ${pct}%</span></div>
                <div class="barra-fondo"><div class="barra-relleno" style="width:${pct}%"></div></div>
            </div>`;
    }).join('')}</div>`;
}
