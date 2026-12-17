import { redactSecretsInText } from "../lib/mask-secret.js";

export const DEFAULT_API_BASE = "https://graphmyanything.com/api/v1";

export function resolveApiBase(): string {
  const custom = process.env.GRAPHMYANYTHING_API_BASE?.trim();
  return custom ? custom.replace(/\/$/, "") : DEFAULT_API_BASE;
}

export type HostedClientOptions = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export class HostedApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "HostedApiError";
  }
}

export class HostedClient {
  private readonly base: string;
  private key: string;
  private readonly fetchFn: typeof fetch;

  constructor(opts: HostedClientOptions) {
    this.base = (opts.baseUrl ?? resolveApiBase()).replace(/\/$/, "");
    this.key = opts.apiKey;
    this.fetchFn = opts.fetchImpl ?? fetch;
  }

  getApiKey(): string {
    return this.key;
  }

  setApiKey(apiKey: string): void {
    this.key = apiKey;
  }

  private headers(json = true): HeadersInit {
    const h: Record<string, string> = {
      Authorization: `Bearer ${this.key}`,
    };
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  private async parse<T>(res: Response): Promise<T> {
    const text = await res.text();
    let body: unknown = text;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    if (!res.ok) {
      const msg =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof (body as { error: unknown }).error === "string"
          ? (body as { error: string }).error
          : `HTTP ${res.status}`;
      throw new HostedApiError(redactSecretsInText(msg), res.status, body);
    }
    return body as T;
  }

  async deviceStart(): Promise<{
    device_code: string;
    user_code: string;
    verification_uri: string;
    interval: number;
    expires_in: number;
  }> {
    const res = await this.fetchFn(`${this.base}/device/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    return this.parse(res);
  }

  async deviceToken(deviceCode: string): Promise<
    | { status: "pending" }
    | { status: "slow_down" }
    | { status: "expired" }
    | { status: "authorized"; api_key: string; account_email?: string }
  > {
    const res = await this.fetchFn(`${this.base}/device/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_code: deviceCode }),
    });
    const text = await res.text();
    let body: Record<string, unknown> = {};
    try {
      body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      /* non-JSON body */
    }
    const key =
      typeof body.access_token === "string"
        ? body.access_token
        : typeof body.api_key === "string"
          ? body.api_key
          : undefined;
    if (res.ok && key) {
      const account_email =
        typeof body.account_email === "string"
          ? body.account_email
          : undefined;
      return { status: "authorized", api_key: key, account_email };
    }
    // RFC 8628-style polling errors (the server answers 428/400 with an error code).
    const err = typeof body.error === "string" ? body.error : "";
    if (err === "authorization_pending" || body.status === "pending") {
      return { status: "pending" };
    }
    if (err === "slow_down") return { status: "slow_down" };
    if (err === "expired_token" || err === "invalid_grant") {
      return { status: "expired" };
    }
    throw new HostedApiError(
      redactSecretsInText(err || `HTTP ${res.status}`),
      res.status,
      body,
    );
  }

  async getAccount(): Promise<{
    plan: string;
    email?: string;
    limits: { points?: number; metrics?: number; window_days?: number; live_links?: number };
    usage?: { points?: number; metrics?: number };
  }> {
    const res = await this.fetchFn(`${this.base}/account`, {
      headers: this.headers(false),
    });
    return this.parse(res);
  }

  async trackBatch(
    points: {
      metric: string;
      ts: number;
      value: number;
      tags?: Record<string, string>;
    }[],
  ): Promise<{ written: number; replaced: number }> {
    const res = await this.fetchFn(`${this.base}/track/batch`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ points }),
    });
    return this.parse(res);
  }

  async track(args: {
    metric: string;
    value?: number;
    points?: { value: number; ts?: number; tags?: Record<string, string> }[];
    tags?: Record<string, string>;
  }): Promise<{ ok: true; metric: string; written: number; replaced: number }> {
    const res = await this.fetchFn(`${this.base}/track`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(args),
    });
    return this.parse(res);
  }

  async forget(args: {
    metric: string;
    ts?: number;
    from?: number;
    to?: number;
    all?: boolean;
    confirm?: boolean;
  }): Promise<{ ok: true; metric: string; deleted: number }> {
    const res = await this.fetchFn(`${this.base}/forget`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(args),
    });
    return this.parse(res);
  }

  private queryString(params: Record<string, string | number | boolean | undefined>): string {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined) continue;
      q.set(k, String(v));
    }
    const s = q.toString();
    return s ? `?${s}` : "";
  }

  private seriesQueryString(
    args: {
      metric?: string;
      metrics?: string[];
      series?: { name: string; label?: string; color?: string }[];
      range?: string;
      [key: string]: string | number | boolean | undefined | string[] | { name: string; label?: string; color?: string }[] | undefined;
    },
    extraKeys: string[] = [],
  ): string {
    const q = new URLSearchParams();
    if (args.series && args.series.length > 0) {
      q.set("series", JSON.stringify(args.series));
    } else if (args.metrics && args.metrics.length > 0) {
      for (const m of args.metrics) q.append("metrics", m);
    } else if (args.metric) {
      q.set("metric", args.metric);
    }
    for (const key of extraKeys) {
      const v = args[key];
      if (v === undefined || Array.isArray(v) || typeof v === "object") continue;
      q.set(key, String(v));
    }
    const s = q.toString();
    return s ? `?${s}` : "";
  }

  async query(args: {
    metric: string;
    range?: string;
    token_budget?: number;
    points?: number | "auto";
    also_chart?: boolean;
  }): Promise<Record<string, unknown>> {
    const res = await this.fetchFn(
      `${this.base}/query${this.queryString(args as Record<string, string | number | boolean | undefined>)}`,
      { headers: this.headers(false) },
    );
    return this.parse(res);
  }

  async insight(args: {
    metric?: string;
    metrics?: string[];
    series?: { name: string; label?: string; color?: string }[];
    range?: string;
  }): Promise<Record<string, unknown>> {
    const res = await this.fetchFn(
      `${this.base}/insight${this.seriesQueryString(args, ["range"])}`,
      { headers: this.headers(false) },
    );
    return this.parse(res);
  }

  async listSchedules(): Promise<{
    schedules: Record<string, unknown>[];
    limits: { used: number; max: number; plan: string };
  }> {
    const res = await this.fetchFn(`${this.base}/schedules`, {
      headers: this.headers(false),
    });
    return this.parse(res);
  }

  async testSchedule(input: {
    source_type: string;
    source_config: Record<string, unknown>;
    secret?: string;
  }): Promise<{
    ok: boolean;
    value?: number;
    raw_preview?: string;
    elapsed_ms?: number;
    error?: string;
  }> {
    const res = await this.fetchFn(`${this.base}/schedules/test`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    return this.parse(res);
  }

  async createSchedule(input: {
    metric: string;
    source_type: string;
    source_config: Record<string, unknown>;
    secret?: string;
    cadence?: "daily";
    run_now?: boolean;
  }): Promise<{
    schedule: Record<string, unknown>;
    initial_run?: Record<string, unknown>;
  }> {
    const res = await this.fetchFn(`${this.base}/schedules`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    return this.parse(res);
  }

  async updateSchedule(
    id: string,
    input: {
      enabled?: boolean;
      source_config?: Record<string, unknown>;
      secret?: string;
    },
  ): Promise<{ schedule: Record<string, unknown> }> {
    const res = await this.fetchFn(`${this.base}/schedules/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    return this.parse(res);
  }

  async deleteSchedule(id: string): Promise<{ ok: true; id: string }> {
    const res = await this.fetchFn(`${this.base}/schedules/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: this.headers(false),
    });
    return this.parse(res);
  }

  async runSchedule(id: string): Promise<{
    ok: boolean;
    value?: number;
    ts?: number;
    error?: string;
    schedule: Record<string, unknown>;
  }> {
    const res = await this.fetchFn(
      `${this.base}/schedules/${encodeURIComponent(id)}/run`,
      {
        method: "POST",
        headers: this.headers(),
        body: "{}",
      },
    );
    return this.parse(res);
  }

  async chart(args: {
    metric?: string;
    metrics?: string[];
    series?: { name: string; label?: string; color?: string }[];
    metric_labels?: Record<string, string>;
    range?: string;
    type?: string;
    theme?: string;
    labels?: string;
    align?: string;
    x?: string;
    title?: string;
    y_label?: string;
  width?: number;
  height?: number;
    color?: string;
    colors?: string[];
    share?: boolean;
  }): Promise<Record<string, unknown>> {
    const res = await this.fetchFn(
      `${this.base}/chart${this.seriesQueryString(
        {
          ...args,
          metric_labels: args.metric_labels
            ? JSON.stringify(args.metric_labels)
            : undefined,
          colors: args.colors ? JSON.stringify(args.colors) : undefined,
        },
        [
        "range",
        "type",
        "theme",
        "labels",
        "align",
        "x",
        "title",
        "y_label",
        "width",
        "height",
        "color",
        "colors",
        "share",
      ])}`,
      { headers: this.headers(false) },
    );
    return this.parse(res);
  }
}