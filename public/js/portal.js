'use strict';

(function () {
  const $ = (s) => document.querySelector(s);
  const login = $('[data-login]');
  const hub = $('[data-hub]');
  const form = $('[data-login-form]');
  const error = $('[data-login-error]');

  const showHub = () => {
    login.hidden = true;
    hub.hidden = false;
    $('[data-user]').textContent = MFAuth.sesion().usuario;
    $('[data-default-pass]').hidden = !MFAuth.usaClaveGenerica();
  };

  if (MFAuth.sesion()) showHub();
  else $('#usuario').focus();

  $('[data-toggle-pass]').addEventListener('click', (e) => {
    const input = $('#clave');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? 'Ocultar' : 'Ver';
    e.currentTarget.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    const usuario = form.usuario.value;
    const clave = form.clave.value;
    if (!usuario || !clave) { error.textContent = 'Escribe tu usuario y contraseña.'; return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const res = await MFAuth.iniciar(usuario, clave);
    button.disabled = false;
    if (!res.ok) { error.textContent = res.error; form.clave.select(); return; }
    form.reset();
    showHub();
  });

  $('[data-logout]').addEventListener('click', () => {
    MFAuth.cerrar();
    hub.hidden = true;
    login.hidden = false;
    $('#usuario').focus();
  });
})();
