import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { admin, AuthError, confirmEmail, getIdentityConfig, getSettings, recoverPassword, requestPasswordRecovery, signup } from '@netlify/identity';

export const OWNER_EMAIL = 'lauraduran1924@gmail.com';
export const SESSION_COOKIE = '__Host-form-ldv';
export const sessionHash = value => createHash('sha256').update(value).digest('hex');
const validEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPin = value => typeof value === 'string' && /^\d{6}$/.test(value);
const validPassword = (value, min = 12) => typeof value === 'string' && value.length >= min && value.length <= 256;
const languages = ['es', 'en', 'fr', 'pt', 'de', 'it'];
const deny = (status, error, extra) => Response.json({ error, ...extra }, { status });
const success = (data = {}) => Response.json({ ok: true, ...data });
export const ownerReady = db => db.ownerCfg?.email === OWNER_EMAIL && !!db.ownerCfg.identityId && !!db.ownerCfg.code?.hash;

export function authController({ db, owner, ip, installKey, log, secretSet, secretOk, once, setSession, currentUser, currentSession }) {
  const pinSecret = pin => createHmac('sha256', installKey).update(`FORM LDV admin PIN:${pin}`).digest('hex');
  const find = email => db.users.find(user => user.email === email);
  const revoke = id => {
    for (const [key, session] of Object.entries(db.sessions)) if (session.user_id === id) delete db.sessions[key];
  };
  function rate(key, max) {
    const rates = db.authLimits ??= {};
    const hash = sessionHash(key);
    const entry = rates[hash] ??= { count: 0, until: Date.now() + 900_000 };
    return ++entry.count <= max;
  }
  async function requireConfirmation() {
    if ((await once('settings', getSettings)).autoconfirm !== false) throw new AuthError('Email confirmation must be enabled.', 503);
  }
  async function loginIdentity(email, password) {
    return once('login', async () => {
      const identity = getIdentityConfig();
      if (!identity?.url) throw new AuthError('Identity no está disponible.', 503);
      const request = (route, options) => fetch(`${identity.url.replace(/\/$/, '')}/${route}`, { ...options, signal: AbortSignal.timeout(8000), redirect: 'error' });
      const tokenResponse = await request('token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'password', username: email, password }),
      });
      const grant = await tokenResponse.json();
      if (!tokenResponse.ok) throw new AuthError(grant.msg || grant.error_description || 'Identidad no verificada.', tokenResponse.status);
      if (!grant.access_token) throw new AuthError('Identity no devolvió una sesión válida.', 502);
      const profileResponse = await request('user', { headers: { Authorization: `Bearer ${grant.access_token}` } });
      if (!profileResponse.ok) throw new AuthError('No se pudo verificar la identidad.', profileResponse.status);
      const profile = await profileResponse.json();
      return { id: profile.id, email: profile.email, confirmedAt: profile.confirmed_at };
    });
  }
  function verifyIdentity(identity, email, identityId) {
    return !!identity.confirmedAt && !!identity.id && identity.email?.toLowerCase() === email && (!identityId || identity.id === identityId);
  }
  return async (action, body) => {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
    const password = body.password;
    const user = find(email);
    const ownerEmail = email === OWNER_EMAIL;
    if (action === 'owner_setup') {
      if (ownerReady(db)) return deny(403, 'La cuenta de administradora ya existe y es única.');
      if (!installKey) return deny(503, 'Falta la clave privada de instalación.');
      if (!rate(`setup:${ip}`, 12)) return deny(429, 'Demasiados intentos. Espera 15 minutos.');
      const key = body.installationKey;
      if (!ownerEmail || typeof key !== 'string' || key.length > 256 || !timingSafeEqual(Buffer.from(sessionHash(key)), Buffer.from(sessionHash(installKey)))) return deny(403, 'Correo o clave de instalación incorrectos.');
      if (!validPassword(password) || password !== body.confirmPassword || !validPin(body.code) || body.code !== body.confirmCode) return deny(400, 'Confirma la contraseña de 12 o más caracteres y el código de seis dígitos.');
      await requireConfirmation();
      let identity;
      try {
        identity = await loginIdentity(email, password);
      } catch (error) {
        if (!(error instanceof AuthError) || ![400, 401, 403].includes(error.status)) throw error;
        try {
          const pending = await once('signup', () => signup(email, password));
          if (!pending.id) return deny(502, 'El servicio de verificación no devolvió una cuenta.');
          db.ownerPending ??= { identityId: pending.id };
        } catch (signupError) {
          if (!(signupError instanceof AuthError) || ![400, 409, 422].includes(signupError.status)) throw signupError;
          return deny(409, 'Si ya confirmaste el correo reservado, vuelve a ingresar la contraseña correcta. Puedes usar la opción de recuperación si no la recuerdas.');
        }
        return success({ verificationRequired: true });
      }
      if (!verifyIdentity(identity, OWNER_EMAIL, db.ownerPending?.identityId)) return deny(403, 'Confirma primero el correo reservado.');
      if (typeof body.name === 'string' && body.name.trim()) owner.name = body.name.trim().slice(0, 120);
      owner.identityId = identity.id;
      owner.verified = true;
      db.ownerCfg = { email: OWNER_EMAIL, identityId: identity.id, code: await secretSet(pinSecret(body.code)), configuredAt: new Date().toISOString() };
      delete db.ownerPending;
      revoke(owner.id);
      log(owner.id, 'registration', 'Cuenta administrativa confirmada');
      return success();
    }
    if (action === 'signup') {
      if (ownerEmail) return deny(403, 'Correo reservado.');
      if (!validEmail(email) || !validPassword(password) || typeof body.name !== 'string' || !body.name.trim()) return deny(400, 'Introduce nombre, correo válido y una contraseña de 12 o más caracteres.');
      if (body.privacyAccepted !== true || body.privacyVersion !== 'terminos-1.0+privacidad-2.0') return deny(400, 'Acepta la política de privacidad antes de crear una cuenta.');
      if (!rate(`signup:${ip}`, 10)) return deny(429, 'Espera antes de registrar otra cuenta.');
      const device = typeof body.deviceId === 'string' ? body.deviceId.slice(0, 80) : '';
      if (user?.blocked || Object.hasOwn(db.blocks.emails, email) || (device && Object.hasOwn(db.blocks.devices, device))) return deny(403, 'No es posible crear una cuenta con este correo o desde este dispositivo.');
      if (user?.identityId) return deny(409, 'La cuenta ya existe. Inicia sesión o solicita un enlace de recuperación.');
      await requireConfirmation();
      const name = body.name.trim().slice(0, 120);
      let identity;
      try {
        identity = await once('signup', () => signup(email, password, { full_name: name }));
      } catch (error) {
        if (!(error instanceof AuthError) || ![400, 409, 422].includes(error.status)) throw error;
        identity = await loginIdentity(email, password);
        if (!verifyIdentity(identity, email)) return deny(403, 'Confirma tu correo para vincular la cuenta.');
      }
      if (!identity.id) return deny(502, 'El servicio de verificación no devolvió una cuenta.');
      const timestamp = new Date().toISOString();
      const account = user ?? { id: crypto.randomUUID(), email, name, deviceIds: device ? [device] : [], lang: languages.includes(body.lang) ? body.lang : 'es', createdAt: timestamp, lastSignIn: null };
      if (!user) {
        db.users.push(account);
        db.members[account.id] = { user_id: account.id };
      }
      account.identityId = identity.id;
      account.verified = verifyIdentity(identity, email);
      delete account.passwordHash;
      account.privacyConsent = { version: body.privacyVersion, acceptedAt: timestamp, service: true, training: false };
      log(account.id, 'registration', 'Registro de cliente pendiente de verificar');
      return success({ verified: account.verified });
    }
    if (action === 'verify_email') {
      if (typeof body.token !== 'string' || !body.token || body.token.length > 512) return deny(400, 'Enlace de confirmación inválido.');
      const identity = await once('confirm', () => confirmEmail(body.token));
      const account = find(identity.email?.toLowerCase());
      if (account?.identityId === identity.id && account.id !== owner.id) account.verified = !!identity.confirmedAt;
      return success({ email: identity.email });
    }
    if (action === 'recover' || action === 'resend_verification') {
      if (!rate(`recover:${ip}`, 10)) return deny(429, 'Espera antes de solicitar otro correo.');
      if ((user?.identityId || ownerEmail) && rate(`mail:${email}`, 3)) await once('recover', async () => {
        try { await requestPasswordRecovery(email); }
        catch (error) { if (!(error instanceof AuthError) || ![400, 404, 422].includes(error.status)) throw error; }
      });
      return success();
    }
    if (action === 'reset_password') {
      if (!rate(`reset:${ip}`, 10)) return deny(429, 'Espera antes de volver a intentarlo.');
      if (typeof body.accessToken !== 'string' || !body.accessToken || body.accessToken.length > 512 || !validPassword(password) || (body.code && !validPin(body.code))) return deny(400, 'Introduce una contraseña de 12 o más caracteres y, si aplica, un código de seis dígitos.');
      if (body.code && !installKey) return deny(503, 'El restablecimiento del código no está configurado.');
      const identity = await once('reset', () => recoverPassword(body.accessToken, password));
      const account = find(identity.email?.toLowerCase());
      if (account?.identityId === identity.id) {
        if (account.id === owner.id && body.code && ownerReady(db)) db.ownerCfg.code = await secretSet(pinSecret(body.code));
        revoke(account.id);
        log(account.id, 'password_reset');
      }
      setSession('');
      return success();
    }
    if (action === 'login') {
      if (!validEmail(email) || !validPassword(password, 1)) return deny(400, 'Introduce el correo y la contraseña.');
      if (ownerEmail && !ownerReady(db)) return deny(403, 'Completa primero la instalación administrativa.');
      if (ownerEmail && !body.otp) return deny(401, 'Introduce tu código de seis dígitos.', { otpRequired: true });
      if (!rate(`login:${ip}`, 40) || !rate(`login:${email}`, 12)) return deny(429, 'Demasiados intentos. Espera 15 minutos.');
      if (!user) return deny(401, 'Correo o contraseña incorrectos.');
      if (!user.identityId) return deny(401, 'Usa Crear cuenta para verificar tu correo. Se conservan tus proyectos y membresía.');
      let identity;
      try {
        identity = await loginIdentity(email, password);
      } catch (error) {
        if (!(error instanceof AuthError) || ![400, 401, 403].includes(error.status)) throw error;
        return /confirm|verif/i.test(error.message) ? deny(401, 'Verifica tu correo antes de ingresar.', { unverified: true }) : deny(401, 'Correo o contraseña incorrectos.');
      }
      if (!verifyIdentity(identity, email, user.identityId) || user.blocked) return deny(403, 'La cuenta no está autorizada.');
      if (ownerEmail && (user.id !== owner.id || identity.id !== db.ownerCfg.identityId || !installKey || !validPin(body.otp) || !await secretOk(pinSecret(body.otp), db.ownerCfg.code))) return deny(401, 'Código de verificación incorrecto.', { otpRequired: true });
      if (ownerEmail || body.closeOthers === true) revoke(user.id);
      if (!ownerEmail && Object.values(db.sessions).filter(session => session.user_id === user.id && session.expires > Date.now()).length >= 2) return deny(409, 'Ya tienes dos pantallas abiertas.', { screenLimit: true });
      user.verified = true;
      if (typeof body.deviceId === 'string' && body.deviceId) user.deviceIds = [...new Set([...(user.deviceIds || []), body.deviceId.slice(0, 80)])].slice(-10);
      const token = randomBytes(32).toString('hex');
      db.sessions[sessionHash(token)] = { user_id: user.id, email, owner: ownerEmail, expires: Date.now() + 3_600_000 };
      user.lastSignIn = new Date().toISOString();
      setSession(token);
      log(user.id, 'login', ownerEmail ? 'owner' : 'client');
      return success({ email, owner: ownerEmail });
    }
    if (action === 'owner_credentials' || action === 'change_password') {
      const account = currentUser;
      const ownerChange = action === 'owner_credentials';
      if (!account || ownerChange !== currentSession?.owner) return deny(403, 'Operación no autorizada.');
      if (!rate(`change:${account.id}`, 8)) return deny(429, 'Demasiados intentos. Espera 15 minutos.');
      if (ownerChange && (!installKey || !validPin(body.currentCode) || !await secretOk(pinSecret(body.currentCode), db.ownerCfg.code))) return deny(400, 'Código de verificación incorrecto.');
      if (!validPassword(body.currentPassword, 1)) return deny(400, 'Introduce la contraseña actual.');
      const identity = await loginIdentity(account.email, body.currentPassword);
      if (!verifyIdentity(identity, account.email, account.identityId)) return deny(403, 'Cuenta inválida.');
      if (ownerChange && body.kind === 'code') {
        if (!validPin(body.code) || body.code !== body.confirm || body.code === body.currentCode) return deny(400, 'Confirma un nuevo código de seis dígitos.');
        db.ownerCfg.code = await secretSet(pinSecret(body.code));
      } else {
        if (!validPassword(password) || password === body.currentPassword || (ownerChange && (body.kind !== 'password' || password !== body.confirm))) return deny(400, 'Introduce una contraseña nueva de 12 o más caracteres.');
        await once('update', () => admin.updateUser(identity.id, { password }));
      }
      revoke(account.id);
      setSession('');
      log(account.id, 'password_change');
      return success();
    }
  };
}
