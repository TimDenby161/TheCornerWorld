// The monthly email's sign-up box: hands the address to Kit (kit.com), which keeps the list and sends the email that
// asks the person to confirm. Nothing is kept here, and an address is never written to the logs.
const KIT = "https://api.kit.com/v4";
const EMAIL = /^[^\s@<>"(),:;\\[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
let formId = 0; // the form's number, looked up once from the code in its address

const kit = (env, path, body) => fetch(KIT + path, { method: body ? "POST" : "GET", signal: AbortSignal.timeout(8000),
  headers: { "x-kit-api-key": env.KIT_API_KEY, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });

async function form(env) {
  if (formId) return formId;
  const res = await kit(env, "/forms?per_page=500");
  if (!res.ok) throw new Error(`Kit's forms: ${res.status}`);
  const found = (await res.json()).forms?.find((f) => f.uid === env.KIT_FORM);
  if (!found) throw new Error("Kit has no form with KIT_FORM's code");
  return (formId = found.id);
}

// What to answer: [status, body]
export async function join(request, env) {
  if (!env.KIT_API_KEY) return [503, { error: "not set up" }];
  const text = await request.text();
  let sent;
  try { sent = text.length < 1000 ? JSON.parse(text) : null; } catch { sent = null; }
  const email = typeof sent?.email === "string" ? sent.email.trim() : "";
  if (email.length > 254 || !EMAIL.test(email)) return [400, { error: "not an email address" }];
  // A few tries a minute from one connection. Cloudflare counts them; we don't keep the address they came from
  if (env.EMAIL_LIMIT && !(await env.EMAIL_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "none" })).success) return [429, { error: "too many" }];
  try {
    const id = await form(env);
    // Inactive until they confirm. Someone already on the list stays as they are
    const made = await kit(env, "/subscribers", { email_address: email, state: "inactive" });
    if (made.status === 422) return [400, { error: "not an email address" }];
    if (!made.ok) throw new Error(`Kit's subscribers: ${made.status}`);
    const added = await kit(env, `/forms/${id}/subscribers`, { email_address: email, referrer: `${env.ORIGIN}/?utm_source=${sent.from === "x" ? "x" : "site"}` });
    if (!added.ok) throw new Error(`Kit's form: ${added.status}`);
  } catch (err) { console.error("Email sign-up failed:", err.message); return [502, { error: "try again" }]; }
  return [200, { ok: true }];
}
