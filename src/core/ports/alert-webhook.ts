export type AlertSeverity = "P1" | "P2" | "recovery";

export interface AlertPayload {
  alertKey: string;
  severity: AlertSeverity;
  title: string;
  summary: string;
  occurredAt: string;
  details?: Record<string, string | number | boolean>;
}

export interface AlertWebhookPort {
  send(payload: AlertPayload): Promise<{ delivered: boolean; httpStatus?: number }>;
}
