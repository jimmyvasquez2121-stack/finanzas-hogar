// ===== SINCRONIZACIÓN CON FIREBASE (Realtime Database) =====
// Si quieres cambiar el proyecto, copia aquí los datos de:
// Consola de Firebase → ⚙️ Configuración del proyecto → Tus apps → Configuración del SDK
const firebaseConfig = {
    apiKey: "AIzaSyAaJ9pG2kLXBnRfQqM8zZvXmKzB5xJ4dZ8",
    authDomain: "finanzas-412ba.firebaseapp.com",
    databaseURL: "https://finanzas-412ba-default-rtdb.firebaseio.com",
    projectId: "finanzas-412ba",
    storageBucket: "finanzas-412ba.appspot.com"
};

// Carpeta en la base de datos para esta versión (la anterior usaba "finanzas")
const RAIZ_FIREBASE = 'finanzas_v3';

const Sync = (() => {
    let db = null;
    let conectadoAhora = false;
    let ultimoError = '';
    let ultimaSync = null;

    function iniciar() {
        if (typeof firebase === 'undefined' || !firebase.database) {
            ultimoError = 'No se pudo cargar Firebase (¿sin internet?)';
            return;
        }
        try {
            if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
            db = firebase.database();
        } catch (e) {
            ultimoError = 'Error iniciando Firebase: ' + e.message;
            console.error('❌', e);
            return;
        }

        db.ref('.info/connected').on('value', snap => {
            conectadoAhora = snap.val() === true;
        });

        escucharColeccion('movimientos');
        escucharColeccion('inventarios');
        escucharColeccion('aguinaldos');
        escucharConfig();
        recuperarDatosV2();
    }

    // Una sola vez por teléfono: traer lo que la versión 2 dejó en la nube
    function recuperarDatosV2() {
        if (localStorage.getItem('v2_nube_recuperado')) return;
        db.ref('finanzas').once('value').then(snap => {
            const v2 = snap.val();
            const n = agregarFaltantesDesdeV2(v2);
            localStorage.setItem('v2_nube_recuperado', '1');
            if (n > 0) console.log(`✅ ${n} movimientos recuperados de la versión anterior`);
        }).catch(e => console.warn('⚠️ No se pudo leer la versión anterior en la nube:', e.message));
    }

    // Combina lo de la nube con lo local, registro por registro.
    // Gana la versión más reciente; nada se pierde.
    function escucharColeccion(nombre) {
        db.ref(`${RAIZ_FIREBASE}/${nombre}`).on('value', snap => {
            const remoto = snap.val() || {};
            const datos = obtenerDatos();
            const mapa = new Map(datos[nombre].map(x => [x.id, x]));
            let cambiosLocales = false;

            Object.values(remoto).forEach(r => {
                if (!r || !r.id) return;
                const l = mapa.get(r.id);
                if (!l || (r.actualizado || 0) > (l.actualizado || 0)) {
                    mapa.set(r.id, r);
                    cambiosLocales = true;
                }
            });

            const porSubir = [];
            mapa.forEach((v, id) => {
                const r = remoto[id];
                if (!r || (v.actualizado || 0) > (r.actualizado || 0)) porSubir.push(v);
            });

            if (cambiosLocales) {
                datos[nombre] = Array.from(mapa.values());
                guardarDatosLocal(datos);
                avisarCambio();
            }
            porSubir.forEach(item => subir(nombre, item));
            ultimaSync = new Date();
            ultimoError = '';
        }, error => {
            ultimoError = 'Sin permiso para leer la nube: ' + error.message;
            console.warn('⚠️', ultimoError);
        });
    }

    function escucharConfig() {
        db.ref(`${RAIZ_FIREBASE}/config`).on('value', snap => {
            const remoto = snap.val();
            const local = obtenerConfig();
            if (remoto && (remoto.actualizado || 0) > (local.actualizado || 0)) {
                const datos = obtenerDatos();
                datos.config = normalizarDatos({ config: remoto }).config;
                guardarDatosLocal(datos);
                avisarCambio();
            } else if (!remoto || (local.actualizado || 0) > (remoto.actualizado || 0)) {
                subirConfig(local);
            }
        }, error => {
            ultimoError = 'Sin permiso para leer la nube: ' + error.message;
        });
    }

    function subir(nombre, item) {
        if (!db || !item || !item.id) return;
        db.ref(`${RAIZ_FIREBASE}/${nombre}/${item.id}`).set(copiaLimpia(item))
            .catch(e => {
                ultimoError = 'No se pudo guardar en la nube: ' + e.message;
                console.warn('⚠️', ultimoError);
            });
    }

    function subirConfig(config) {
        if (!db) return;
        db.ref(`${RAIZ_FIREBASE}/config`).set(copiaLimpia(config))
            .catch(e => { ultimoError = 'No se pudo guardar la configuración: ' + e.message; });
    }

    function subirTodo() {
        if (!db) return;
        const datos = obtenerDatos();
        datos.movimientos.forEach(m => subir('movimientos', m));
        datos.inventarios.forEach(i => subir('inventarios', i));
        subirConfig(datos.config);
    }

    function estado() {
        if (!db) return { texto: '⚪ Sin sincronizar' + (ultimoError ? ' — ' + ultimoError : ' (solo en este teléfono)'), clase: 'gris' };
        if (ultimoError) return { texto: '🟠 ' + ultimoError, clase: 'naranja' };
        if (conectadoAhora) return { texto: '🟢 Sincronizado' + (ultimaSync ? ' · ' + ultimaSync.toLocaleTimeString() : ''), clase: 'verde' };
        return { texto: '🟡 Sin conexión: los cambios se guardan aquí y se suben al volver el internet', clase: 'amarillo' };
    }

    return {
        iniciar, subir, subirConfig, subirTodo, estado,
        conectado: () => !!db && conectadoAhora
    };
})();

window.Sync = Sync;
