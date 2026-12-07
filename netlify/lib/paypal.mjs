import { createHash } from 'node:crypto';

export const PRICE_USD = '150.00';
export const PAYPAL_FIELDS = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_MERCHANT_ID', 'PAYPAL_WEBHOOK_ID'];
const identifier = /^[A-Z0-9]{10,32}$/;
const nonce = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export class PayPalError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function paypalConfig(production, env = process.env) {
  const missing = PAYPAL_FIELDS.filter(field => (production || field !== 'PAYPAL_WEBHOOK_ID') && !env[field]?.trim());
  return {
    ready: missing.length === 0,
    missing,
    mode: production ? 'live' : 'sandbox',
    clientId: env.PAYPAL_CLIENT_ID?.trim(),
    clientSecret: env.PAYPAL_CLIENT_SECRET?.trim(),
    merchant: env.PAYPAL_MERCHANT_ID?.trim(),
    webhookId: env.PAYPAL_WEBHOOK_ID?.trim(),
    apiOrigin: production ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com',
    checkoutOrigin: production ? 'https://www.paypal.com' : 'https://www.sandbox.paypal.com',
  };
}

export function checkoutReference(userId, operation) {
  if (typeof operation !== 'string' || !nonce.test(operation)) throw new PayPalError(400, 'Identificador de pedido inválido.');
  return createHash('sha256').update(`${userId}:${operation}`).digest('hex').slice(0, 32);
}

export function orderId(value) {
  if (typeof value !== 'string' || !identifier.test(value)) throw new PayPalError(400, 'Identificador de PayPal inválido.');
  return value;
}

export function verifiedCapture(order, expected, merchant) {
  const units = order?.purchase_units;
  const unit = units?.[0];
  const captures = unit?.payments?.captures;
  const capture = captures?.[0];
  if (order?.id !== expected.order_id || order.intent !== 'CAPTURE' || order.status !== 'COMPLETED' ||
      units?.length !== 1 || unit.reference_id !== expected.reference || unit.custom_id !== expected.reference ||
      unit.payee?.merchant_id !== merchant || unit.amount?.currency_code !== 'USD' || unit.amount?.value !== PRICE_USD ||
      captures?.length !== 1 || !identifier.test(capture?.id ?? '') || capture.status !== 'COMPLETED' ||
      capture.amount?.currency_code !== 'USD' || capture.amount?.value !== PRICE_USD || capture.final_capture !== true) return null;
  return capture.id;
}

export function paypalClient(config, transport = fetch) {
  if (!config.ready) throw new PayPalError(503, 'PayPal aún no está configurado.');
  let bearer;
  async function request(path, options) {
    try {
      return await transport(new URL(path, config.apiOrigin), { ...options, signal: AbortSignal.timeout(9000), redirect: 'error' });
    } catch {
      throw new PayPalError(502, 'PayPal no responde. Intenta nuevamente.');
    }
  }
  async function call(path, body, requestId) {
    if (!bearer) {
      const response = await request('/v1/oauth2/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      if (!response.ok) throw new PayPalError(502, 'No se pudo autenticar la cuenta de PayPal Business.');
      bearer = (await response.json()).access_token;
      if (!bearer) throw new PayPalError(502, 'PayPal no devolvió una sesión válida.');
    }
    const response = await request(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
        ...(requestId ? { 'PayPal-Request-Id': requestId, Prefer: 'return=representation' } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new PayPalError(response.status === 422 ? 409 : 502, 'PayPal no confirmó la operación. Actualiza el estado o vuelve a intentarlo.');
    return response.json();
  }
  return {
    async create(reference, origin) {
      const order = await call('/v2/checkout/orders', {
        intent: 'CAPTURE',
        purchase_units: [{ reference_id: reference, custom_id: reference, description: 'FORM LDV · 30 días', amount: { currency_code: 'USD', value: PRICE_USD } }],
        payment_source: { paypal: { experience_context: {
          brand_name: 'FORM LDV', user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING',
          return_url: `${origin}/?payment=return`, cancel_url: `${origin}/?payment=cancel`,
        } } },
      }, `crt-${reference}`);
      orderId(order.id);
      const link = order.links?.find(item => item.rel === 'payer-action' || item.rel === 'approve')?.href;
      if (!link || new URL(link).origin !== config.checkoutOrigin) throw new PayPalError(502, 'PayPal no devolvió un enlace de pago válido.');
      return { id: order.id, link };
    },
    get(id) {
      return call(`/v2/checkout/orders/${orderId(id)}`);
    },
    capture(id, reference) {
      return call(`/v2/checkout/orders/${orderId(id)}/capture`, {}, `cap-${reference}`);
    },
    readCapture(id) {
      return call(`/v2/payments/captures/${orderId(id)}`);
    },
    async verifyEvent(headers, event) {
      if (!config.webhookId) throw new PayPalError(503, 'El webhook de PayPal todavía no está configurado.');
      const fields = Object.fromEntries(['auth_algo', 'cert_url', 'transmission_id', 'transmission_sig', 'transmission_time'].map(key => [key, headers.get(`paypal-${key.replaceAll('_', '-')}`)]));
      if (Object.values(fields).some(value => !value)) return false;
      const result = await call('/v1/notifications/verify-webhook-signature', { ...fields, webhook_id: config.webhookId, webhook_event: event });
      return result.verification_status === 'SUCCESS';
    },
  };
}
