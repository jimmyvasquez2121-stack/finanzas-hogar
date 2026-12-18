// ===== PANTALLA: HISTORIAL (6 meses) =====

function renderHistorial(contenedor) {
    const meses = calcularHistorial(estado.mes, estado.año, 6);
    const conDatos = meses.filter(m => m.cantidadMovimientos > 0);
    const maxAbs = Math.max(1, ...meses.map(m => Math.abs(m.resultado)));

    contenedor.innerHTML = `
        <div class="tarjeta">
            <h3 class="tarjeta-titulo">📈 Resultado familiar · últimos 6 meses</h3>
            <div class="barras-meses">
                ${meses.map(m => {
                    const alto = Math.round(Math.abs(m.resultado) / maxAbs * 100);
                    return `
                    <div class="bm-col">
                        <div class="bm-area">
                            <div class="bm-mitad arriba">${m.resultado > 0 ? `<div class="bm-barra positivo-bg" style="height:${alto}%"></div>` : ''}</div>
                            <div class="bm-mitad abajo">${m.resultado < 0 ? `<div class="bm-barra negativo-bg" style="height:${alto}%"></div>` : ''}</div>
                        </div>
                        <div class="bm-etiqueta">${NOMBRES_MES[m.mes - 1].slice(0, 3)}</div>
                    </div>`;
                }).join('')}
            </div>
            <div class="leyenda"><span class="punto positivo-bg"></span> Sobrante <span class="punto negativo-bg"></span> Faltante</div>
        </div>

        ${conDatos.length === 0 ? '<div class="vacio">Todavía no hay meses con datos.</div>' : `
        <div class="tarjeta sin-relleno">
            <div class="tabla-scroll">
                <table class="tabla">
                    <thead>
                        <tr><th>Mes</th><th>Ventas</th><th>Utilidad negocios</th><th>Diezmo</th><th>Gastos hogar</th><th>Resultado</th></tr>
                    </thead>
                    <tbody>
                        ${meses.map(m => `
                            <tr class="${m.cantidadMovimientos === 0 ? 'apagada' : ''}">
                                <td><strong>${NOMBRES_MES[m.mes - 1].slice(0, 3)} ${String(m.año).slice(2)}</strong></td>
                                <td>${dinero(m.ventasTotales)}</td>
                                <td class="${claseSigno(m.utilidadNegocios)}">${dinero(m.utilidadNegocios)}</td>
                                <td>${dinero(m.diezmo)}</td>
                                <td>${dinero(m.totalGastosHogar)}</td>
                                <td class="${claseSigno(m.resultado)}"><strong>${dinero(m.resultado)}</strong></td>
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <h3 class="seccion-titulo">Utilidad por negocio</h3>
        <div class="tarjeta sin-relleno">
            <div class="tabla-scroll">
                <table class="tabla">
                    <thead>
                        <tr><th>Negocio</th>${meses.map(m => `<th>${NOMBRES_MES[m.mes - 1].slice(0, 3)}</th>`).join('')}</tr>
                    </thead>
                    <tbody>
                        ${obtenerNegocios(true).map(neg => `
                            <tr>
                                <td><strong>${esc(neg.nombre)}</strong></td>
                                ${meses.map(m => {
                                    const n = m.negocios.find(x => x.negocio.id === neg.id);
                                    return n && n.cantidad > 0
                                        ? `<td class="${claseSigno(n.utilidad)}">${dinero(n.utilidad)}</td>`
                                        : '<td class="apagada">—</td>';
                                }).join('')}
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>`}
    `;
}
