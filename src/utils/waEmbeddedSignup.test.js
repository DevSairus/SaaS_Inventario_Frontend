import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEmbeddedSignupMessage } from './waEmbeddedSignup.js';

const origin = 'https://www.facebook.com';
const message = (data, event = 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') =>
  JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data });

test('acepta la coexistencia que solo trae waba_id', () => {
  assert.equal(parseEmbeddedSignupMessage({ origin, data: message({ waba_id: '111' }) }).waba_id, '111');
});

test('conserva phone_number_id cuando Meta lo envía', () => {
  const result = parseEmbeddedSignupMessage({
    origin, data: message({ waba_id: '111', phone_number_id: '222' }, 'FINISH'),
  });
  assert.equal(result.phone_number_id, '222');
});

test('ignora cancelaciones y mensajes que no son JSON', () => {
  assert.equal(parseEmbeddedSignupMessage({ origin, data: message({ current_step: 'X' }, 'CANCEL') }), null);
  assert.equal(parseEmbeddedSignupMessage({ origin, data: 'cb=123' }), null);
});

test('rechaza dominios que solo se parecen a facebook.com', () => {
  for (const bad of ['https://evilfacebook.com', 'https://facebook.com.evil.co', 'http://www.facebook.com', 'null']) {
    assert.equal(parseEmbeddedSignupMessage({ origin: bad, data: message({ waba_id: '111' }) }), null);
  }
});
