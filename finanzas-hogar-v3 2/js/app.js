// ===== APP PRINCIPAL =====

const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
    'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const estado = {
    mes: new Date().getMonth() + 1,
    año: new Date().getFullYear(),
    tab: 'resumen',
    negocioSeleccionado: null
};

// ===== AYUDANTES DE FORMATO =====
function dinero(n) {
    const v = Number(n) || 0;
    const signo = v < 0 ? '-' : '';
    return signo + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Para montos que se restan: "-$100.00" (o "$0.00" si no hay nada)
function menos(n) {
    const v = Number(n) || 0;
    if (v === 0) return '$0.00';
    return v > 0 ? '-' + dinero(v) : '+' + dinero(Math.abs(v));
}

function esc(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function nombreMes(mes, año) {
    return `${NOMBRES_MES[mes - 1]} ${año}`;
}

function fechaCorta(fecha) {
    if (!fecha) return '';
    const [a, m, d] = fecha.split('-');
    return `${d}/${m}/${a}`;
}

function claseSigno(n) {
    return n < 0 ? 'negativo' : 'positivo';
}

function aviso(mensaje, tipo = 'ok') {
    const caja = document.getElementById('aviso');
    caja.textContent = mensaje;
    caja.className = 'aviso visible ' + tipo;
    clearTimeout(caja._t);
    caja._t = setTimeout(() => { caja.className = 'aviso'; }, 2600);
}

// ===== INICIO =====
document.addEventListener('DOMContentLoaded', () => {
    inicializarAlmacenamiento();

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => cambiarTab(btn.dataset.tab));
    });

    document.getElementById('mes-anterior').addEventListener('click', () => moverMes(-1));
    document.getElementById('mes-siguiente').addEventListener('click', () => moverMes(1));
    document.getElementById('btn-agregar').addEventListener('click', () => abrirSelectorRegistro());

    cambiarTab('resumen');

    if (window.Sync) Sync.iniciar();
});

function moverMes(delta) {
    let m = estado.mes + delta, a = estado.año;
    if (m < 1) { m = 12; a--; }
    if (m > 12) { m = 1; a++; }
    estado.mes = m;
    estado.año = a;
    renderTabActual();
}

function cambiarTab(tab) {
    estado.tab = tab;
    document.querySelectorAll('.tab-content').forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    renderTabActual();
    window.scrollTo(0, 0);
}

function renderTabActual() {
    document.getElementById('periodo-texto').textContent = nombreMes(estado.mes, estado.año);
    // El selector de mes no aplica en configuración
    document.getElementById('barra-periodo').style.display = (estado.tab === 'config' || estado.tab === 'aguinaldos') ? 'none' : '';

    switch (estado.tab) {
        case 'resumen': renderResumen(document.getElementById('resumen-content')); break;
        case 'negocios': renderNegocios(document.getElementById('negocios-content')); break;
        case 'hogar': renderHogar(document.getElementById('hogar-content')); break;
        case 'historial': renderHistorial(document.getElementById('historial-content')); break;
        case 'aguinaldos': renderAguinaldos(document.getElementById('aguinaldos-content')); break;
        case 'config': renderConfiguracion(document.getElementById('config-content')); break;
    }
}

// Cuando cambian los datos (guardar, borrar o sincronizar) se refresca la pantalla
window.addEventListener('datos-actualizados', () => {
    clearTimeout(window._refrescar);
    window._refrescar = setTimeout(renderTabActual, 50);
});

// ===== LISTA DE MOVIMIENTOS (compartida) =====
function htmlListaMovimientos(movimientos, opciones = {}) {
    if (movimientos.length === 0) {
        return `<div class="vacio">📭 ${opciones.vacio || 'No hay movimientos este mes'}</div>`;
    }
    const ordenados = [...movimientos].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.actualizado || 0) - (a.actualizado || 0));
    return `<div class="lista-movs">${ordenados.map(m => {
        const entrada = m.tipo === 'venta' || m.tipo === 'ingresoHogar';
        const cuenta = obtenerCuentas().find(c => c.id === m.cuenta);
        const negocio = opciones.mostrarNegocio ? obtenerNegocio(m.ambito) : null;
        return `
            <div class="mov" data-id="${esc(m.id)}">
                <div class="mov-info">
                    <div class="mov-cat">${esc(nombreCategoria(m.tipo, m.categoria))}</div>
                    <div class="mov-desc">${esc(m.descripcion || '')}</div>
                    <div class="mov-meta">${fechaCorta(m.fecha)}${negocio ? ' · ' + esc(negocio.nombre) : ''}${cuenta ? ' · ' + esc(cuenta.nombre) : ''}${m.iva ? ' · IVA ' + dinero(m.iva) : ''}</div>
                </div>
                <div class="mov-lado">
                    <div class="mov-monto ${entrada ? 'positivo' : 'negativo'}">${entrada ? '+' : '-'}${dinero(m.monto)}</div>
                    <div class="mov-acciones">
                        <button class="btn-mini btn-editar-mov" data-id="${esc(m.id)}" aria-label="Editar">✏️</button>
                        <button class="btn-mini btn-borrar-mov" data-id="${esc(m.id)}" aria-label="Eliminar">🗑️</button>
                    </div>
                </div>
            </div>`;
    }).join('')}</div>`;
}

function conectarListaMovimientos(contenedor) {
    contenedor.querySelectorAll('.btn-editar-mov').forEach(btn => {
        btn.addEventListener('click', () => {
            const mov = obtenerMovimiento(btn.dataset.id);
            if (mov) abrirFormularioMovimiento({ movimiento: mov });
        });
    });
    contenedor.querySelectorAll('.btn-borrar-mov').forEach(btn => {
        btn.addEventListener('click', () => {
            if (confirm('¿Eliminar este movimiento?')) {
                eliminarMovimiento(btn.dataset.id);
                aviso('🗑️ Movimiento eliminado');
            }
        });
    });
}
