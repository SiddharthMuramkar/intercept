import http from "node:http";
import type { AddressInfo } from "node:net";
import type { AlertPayload } from "@/core/ports/alert-webhook";

export interface AlertWebhookStubHandle {
  readonly webhookUrl: string;
  readonly debugBaseUrl: string;
  readonly close: () => Promise<void>;
}

/** Deterministic local JSON alert webhook HTTP stub for hermetic Playwright E2E tests. */
export async function startAlertWebhookStub(): Promise<AlertWebhookStubHandle> {
  const received: AlertPayload[] = [];

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";

    if (req.method === "GET" && url === "/__debug/state") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ received }));
      return;
    }

    if (req.method === "POST" && url === "/__debug/reset") {
      received.length = 0;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "POST" && url === "/webhook") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      const parsed = raw ? (JSON.parse(raw) as AlertPayload) : null;
      if (parsed) {
        received.push(parsed);
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    webhookUrl: `${baseUrl}/webhook`,
    debugBaseUrl: baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}
