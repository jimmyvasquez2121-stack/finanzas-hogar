// ===== ALMACENAMIENTO (v3) =====
// Guarda todo en localStorage y avisa a Firebase (si está disponible).
// Estructura:
// {
//   version: 3,
//   config: { porcentajeDiezmo, diezmoIncluyeOtrosIngresos, porcentajeReserva,
//             negocios:[{id,nombre,tipo:'tienda'|'taller',margenEstimado,sujetoIVA,activo}],
//             cuentas:[{id,nombre}], actualizado },
//   movimientos: [{ id, fecha:'YYYY-MM-DD', ambito: negocioId | 'hogar' | '',
//                   tipo:'venta'|'compra'|'gasto'|'gastoHogar'|'ingresoHogar',
//                   categoria, monto, iva, descripcion, cuenta, actualizado, eliminado }],
//   inventarios: [{ id, negocio, mes:'YYYY-MM', monto, nota, actualizado, eliminado }]
//   (inventario = valor de lo que queda al CIERRE de ese mes)
// }

const CLAVE_DATOS = 'finanzas_v3';
const CLAVE_DATOS_V2 = 'almacenamiento';

// ===== CATEGORÍAS =====
const CATEGORIAS = {
    compra: {
        tienda: [
            { id: 'mercaderia', nombre: '📦 Mercadería para vender' }
        ],
        taller: [
            { id: 'tela', nombre: '🧵 Tela' },
            { id: 'avios', nombre: '🪡 Avíos (hilo, botones, zipper, etiquetas)' }
        ]
    },
    gasto: {
        taller: [
            { id: 'destajo', nombre: '✂️ Mano de obra a destajo' }
        ],
        comun: [
            { id: 'salarios', nombre: '💼 Salarios fijos' },
            { id: 'renta', nombre: '🏢 Alquiler' },
            { id: 'electricidad', nombre: '💡 Energía eléctrica' },
            { id: 'agua', nombre: '💧 Agua' },
            { id: 'internet', nombre: '🌐 Internet / teléfono' },
            { id: 'transporte', nombre: '🚚 Transporte / combustible' },
            { id: 'mantenimiento', nombre: '🔧 Mantenimiento / repuestos' },
            { id: 'empaque', nombre: '🛍️ Bolsas / empaque' },
            { id: 'impuestos', nombre: '🏛️ Pago a cuenta / renta / otros impuestos' },
            { id: 'pago_iva', nombre: '🧾 Pago de IVA a Hacienda (no es gasto)' },
            { id: 'otros', nombre: '📌 Otros gastos del negocio' }
        ]
    },
    gastoHogar: [
        { id: 'alimentacion', nombre: '🛒 Alimentación' },
        { id: 'servicios', nombre: '💡 Servicios de la casa' },
        { id: 'vivienda', nombre: '🏠 Vivienda (alquiler / cuota)' },
        { id: 'educacion', nombre: '🎒 Educación' },
        { id: 'transporte', nombre: '🚗 Transporte' },
        { id: 'salud', nombre: '🩺 Salud' },
        { id: 'ropa', nombre: '👕 Ropa y personal' },
        { id: 'deudas', nombre: '💳 Cuotas de deudas / tarjetas' },
        { id: 'ofrendas', nombre: '🙏 Ofrendas (aparte del diezmo)' },
        { id: 'familiar', nombre: '👨‍👩‍👧 Gastos familiares (general)' },
        { id: 'otros', nombre: '📌 Otros' }
    ],
    ingresoHogar: [
        { id: 'salario', nombre: '💵 Salario / sueldo' },
        { id: 'remesa', nombre: '✈️ Remesa' },
        { id: 'otros', nombre: '📌 Otro ingreso' }
    ]
};

// Gastos del negocio que NO restan utilidad (solo salida de caja)
const CATEGORIAS_SIN_EFECTO_UTILIDAD = ['pago_iva'];

const CONFIG_INICIAL = {
    porcentajeDiezmo: 10,
    diezmoIncluyeOtrosIngresos: true,
    porcentajeReserva: 10,
    pinAdmin: '1234',
    negocios: [
        { id: 'empresa_1', nombre: 'Taller de Costura', tipo: 'taller', margenEstimado: 30, sujetoIVA: true, activo: true },
        { id: 'empresa_2', nombre: 'Tienda 1', tipo: 'tienda', margenEstimado: 22, sujetoIVA: false, activo: true },
        { id: 'empresa_3', nombre: 'Tienda 2', tipo: 'tienda', margenEstimado: 22, sujetoIVA: false, activo: true },
        { id: 'empresa_4', nombre: 'Bazar de Ropa', tipo: 'tienda', margenEstimado: 22, sujetoIVA: true, activo: true }
    ],
    cuentas: [
        { id: 'tarjeta_1', nombre: 'Tarjeta Crédito 1' },
        { id: 'tarjeta_2', nombre: 'Tarjeta Débito' },
        { id: 'efectivo', nombre: 'Efectivo' }
    ],
    actualizado: 0
};

// ===== UTILIDADES =====
function redondear(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
}

function nuevoId(prefijo) {
    return prefijo + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

// Fecha local de hoy (evita el desfase de zona horaria de toISOString)
function hoyLocal() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
}

function claveMes(mes, año) {
    return `${año}-${String(mes).padStart(2, '0')}`;
}

function mesAnterior(mes, año) {
    return mes === 1 ? { mes: 12, año: año - 1 } : { mes: mes - 1, año };
}

function copiaLimpia(obj) {
    // Quita "undefined" (Firebase no los acepta)
    return JSON.parse(JSON.stringify(obj));
}

function aLista(valor) {
    if (!valor) return [];
    return Array.isArray(valor) ? valor.filter(Boolean) : Object.values(valor).filter(Boolean);
}

// ===== LECTURA / ESCRITURA BASE =====
function obtenerDatos() {
    try {
        const crudo = localStorage.getItem(CLAVE_DATOS);
        if (crudo) {
            const datos = JSON.parse(crudo);
            return normalizarDatos(datos);
        }
    } catch (e) {
        console.error('❌ Error leyendo datos:', e);
    }
    return normalizarDatos({});
}

function normalizarDatos(datos) {
    const config = Object.assign({}, copiaLimpia(CONFIG_INICIAL), datos.config || {});
    config.negocios = aLista(config.negocios);
    config.cuentas = aLista(config.cuentas);
    return {
        version: 3,
        config,
        movimientos: aLista(datos.movimientos),
        inventarios: aLista(datos.inventarios),
        aguinaldos: aLista(datos.aguinaldos)
    };
}

// Guarda sin avisar a Firebase (lo usa también la sincronización)
function guardarDatosLocal(datos) {
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
}

function avisarCambio() {
    window.dispatchEvent(new Event('datos-actualizados'));
}

// ===== INICIALIZAR + MIGRAR DESDE v2 =====
function inicializarAlmacenamiento() {
    if (localStorage.getItem(CLAVE_DATOS)) return;

    const datos = normalizarDatos({});
    const crudoV2 = localStorage.getItem(CLAVE_DATOS_V2);

    if (crudoV2) {
        try {
            migrarDesdeV2(JSON.parse(crudoV2), datos);
            console.log('✅ Datos migrados desde la versión anterior');
        } catch (e) {
            console.error('❌ Error migrando datos v2:', e);
        }
    }

    guardarDatosLocal(datos);
}

function migrarDesdeV2(v2, datos) {
    // Fecha de cambio "antigua" a propósito: cualquier edición posterior
    // (por ejemplo, asignar el negocio en otro teléfono) siempre gana.
    const ahora = 1;
    const cfg = v2.config || {};

    // Negocios: conservar los que ya tenían (mismos IDs)
    const empresas = aLista(cfg.empresas);
    if (empresas.length > 0) {
        datos.config.negocios = empresas.map(e => {
            const esTaller = /taller|costura|confecci/i.test(e.nombre || '');
            return {
                id: e.id,
                nombre: e.nombre,
                tipo: esTaller ? 'taller' : 'tienda',
                margenEstimado: esTaller ? 30 : (cfg.porcentajeGanancia || 22),
                sujetoIVA: !!e.sujetos_impuestos,
                activo: true
            };
        });
    }

    // Cuentas (antes "tarjetas")
    const tarjetas = aLista(cfg.tarjetas);
    if (tarjetas.length > 0) {
        datos.config.cuentas = tarjetas.map(t => ({ id: t.id, nombre: t.nombre }));
        if (!datos.config.cuentas.some(c => c.id === 'efectivo')) {
            datos.config.cuentas.push({ id: 'efectivo', nombre: 'Efectivo' });
        }
    }
    if (cfg.porcentajeDiezmo !== undefined) {
        datos.config.porcentajeDiezmo = Number(cfg.porcentajeDiezmo);
    }

    // Ingresos → ventas del negocio
    aLista(v2.ingresos).forEach(i => {
        datos.movimientos.push({
            id: i.id || nuevoId('mov'),
            fecha: i.fecha || hoyLocal(),
            ambito: i.empresa || '',
            tipo: 'venta',
            categoria: 'venta',
            monto: redondear(i.monto),
            iva: 0,
            descripcion: i.descripcion || 'Venta',
            cuenta: '',
            migrado: true,
            actualizado: ahora
        });
    });

    // Gastos → según su tipo. Los gastos viejos no tenían negocio:
    // quedan "sin asignar" para que el usuario los asigne.
    const mapaGastos = {
        reinversion: { tipo: 'compra', categoria: 'mercaderia' },
        nomina: { tipo: 'gasto', categoria: 'salarios' },
        electricidad: { tipo: 'gasto', categoria: 'electricidad' },
        internet: { tipo: 'gasto', categoria: 'internet' },
        renta: { tipo: 'gasto', categoria: 'renta' },
        agua: { tipo: 'gasto', categoria: 'agua' },
        familiar: { tipo: 'gastoHogar', categoria: 'familiar' }
    };

    aLista(v2.gastos).forEach(g => {
        const destino = mapaGastos[g.tipo] || { tipo: 'gasto', categoria: 'otros' };
        const esHogar = destino.tipo === 'gastoHogar';
        datos.movimientos.push({
            id: g.id || nuevoId('mov'),
            fecha: g.fecha || hoyLocal(),
            ambito: esHogar ? 'hogar' : '',
            tipo: destino.tipo,
            categoria: destino.categoria,
            monto: redondear(g.monto),
            iva: 0,
            descripcion: [g.descripcion, g.notas].filter(Boolean).join(' — ') || 'Gasto',
            cuenta: g.tarjeta || '',
            migrado: true,
            actualizado: ahora
        });
    });

    datos.config.actualizado = ahora;
}

// ===== CONFIG =====
function obtenerConfig() {
    return obtenerDatos().config;
}

function actualizarConfig(cambios) {
    const datos = obtenerDatos();
    datos.config = Object.assign({}, datos.config, cambios, { actualizado: Date.now() });
    guardarDatosLocal(datos);
    if (window.Sync) Sync.subirConfig(datos.config);
    avisarCambio();
}

function obtenerNegocios(incluirInactivos = false) {
    const negocios = obtenerConfig().negocios;
    return incluirInactivos ? negocios : negocios.filter(n => n.activo !== false);
}

function obtenerNegocio(id) {
    return obtenerConfig().negocios.find(n => n.id === id) || null;
}

function obtenerCuentas() {
    return obtenerConfig().cuentas;
}

// ===== MOVIMIENTOS =====
function obtenerMovimientos() {
    return obtenerDatos().movimientos.filter(m => !m.eliminado);
}

function obtenerMovimiento(id) {
    return obtenerMovimientos().find(m => m.id === id) || null;
}

function obtenerMovimientosDelMes(mes, año) {
    const clave = claveMes(mes, año);
    return obtenerMovimientos().filter(m => (m.fecha || '').slice(0, 7) === clave);
}

function validarMovimiento(m) {
    const errores = [];
    if (!m.fecha) errores.push('Falta la fecha');
    if (!(Number(m.monto) > 0)) errores.push('El monto debe ser mayor a 0');
    if (!m.tipo) errores.push('Falta el tipo de movimiento');
    if (['venta', 'compra', 'gasto'].includes(m.tipo) && !m.ambito) errores.push('Selecciona el negocio');
    if (m.tipo !== 'venta' && !m.categoria) errores.push('Selecciona la categoría');
    if (Number(m.iva) < 0 || Number(m.iva) >= Number(m.monto)) errores.push('El IVA no es válido');
    return errores;
}

function guardarMovimiento(mov) {
    const errores = validarMovimiento(mov);
    if (errores.length) return { exito: false, errores };

    const datos = obtenerDatos();
    const item = copiaLimpia({
        id: mov.id || nuevoId('mov'),
        fecha: mov.fecha,
        ambito: mov.ambito,
        tipo: mov.tipo,
        categoria: mov.tipo === 'venta' ? 'venta' : mov.categoria,
        monto: redondear(mov.monto),
        iva: redondear(mov.iva || 0),
        descripcion: (mov.descripcion || '').trim(),
        cuenta: mov.cuenta || '',
        actualizado: Date.now()
    });

    const i = datos.movimientos.findIndex(m => m.id === item.id);
    if (i >= 0) datos.movimientos[i] = item; else datos.movimientos.push(item);

    guardarDatosLocal(datos);
    if (window.Sync) Sync.subir('movimientos', item);
    avisarCambio();
    return { exito: true, item };
}

function eliminarMovimiento(id) {
    const datos = obtenerDatos();
    const i = datos.movimientos.findIndex(m => m.id === id);
    if (i < 0) return;
    // Se marca como eliminado (para que el otro teléfono también lo borre)
    datos.movimientos[i] = { id, eliminado: true, actualizado: Date.now() };
    guardarDatosLocal(datos);
    if (window.Sync) Sync.subir('movimientos', datos.movimientos[i]);
    avisarCambio();
}

// ===== INVENTARIOS (conteo al cierre de mes) =====
function obtenerInventarios() {
    return obtenerDatos().inventarios.filter(x => !x.eliminado);
}

function obtenerInventario(negocioId, mes, año) {
    const clave = claveMes(mes, año);
    return obtenerInventarios().find(x => x.negocio === negocioId && x.mes === clave) || null;
}

function guardarInventario(negocioId, mes, año, monto, nota) {
    if (!(Number(monto) >= 0) || monto === '' || monto === null) {
        return { exito: false, errores: ['Escribe el valor del inventario (puede ser 0)'] };
    }
    const datos = obtenerDatos();
    const clave = claveMes(mes, año);
    const existente = datos.inventarios.find(x => x.negocio === negocioId && x.mes === clave && !x.eliminado);
    const item = copiaLimpia({
        id: existente ? existente.id : nuevoId('inv'),
        negocio: negocioId,
        mes: clave,
        monto: redondear(monto),
        nota: (nota || '').trim(),
        actualizado: Date.now()
    });
    const i = datos.inventarios.findIndex(x => x.id === item.id);
    if (i >= 0) datos.inventarios[i] = item; else datos.inventarios.push(item);

    guardarDatosLocal(datos);
    if (window.Sync) Sync.subir('inventarios', item);
    avisarCambio();
    return { exito: true, item };
}

function eliminarInventario(id) {
    const datos = obtenerDatos();
    const i = datos.inventarios.findIndex(x => x.id === id);
    if (i < 0) return;
    datos.inventarios[i] = { id, eliminado: true, actualizado: Date.now() };
    guardarDatosLocal(datos);
    if (window.Sync) Sync.subir('inventarios', datos.inventarios[i]);
    avisarCambio();
}

// ===== RESPALDO =====
function exportarDatos() {
    const datos = obtenerDatos();
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finanzas_respaldo_${hoyLocal()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Importa un respaldo y lo COMBINA con lo que ya hay (no borra nada)
function importarDatos(texto) {
    let entrada;
    try {
        entrada = JSON.parse(texto);
    } catch (e) {
        return { exito: false, error: 'El archivo no es un respaldo válido' };
    }

    // Si es un respaldo de la versión anterior, convertirlo primero
    if (!entrada.version && (entrada.ingresos || entrada.gastos)) {
        const temporal = normalizarDatos({});
        migrarDesdeV2(entrada, temporal);
        entrada = temporal;
    }

    const datos = obtenerDatos();
    let agregados = 0;

    ['movimientos', 'inventarios', 'aguinaldos'].forEach(coleccion => {
        const mapa = new Map(datos[coleccion].map(x => [x.id, x]));
        aLista(entrada[coleccion]).forEach(x => {
            const actual = mapa.get(x.id);
            if (!actual) agregados++;
            if (!actual || (x.actualizado || 0) > (actual.actualizado || 0)) mapa.set(x.id, x);
        });
        datos[coleccion] = Array.from(mapa.values());
    });

    // Negocios que vengan en el respaldo y no existan aquí
    aLista(entrada.config && entrada.config.negocios).forEach(n => {
        if (!datos.config.negocios.some(x => x.id === n.id)) datos.config.negocios.push(n);
    });
    datos.config.actualizado = Date.now();

    guardarDatosLocal(datos);
    if (window.Sync) Sync.subirTodo();
    avisarCambio();
    return { exito: true, agregados };
}

// Trae los datos que la versión anterior guardó en la nube (carpeta "finanzas").
// Solo AGREGA lo que falta; nunca cambia lo que ya existe aquí
// (así no se pierden los negocios que ya asignaste).
function agregarFaltantesDesdeV2(v2) {
    if (!v2 || (!v2.ingresos && !v2.gastos)) return 0;
    const temporal = normalizarDatos({});
    migrarDesdeV2({ config: v2.config || {}, ingresos: aLista(v2.ingresos), gastos: aLista(v2.gastos) }, temporal);

    const datos = obtenerDatos();
    const existentes = new Set(datos.movimientos.map(m => m.id));
    const nuevos = temporal.movimientos.filter(m => !existentes.has(m.id));
    if (nuevos.length === 0) return 0;

    datos.movimientos.push(...nuevos);
    // Si este teléfono no tenía negocios propios aún, usar los de la versión anterior
    if (!datos.config.actualizado && temporal.config.negocios.length) {
        datos.config.negocios = temporal.config.negocios;
        datos.config.cuentas = temporal.config.cuentas;
        datos.config.porcentajeDiezmo = temporal.config.porcentajeDiezmo;
        datos.config.actualizado = 1;
    }
    guardarDatosLocal(datos);
    if (window.Sync) {
        nuevos.forEach(m => Sync.subir('movimientos', m));
        Sync.subirConfig(datos.config);
    }
    avisarCambio();
    return nuevos.length;
}

function limpiarTodo() {
    localStorage.removeItem(CLAVE_DATOS);
    // Evita que se vuelvan a migrar los datos viejos
    localStorage.removeItem(CLAVE_DATOS_V2);
    inicializarAlmacenamiento();
    avisarCambio();
}
