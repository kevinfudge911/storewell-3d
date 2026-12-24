// Goes at the end of the live quote-texter worker (the limo app's TextBee texter). StoreWell reaches
// it through a private service binding named TEXTER, so StoreWell never holds the TextBee key.
// quote-texter also needs this line at the top: import { WorkerEntrypoint } from "cloudflare:workers";
// Same line as the limo app: sends only when the AT&T business SIM is verified.
export class StoreWell extends WorkerEntrypoint {
  async sendText({ to, message, key }) {
    if (!/^\+1[2-9]\d{9}$/.test(to || "") || !message) return { ok: false, status: "bad_request" };
    if (!(await simVerified(this.env))) return { ok: false, status: "sim_not_verified" };
    const r = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: { "x-api-key": this.env.TEXTBEE_API_KEY, "Content-Type": "application/json", "Idempotency-Key": String(key).slice(0, 100) },
      body: JSON.stringify({ recipients: [to], message: String(message).slice(0, 700), deviceId: this.env.DEVICE_ID, simSubscriptionId: Number(this.env.SIM_ID) }),
      signal: AbortSignal.timeout(15000),
    });
    const d = (await r.json().catch(() => ({}))).data || {};
    return { ok: r.ok && d.success !== false, batch: d.smsBatchId || null, status: r.status };
  }
  async textStatus(batch) {
    const r = await fetch("https://api.textbee.dev/api/v1/gateway/messages?direction=sent&smsBatchId=" + encodeURIComponent(batch), { headers: { "x-api-key": this.env.TEXTBEE_API_KEY }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return "unknown";
    const d = (await r.json().catch(() => ({}))).data;
    const list = Array.isArray(d) ? d : d?.messages || d?.items || [];
    return list[0]?.status || "unknown";
  }
}
