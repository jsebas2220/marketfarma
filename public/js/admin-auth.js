'use strict';

/* ==========================================================
   Acceso al portal administrativo (portal.html y admin.html)

   USUARIO GENÉRICO:  admin
   CONTRASEÑA:        MarketFarma2026   (cámbiala en Administración → Configuración)

   ⚠ IMPORTANTE: mientras no exista un backend, este acceso solo funciona en el
   navegador. Sirve para separar la administración del sitio público, pero NO es
   una protección real: alguien con conocimientos técnicos podría saltarlo.
   Por eso los datos de administración se guardan solo en el navegador de quien
   administra y no hay información de clientes en el servidor.
   Cuando se defina el backend, el inicio de sesión debe validarse en el servidor
   (ver README.md → "Administración: backend pendiente").
   ========================================================== */
const ADMIN_AUTH = {
  usuario: 'admin',
  // SHA-256 de la contraseña genérica "MarketFarma2026"
  claveGenericaHash: '59ea50c350c4cb67ce8775baf4dcbdb9f099bb3b98d58bde1e722692acb1e582',
  sesionHoras: 8,
};

const MFAuth = (function () {
  const SESSION_KEY = 'mf_admin_sesion';
  const PASS_KEY = 'mf_admin_clave';
  const ATTEMPTS_KEY = 'mf_admin_intentos';

  const sha256 = async (text) => {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  const read = (storage, key) => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  const write = (storage, key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ } };

  const currentHash = () => (read(localStorage, PASS_KEY) || {}).hash || ADMIN_AUTH.claveGenericaHash;

  return {
    usaClaveGenerica: () => currentHash() === ADMIN_AUTH.claveGenericaHash,

    sesion() {
      const s = read(sessionStorage, SESSION_KEY);
      if (!s || s.exp < Date.now()) return null;
      return s;
    },

    bloqueadoHasta() {
      const a = read(localStorage, ATTEMPTS_KEY) || {};
      return a.hasta && a.hasta > Date.now() ? a.hasta : 0;
    },

    async iniciar(usuario, clave) {
      if (this.bloqueadoHasta()) return { ok: false, error: 'Demasiados intentos. Espera unos segundos.' };
      const ok = usuario.trim().toLowerCase() === ADMIN_AUTH.usuario && (await sha256(clave)) === currentHash();
      if (!ok) {
        const a = read(localStorage, ATTEMPTS_KEY) || { n: 0 };
        a.n = (a.n || 0) + 1;
        if (a.n >= 5) { a.hasta = Date.now() + 30000; a.n = 0; }
        write(localStorage, ATTEMPTS_KEY, a);
        return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      }
      try { localStorage.removeItem(ATTEMPTS_KEY); } catch { /* nada */ }
      write(sessionStorage, SESSION_KEY, { usuario: ADMIN_AUTH.usuario, inicio: Date.now(), exp: Date.now() + ADMIN_AUTH.sesionHoras * 3600000 });
      return { ok: true };
    },

    cerrar() {
      try { sessionStorage.removeItem(SESSION_KEY); } catch { /* nada */ }
    },

    async cambiarClave(actual, nueva) {
      if ((await sha256(actual)) !== currentHash()) return { ok: false, error: 'La contraseña actual no es correcta.' };
      if (nueva.length < 8) return { ok: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' };
      write(localStorage, PASS_KEY, { hash: await sha256(nueva), fecha: Date.now() });
      return { ok: true };
    },

    // Para páginas privadas: si no hay sesión, vuelve al portal
    exigir() {
      if (!this.sesion()) {
        window.location.replace('/portal');
        return false;
      }
      document.documentElement.classList.remove('auth-pending');
      return true;
    },
  };
})();
