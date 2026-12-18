// ===== PANTALLA: HOGAR =====

function renderHogar(contenedor) {
    const r = calcularMes(estado.mes, estado.año);
    const positivo = r.resultado >= 0;

    contenedor.innerHTML = `
        <div class="tarjeta">
            <h3 class="tarjeta-titulo">🏠 Hogar · ${nombreMes(estado.mes, estado.año)}</h3>
            <div class="cascada">
                <div class="fila"><span>Utilidad de los negocios</span><span class="${claseSigno(r.utilidadNegocios)}">${dinero(r.utilidadNegocios)}</span></div>
                ${r.negocios.filter(n => n.cantidad > 0).map(n => `
                    <div class="fila detalle"><span>${esc(n.negocio.nombre)}</span><span>${dinero(n.utilidad)}</span></div>`).join('')}
                ${r.sinAsignar.cantidad > 0 ? `<div class="fila detalle"><span>⚠️ Sin asignar</span><span>${dinero(r.sinAsignar.utilidad)}</span></div>` : ''}
                <div class="fila"><span>＋ Otros ingresos</span><span>${dinero(r.otrosIngresos)}</span></div>
                <div class="fila"><span>－ Diezmo (${r.pctDiezmo}% de ${dinero(r.baseDiezmo)})</span><span class="negativo">${menos(r.diezmo)}</span></div>
                <div class="fila subtotal"><span>＝ Disponible para la familia</span><span class="${claseSigno(r.disponibleFamilia)}">${dinero(r.disponibleFamilia)}</span></div>
                <div class="fila"><span>－ Gastos del hogar</span><span class="negativo">${menos(r.totalGastosHogar)}</span></div>
                <div class="fila total"><span>＝ ${positivo ? 'Sobrante' : 'Faltante'}</span><span class="${claseSigno(r.resultado)}">${dinero(r.resultado)}</span></div>
            </div>
            ${!positivo ? `<div class="pie-tarjeta negativo">Para equilibrar, los gastos del hogar deberían quedar en unos ${dinero(Math.max(0, r.disponibleFamilia))} al mes, o hay que aumentar la utilidad de los negocios.</div>` : ''}
        </div>

        <div class="acciones-negocio dos">
            <button class="btn btn-accion" data-nuevo="gastoHogar">🏠 Gasto del hogar</button>
            <button class="btn btn-accion" data-nuevo="ingresoHogar">💵 Otro ingreso</button>
        </div>

        <button class="btn btn-secundario" id="ir-aguinaldos" style="margin-bottom:0.9rem">🎁 Aguinaldos del personal</button>

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">¿En qué se fue?</h3>
            ${htmlBarrasCategorias(r.gastosHogarPorCategoria, 'gastoHogar', r.totalGastosHogar)}
        </div>

        <h3 class="seccion-titulo">Movimientos del hogar</h3>
        <div class="tarjeta">${htmlListaMovimientos(r.movimientosHogar, { vacio: 'No hay gastos del hogar este mes' })}</div>
    `;

    contenedor.querySelectorAll('[data-nuevo]').forEach(b => {
        b.addEventListener('click', () => abrirFormularioMovimiento({ tipo: b.dataset.nuevo, ambito: 'hogar' }));
    });
    conectarListaMovimientos(contenedor);
    const ia = contenedor.querySelector('#ir-aguinaldos');
    if (ia) ia.addEventListener('click', () => cambiarTab('aguinaldos'));
}
