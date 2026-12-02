const isFacebookOrigin = (origin) => /^https:\/\/([a-z0-9-]+\.)*facebook\.com$/i.test(origin);

/** Datos de un Embedded Signup terminado, o null si el mensaje no lo es. */
export function parseEmbeddedSignupMessage({ origin, data }) {
  if (!isFacebookOrigin(origin)) return null;
  try {
    const message = typeof data === 'string' ? JSON.parse(data) : data;
    if (message?.type !== 'WA_EMBEDDED_SIGNUP' || !message.data?.waba_id) return null;
    return {
      waba_id: message.data.waba_id,
      phone_number_id: message.data.phone_number_id,
      display_phone: message.data.display_phone_number,
    };
  } catch {
    return null;
  }
}
