// ===== PANTALLA: CONFIGURACIÓN =====

function renderConfiguracion(contenedor) {
    const config = obtenerConfig();
    const negocios = obtenerNegocios(true);
    const estadoSync = window.Sync ? Sync.estado() : { texto: 'No disponible', clase: 'gris' };

    contenedor.innerHTML = `
        <div class="tarjeta">
            <h3 class="tarjeta-titulo">🏪 Negocios</h3>
            <p class="texto-suave">Cada negocio lleva sus propias cuentas. El margen estimado solo se usa en las tiendas mientras no hay conteo de inventario.</p>
            <div class="lista-config">
                ${negocios.map(n => `
                    <div class="item-config ${n.activo === false ? 'inactivo' : ''}">
                        <div>
                            <strong>${n.tipo === 'taller' ? '🧵' : '🏪'} ${esc(n.nombre)}</strong>
                            <div class="texto-suave">
                                ${n.tipo === 'taller' ? 'Taller (fabrica)' : `Tienda · margen estimado ${n.margenEstimado}%`}
                                ${n.sujetoIVA ? ' · 🧾 Declara IVA' : ''}
                                ${n.activo === false ? ' · Oculto' : ''}
                            </div>
                        </div>
                        <button class="btn-mini btn-editar-negocio" data-id="${esc(n.id)}">✏️</button>
                    </div>`).join('')}
            </div>
            <button id="btn-nuevo-negocio" class="btn btn-secundario">➕ Agregar negocio</button>
        </div>

        <form id="form-porcentajes" class="tarjeta formulario">
            <h3 class="tarjeta-titulo">🙏 Diezmo y reserva</h3>
            <div class="fila-2">
                <div class="campo">
                    <label for="cfg-diezmo">Diezmo (%)</label>
                    <input type="number" id="cfg-diezmo" min="0" max="100" step="0.5" value="${config.porcentajeDiezmo}">
                </div>
                <div class="campo">
                    <label for="cfg-reserva">Reserva sugerida (%)</label>
                    <input type="number" id="cfg-reserva" min="0" max="100" step="1" value="${config.porcentajeReserva}">
                </div>
            </div>
            <div class="campo campo-check">
                <label><input type="checkbox" id="cfg-diezmo-otros" ${config.diezmoIncluyeOtrosIngresos ? 'checked' : ''}> Calcular diezmo también sobre otros ingresos del hogar</label>
            </div>
            <div class="ayuda">El diezmo se calcula sobre la <strong>utilidad real</strong> de los negocios (después de costos, salarios y gastos).</div>
            <button type="submit" class="btn btn-primario">💾 Guardar</button>
        </form>

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">💳 Formas de pago</h3>
            <div class="lista-config">
                ${obtenerCuentas().map(c => `
                    <div class="item-config">
                        <strong>${esc(c.nombre)}</strong>
                        <button class="btn-mini btn-borrar-cuenta" data-id="${esc(c.id)}">🗑️</button>
                    </div>`).join('')}
            </div>
            <form id="form-cuenta" class="fila-boton">
                <input type="text" id="cfg-cuenta" placeholder="Ej: Tarjeta Agrícola" required>
                <button type="submit" class="btn btn-secundario">➕</button>
            </form>
        </div>

        <div class="tarjeta">
            <h3 class="tarjeta-titulo">☁️ Sincronización y respaldo</h3>
            <div class="estado-sync ${estadoSync.clase}">${esc(estadoSync.texto)}</div>
            <div class="botones-columna">
                <button id="btn-exportar" class="btn btn-secundario">📥 Descargar respaldo</button>
                <label class="btn btn-secundario" for="archivo-importar">📤 Cargar respaldo</label>
                <input type="file" id="archivo-importar" accept=".json,application/json" hidden>
                ${window.Sync && Sync.conectado() ? '<button id="btn-sync" class="btn btn-secundario">🔄 Sincronizar ahora</button>' : ''}
            </div>
            <p class="texto-suave">"Cargar respaldo" combina el archivo con lo que ya tienes, sin borrar nada. Sirve para pasar datos de un teléfono a otro.</p>
        </div>

        <div class="tarjeta peligro">
            <h3 class="tarjeta-titulo">⚠️ Zona de peligro</h3>
            <button id="btn-limpiar" class="btn btn-peligro">🗑️ Borrar todos los datos de este teléfono</button>
        </div>

        <p class="version">Finanzas Inteligentes v3.0</p>
    `;

    contenedor.querySelectorAll('.btn-editar-negocio').forEach(b => {
        b.addEventListener('click', () => abrirFormularioNegocio(b.dataset.id));
    });
    document.getElementById('btn-nuevo-negocio').addEventListener('click', () => abrirFormularioNegocio(null));

    document.getElementById('form-porcentajes').addEventListener('submit', e => {
        e.preventDefault();
        actualizarConfig({
            porcentajeDiezmo: parseFloat(document.getElementById('cfg-diezmo').value) || 0,
            porcentajeReserva: parseFloat(document.getElementById('cfg-reserva').value) || 0,
            diezmoIncluyeOtrosIngresos: document.getElementById('cfg-diezmo-otros').checked
        });
        aviso('💾 Guardado');
    });

    document.getElementById('form-cuenta').addEventListener('submit', e => {
        e.preventDefault();
        const nombre = document.getElementById('cfg-cuenta').value.trim();
        if (!nombre) return;
        actualizarConfig({ cuentas: [...obtenerCuentas(), { id: nuevoId('cuenta'), nombre }] });
        aviso('✅ Forma de pago agregada');
    });

    contenedor.querySelectorAll('.btn-borrar-cuenta').forEach(b => {
        b.addEventListener('click', () => {
            if (confirm('¿Quitar esta forma de pago? Los movimientos ya registrados no se borran.')) {
                actualizarConfig({ cuentas: obtenerCuentas().filter(c => c.id !== b.dataset.id) });
            }
        });
    });

    document.getElementById('btn-exportar').addEventListener('click', () => {
        exportarDatos();
        aviso('📥 Respaldo descargado');
    });

    document.getElementById('archivo-importar').addEventListener('change', e => {
        const archivo = e.target.files[0];
        if (!archivo) return;
        const lector = new FileReader();
        lector.onload = () => {
            const r = importarDatos(lector.result);
            if (r.exito) aviso(`✅ Respaldo cargado (${r.agregados} movimientos nuevos)`);
            else alert('❌ ' + r.error);
        };
        lector.readAsText(archivo);
    });

    const bsync = document.getElementById('btn-sync');
    if (bsync) bsync.addEventListener('click', () => { Sync.subirTodo(); aviso('🔄 Sincronizando…'); });

    document.getElementById('btn-limpiar').addEventListener('click', () => {
        if (!confirm('⚠️ ¿Borrar TODOS los datos de este teléfono? Descarga un respaldo antes. No se puede deshacer.')) return;
        if (window.Sync && Sync.conectado()) {
            alert('La sincronización está activa: los datos volverán a bajar de la nube. Para borrarlos de verdad hay que borrarlos también en Firebase.');
        }
        limpiarTodo();
        aviso('🗑️ Datos borrados');
    });
}

// ===== FORMULARIO DE NEGOCIO =====
function abrirFormularioNegocio(id) {
    const n = id ? obtenerNegocio(id) : { nombre: '', tipo: 'tienda', margenEstimado: 22, sujetoIVA: false, activo: true };

    abrirModal(`
        <div class="modal-header">
            <h3>${id ? '✏️ Editar negocio' : '➕ Nuevo negocio'}</h3>
            <button class="btn-cerrar" onclick="cerrarModal()">✕</button>
        </div>
        <form id="form-negocio" class="formulario">
            <div class="campo">
                <label for="neg-nombre">Nombre</label>
                <input type="text" id="neg-nombre" value="${esc(n.nombre)}" required>
            </div>
            <div class="campo">
                <label for="neg-tipo">Tipo</label>
                <select id="neg-tipo">
                    <option value="tienda" ${n.tipo === 'tienda' ? 'selected' : ''}>🏪 Tienda (compra y revende)</option>
                    <option value="taller" ${n.tipo === 'taller' ? 'selected' : ''}>🧵 Taller (compra tela y fabrica)</option>
                </select>
            </div>
            <div class="campo" id="campo-margen">
                <label for="neg-margen">Margen estimado (%)</label>
                <input type="number" id="neg-margen" min="0" max="95" step="0.5" value="${n.margenEstimado}">
                <div class="ayuda">De cada $100 vendidos, cuánto es ganancia sobre el costo de la mercadería. Solo se usa mientras no hay conteo de inventario.</div>
            </div>
            <div class="campo campo-check">
                <label><input type="checkbox" id="neg-iva" ${n.sujetoIVA ? 'checked' : ''}> Declara IVA a Hacienda</label>
            </div>
            ${id ? `<div class="campo campo-check">
                <label><input type="checkbox" id="neg-activo" ${n.activo !== false ? 'checked' : ''}> Activo (si lo desmarcas se oculta, pero no se borra su historial)</label>
            </div>` : ''}
            <button type="submit" class="btn btn-primario">💾 Guardar</button>
        </form>
    `);

    const selTipo = document.getElementById('neg-tipo');
    const mostrarMargen = () => {
        document.getElementById('campo-margen').style.display = selTipo.value === 'tienda' ? '' : 'none';
    };
    selTipo.addEventListener('change', mostrarMargen);
    mostrarMargen();

    document.getElementById('form-negocio').addEventListener('submit', e => {
        e.preventDefault();
        const nombre = document.getElementById('neg-nombre').value.trim();
        if (!nombre) { alert('Escribe el nombre'); return; }
        const datos = {
            id: id || nuevoId('negocio'),
            nombre,
            tipo: selTipo.value,
            margenEstimado: parseFloat(document.getElementById('neg-margen').value) || 0,
            sujetoIVA: document.getElementById('neg-iva').checked,
            activo: id ? document.getElementById('neg-activo').checked : true
        };
        const lista = obtenerNegocios(true);
        const i = lista.findIndex(x => x.id === datos.id);
        if (i >= 0) lista[i] = datos; else lista.push(datos);
        actualizarConfig({ negocios: lista });
        cerrarModal();
        aviso('💾 Negocio guardado');
    });
}
