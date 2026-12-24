// Goes at the end of the live quote-texter worker (the limo app's TextBee texter). StoreWell reaches
// it through a private service binding named TEXTER, so StoreWell never holds the TextBee key.
// quote-texter also needs this line at the top: import { WorkerEntrypoint } from "cloudflare:workers";
// Kevin, Dec 24 2026: Brad's texts come from his personal line. The texting phone holds two SIMs. The
// personal one is the only ready SIM that is not the limo SIM. If that is not certain, the verified
// limo business line is used instead, so a text never leaves from a guessed line.
async function storewellLine(env) {
  try {
    const r = await fetch("https://api.textbee.dev/api/v1/gateway/devices/" + env.DEVICE_ID, { headers: { "x-api-key": env.TEXTBEE_API_KEY }, signal: AbortSignal.timeout(5000) });
    const d = r.ok ? (await r.json()).data : null;
    const others = (d?.enabled ? d.simInfo?.sims || [] : []).filter((s) => Number(s.subscriptionId) !== Number(env.SIM_ID) && s.displayName !== "UniqueRide" && s.simState === "READY");
    if (others.length === 1) return { sim: Number(others[0].subscriptionId), line: "personal" };
  } catch (e) {}
  return (await simVerified(env)) ? { sim: Number(env.SIM_ID), line: "business" } : null;
}
export class StoreWell extends WorkerEntrypoint {
  // Which line would be used right now. Sends nothing.
  async line() { return (await storewellLine(this.env))?.line || "none"; }
  async sendText({ to, message, key }) {
    if (!/^\+1[2-9]\d{9}$/.test(to || "") || !message) return { ok: false, status: "bad_request" };
    const from = await storewellLine(this.env);
    if (!from) return { ok: false, status: "sim_not_verified" };
    const r = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: { "x-api-key": this.env.TEXTBEE_API_KEY, "Content-Type": "application/json", "Idempotency-Key": String(key).slice(0, 100) },
      body: JSON.stringify({ recipients: [to], message: String(message).slice(0, 700), deviceId: this.env.DEVICE_ID, simSubscriptionId: from.sim }),
      signal: AbortSignal.timeout(15000),
    });
    const d = (await r.json().catch(() => ({}))).data || {};
    return { ok: r.ok && d.success !== false, batch: d.smsBatchId || null, status: r.status, line: from.line };
  }
  async textStatus(batch) {
    const r = await fetch("https://api.textbee.dev/api/v1/gateway/messages?direction=sent&smsBatchId=" + encodeURIComponent(batch), { headers: { "x-api-key": this.env.TEXTBEE_API_KEY }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return "unknown";
    const list = (await r.json().catch(() => ({}))).data;
    return (Array.isArray(list) && list[0]?.status) || "unknown";
  }
}
