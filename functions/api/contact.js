// Cloudflare Pages Function - POST /api/contact
// Relaie le formulaire de contact vers l'API transactionnelle Brevo.
// Aucune donnée n'est stockée par cette fonction : elle ne fait que transmettre l'e-mail.
export async function onRequestPost(context) {
  const { request, env } = context;
  let data;
  try {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await request.json();
    } else {
      const form = await request.formData();
      data = Object.fromEntries(form.entries());
    }
  } catch (e) {
    return json({ ok: false, error: 'invalid_body' }, 400);
  }
  // Piège à robots : le champ "site" doit rester vide (masqué en CSS côté formulaire)
  if (data.site) {
    return json({ ok: true }); // on répond "ok" pour ne pas aider un bot à affiner son script
  }
  const name = (data.name || '').toString().trim().slice(0, 200);
  const email = (data.email || '').toString().trim().slice(0, 200);
  const message = (data.message || '').toString().trim().slice(0, 5000);
  const consent = data.consent === 'on' || data.consent === true || data.consent === 'true';
  if (!name || !email || !message || !consent) {
    return json({ ok: false, error: 'missing_fields' }, 400);
  }
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!emailOk) {
    return json({ ok: false, error: 'invalid_email' }, 400);
  }
  if (!env.BREVO_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) {
    return json({ ok: false, error: 'server_not_configured' }, 500);
  }
  const siteName = env.SITE_NAME || 'Phone Point';
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: siteName, email: env.CONTACT_FROM },
        to: [{ email: env.CONTACT_TO }],
        replyTo: { email, name },
        subject: `Nouveau message - ${siteName} (${name})`,
        htmlContent: `<p><strong>Nom :</strong> ${escapeHtml(name)}</p>
<p><strong>E-mail :</strong> ${escapeHtml(email)}</p>
<p><strong>Message :</strong></p>
<p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
      }),
    });
    if (!res.ok) {
      return json({ ok: false, error: 'send_failed' }, 502);
    }
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: 'send_failed' }, 502);
  }
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
