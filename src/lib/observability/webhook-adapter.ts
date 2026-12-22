import "server-only";

import type { StructuredLogger } from "@/core/observability/logger";
import type { AlertPayload, AlertWebhookPort } from "@/core/ports/alert-webhook";

export interface JsonWebhookAdapterOptions {
  readonly webhookUrl?: string;
  readonly timeoutMs?: number;
  readonly fetch?: typeof globalThis.fetch;
  readonly logger?: StructuredLogger;
}

export function createJsonAlertWebhookAdapter(
  options: JsonWebhookAdapterOptions = {},
): AlertWebhookPort {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const fetchImpl = options.fetch ?? globalThis.fetch;

  return {
    async send(payload: AlertPayload): Promise<{ delivered: boolean; httpStatus?: number }> {
      const targetUrl = (options.webhookUrl ?? process.env.OPS_ALERT_WEBHOOK_URL ?? "").trim();
      if (!targetUrl) {
        return { delivered: false };
      }

      if (!targetUrl.startsWith("https://") && !targetUrl.startsWith("http://")) {
        options.logger?.warn("OPS_ALERT_WEBHOOK_URL ignored: unsupported protocol", {
          alertKey: payload.alertKey,
        });
        return { delivered: false };
      }

      try {
        const res = await fetchImpl(targetUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          options.logger?.warn("Alert webhook returned non-2xx status", {
            alertKey: payload.alertKey,
            severity: payload.severity,
            httpStatus: res.status,
          });
          return { delivered: false, httpStatus: res.status };
        }
        return { delivered: true, httpStatus: res.status };
      } catch (error) {
        options.logger?.warn("Alert webhook delivery failed", {
          alertKey: payload.alertKey,
          severity: payload.severity,
          err: error instanceof Error ? error.message : String(error),
        });
        return { delivered: false };
      }
    },
  };
}
