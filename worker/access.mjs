// Access is the identity provider. No local passwords, demo sessions or bypass tokens.
const certCache = new Map();
const base64url = input => {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
};

export async function verifyAdmin(request, env) {
  const team = env.ACCESS_TEAM_DOMAIN;
  const audience = env.ACCESS_AUD;
  const allowed = (env.ADMIN_EMAILS || '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team || '') || !audience || !allowed.length)
    return { error: 'Acceso administrativo sin configurar.', status: 503 };
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!assertion) return { error: 'Inicia sesión mediante Cloudflare Access.', status: 401 };
  const parts = assertion.split('.');
  if (parts.length !== 3 || parts.some(part => !part || part.length > 20000))
    return { error: 'Sesión inválida.', status: 401 };
  try {
    const header = JSON.parse(new TextDecoder().decode(base64url(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(base64url(parts[1])));
    const issuer = `https://${team}`;
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' ||
        payload.iss !== issuer || !(Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(audience) ||
        typeof payload.exp !== 'number' || payload.exp <= now ||
        (typeof payload.nbf === 'number' && payload.nbf > now) ||
        !allowed.includes(String(payload.email || '').toLowerCase()))
      return { error: 'Sesión sin autorización para este panel.', status: 403 };
    const cached = certCache.get(team);
    let keys = cached?.expires > Date.now() ? cached.keys : null;
    if (!keys) {
      const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { cf: { cacheTtl: 600 } });
      if (!response.ok) throw new Error('Certificados no disponibles.');
      const body = await response.json();
      keys = body.keys;
      if (!Array.isArray(keys)) throw new Error('Certificados inválidos.');
      certCache.set(team, { keys, expires: Date.now() + 600000 });
    }
    const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return { error: 'Firma no reconocida.', status: 401 };
    const publicKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, base64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!valid) return { error: 'Firma inválida.', status: 401 };
    return { email: payload.email, subject: payload.sub };
  } catch {
    return { error: 'No se pudo validar la sesión.', status: 401 };
  }
}
