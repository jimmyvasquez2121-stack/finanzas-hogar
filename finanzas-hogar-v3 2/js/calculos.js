// ===== CÁLCULOS =====
// Orden correcto:
// Ventas → (quitar IVA) → costo de lo vendido → gastos del negocio → UTILIDAD
// Utilidad de todos los negocios → diezmo → gastos del hogar → RESULTADO FAMILIAR

function sumar(lista, campo = 'monto') {
    return redondear(lista.reduce((s, x) => s + (Number(x[campo]) || 0), 0));
}

function sumarNeto(lista) {
    // monto sin IVA
    return redondear(lista.reduce((s, x) => s + (Number(x.monto) || 0) - (Number(x.iva) || 0), 0));
}

function agruparPorCategoria(lista) {
    const grupos = {};
    lista.forEach(m => {
        grupos[m.categoria] = redondear((grupos[m.categoria] || 0) + Number(m.monto || 0));
    });
    return grupos;
}

// ===== ESTADO DE RESULTADOS DE UN NEGOCIO =====
function calcularNegocio(negocio, mes, año, movimientosMes) {
    const movs = movimientosMes.filter(m => m.ambito === negocio.id);
    const ventas = movs.filter(m => m.tipo === 'venta');
    const compras = movs.filter(m => m.tipo === 'compra');
    const gastos = movs.filter(m => m.tipo === 'gasto');

    // 1. Ventas
    const ventasBrutas = sumar(ventas);
    const ivaVentas = sumar(ventas, 'iva');
    const ventasNetas = redondear(ventasBrutas - ivaVentas);

    // 2. Compras de inventario (mercadería, tela, avíos) sin IVA
    const comprasNetas = sumarNeto(compras);
    const ivaCompras = sumar(compras, 'iva');
    const comprasPorCategoria = agruparPorCategoria(compras.map(c => ({ ...c, monto: c.monto - (c.iva || 0) })));

    // 3. Costo de lo vendido
    const ant = mesAnterior(mes, año);
    const invInicialReg = obtenerInventario(negocio.id, ant.mes, ant.año);
    const invFinalReg = obtenerInventario(negocio.id, mes, año);
    const invInicial = invInicialReg ? invInicialReg.monto : null;
    const invFinal = invFinalReg ? invFinalReg.monto : null;

    let costoMateriales;
    let metodoCosto;
    if (invInicial !== null && invFinal !== null) {
        costoMateriales = redondear(invInicial + comprasNetas - invFinal);
        metodoCosto = 'conteo';
    } else if (negocio.tipo === 'tienda') {
        const margen = Number(negocio.margenEstimado) || 0;
        costoMateriales = redondear(ventasNetas * (1 - margen / 100));
        metodoCosto = 'estimado';
    } else {
        costoMateriales = comprasNetas;
        metodoCosto = 'compras';
    }

    // Mano de obra directa (solo taller)
    const destajo = sumar(gastos.filter(g => g.categoria === 'destajo'));
    const costoVentas = redondear(costoMateriales + destajo);
    const margenBruto = redondear(ventasNetas - costoVentas);

    // 4. Gastos del negocio (operativos)
    const operativos = gastos.filter(g => g.categoria !== 'destajo' && !CATEGORIAS_SIN_EFECTO_UTILIDAD.includes(g.categoria));
    const gastosPorCategoria = agruparPorCategoria(operativos);
    const totalOperativos = sumar(operativos);

    // 5. Utilidad
    const utilidad = redondear(margenBruto - totalOperativos);

    // Extras
    const pagosIva = sumar(gastos.filter(g => g.categoria === 'pago_iva'));
    const ivaPorPagar = redondear(ivaVentas - ivaCompras);
    // Si compras más de lo que se vendió (al costo), el inventario crece; si no, baja
    let variacionInventario = null;
    if (metodoCosto === 'conteo') variacionInventario = redondear(invFinal - invInicial);
    else if (metodoCosto === 'estimado') variacionInventario = redondear(comprasNetas - costoMateriales);

    return {
        negocio,
        cantidad: movs.length,
        ventasBrutas, ivaVentas, ventasNetas,
        comprasNetas, ivaCompras, comprasPorCategoria,
        invInicial, invFinal, metodoCosto,
        costoMateriales, destajo, costoVentas, margenBruto,
        gastosPorCategoria, totalOperativos,
        utilidad,
        margenPorcentaje: ventasNetas > 0 ? redondear(utilidad / ventasNetas * 100) : 0,
        pagosIva, ivaPorPagar, variacionInventario,
        movimientos: movs
    };
}

// Movimientos de negocio que quedaron sin negocio asignado (datos viejos)
function calcularSinAsignar(movimientosMes) {
    const movs = movimientosMes.filter(m => !m.ambito && ['venta', 'compra', 'gasto'].includes(m.tipo));
    const ventas = sumar(movs.filter(m => m.tipo === 'venta'));
    const compras = sumar(movs.filter(m => m.tipo === 'compra'));
    const gastos = movs.filter(m => m.tipo === 'gasto' && !CATEGORIAS_SIN_EFECTO_UTILIDAD.includes(m.categoria));
    const totalGastos = sumar(gastos);
    return {
        cantidad: movs.length,
        ventas,
        compras,
        gastos: totalGastos,
        // Las ventas sin negocio se cuentan sin costo y las compras no afectan
        // la utilidad hasta asignarlas; los gastos sí restan.
        utilidad: redondear(ventas - totalGastos),
        movimientos: movs
    };
}

// ===== RESUMEN COMPLETO DEL MES =====
function calcularMes(mes, año) {
    const config = obtenerConfig();
    const movsMes = obtenerMovimientosDelMes(mes, año);

    const negocios = obtenerNegocios(true)
        .map(n => calcularNegocio(n, mes, año, movsMes))
        .filter(r => r.negocio.activo !== false || r.cantidad > 0);

    const sinAsignar = calcularSinAsignar(movsMes);

    const ventasTotales = redondear(negocios.reduce((s, r) => s + r.ventasNetas, 0) + sinAsignar.ventas);
    const utilidadNegocios = redondear(negocios.reduce((s, r) => s + r.utilidad, 0) + sinAsignar.utilidad);

    // Hogar
    const movsHogar = movsMes.filter(m => m.ambito === 'hogar');
    const ingresosHogar = movsHogar.filter(m => m.tipo === 'ingresoHogar');
    const gastosHogar = movsHogar.filter(m => m.tipo === 'gastoHogar');
    const otrosIngresos = sumar(ingresosHogar);
    const totalGastosHogar = sumar(gastosHogar);

    const pctDiezmo = Number(config.porcentajeDiezmo) || 0;
    const baseDiezmo = redondear(Math.max(0, utilidadNegocios) + (config.diezmoIncluyeOtrosIngresos ? otrosIngresos : 0));
    const diezmo = redondear(baseDiezmo * pctDiezmo / 100);

    const disponibleFamilia = redondear(utilidadNegocios + otrosIngresos - diezmo);
    const resultado = redondear(disponibleFamilia - totalGastosHogar);

    const pctReserva = Number(config.porcentajeReserva) || 0;
    const reservaSugerida = resultado > 0
        ? redondear(Math.min(resultado, Math.max(0, disponibleFamilia) * pctReserva / 100))
        : 0;

    const variacionInventario = redondear(negocios.reduce((s, r) => s + (r.variacionInventario || 0), 0));
    const ivaPorPagar = redondear(negocios.reduce((s, r) => s + (r.negocio.sujetoIVA ? r.ivaPorPagar : 0), 0));

    return {
        mes, año,
        negocios,
        sinAsignar,
        ventasTotales,
        utilidadNegocios,
        otrosIngresos,
        pctDiezmo, baseDiezmo, diezmo,
        disponibleFamilia,
        gastosHogarPorCategoria: agruparPorCategoria(gastosHogar),
        totalGastosHogar,
        resultado,
        reservaSugerida,
        variacionInventario,
        ivaPorPagar,
        movimientosHogar: movsHogar,
        cantidadMovimientos: movsMes.length
    };
}

function calcularHistorial(mesFinal, añoFinal, meses = 6) {
    const lista = [];
    let m = mesFinal, a = añoFinal;
    for (let i = 0; i < meses; i++) {
        lista.unshift(calcularMes(m, a));
        const ant = mesAnterior(m, a);
        m = ant.mes; a = ant.año;
    }
    return lista;
}

// ===== NOMBRES DE CATEGORÍAS =====
function nombreCategoria(tipo, categoria) {
    if (tipo === 'venta') return '💰 Venta';
    let listas = [];
    if (tipo === 'compra') listas = [...CATEGORIAS.compra.tienda, ...CATEGORIAS.compra.taller];
    else if (tipo === 'gasto') listas = [...CATEGORIAS.gasto.taller, ...CATEGORIAS.gasto.comun];
    else if (tipo === 'gastoHogar') listas = CATEGORIAS.gastoHogar;
    else if (tipo === 'ingresoHogar') listas = CATEGORIAS.ingresoHogar;
    const c = listas.find(x => x.id === categoria);
    return c ? c.nombre : (categoria || '—');
}

function categoriasPara(tipo, tipoNegocio) {
    if (tipo === 'compra') return CATEGORIAS.compra[tipoNegocio] || CATEGORIAS.compra.tienda;
    if (tipo === 'gasto') return tipoNegocio === 'taller'
        ? [...CATEGORIAS.gasto.taller, ...CATEGORIAS.gasto.comun]
        : CATEGORIAS.gasto.comun;
    if (tipo === 'gastoHogar') return CATEGORIAS.gastoHogar;
    if (tipo === 'ingresoHogar') return CATEGORIAS.ingresoHogar;
    return [];
}
