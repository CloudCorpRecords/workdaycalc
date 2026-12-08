/**
 * workdaycalc core: a forwarding client for the hosted
 * MCP server at https://isitabizday.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://isitabizday.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `workdaycalc error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://isitabizday.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/workdaycalc.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "list_calendars",
    "title": "List calendars",
    "description": "Shipped calendars: id, name, source URL, Saturday and Sunday rules, coverage, last verified, and changelog. us-federal-opm is the default. us-nyse covers 2026-01-01 through 2028-12-31. us-sifma covers 2026-01-01 through 2027-12-31. us-ca covers 2026-01-01 through 2026-12-31. us-ny covers 2026-01-01 through 2027-12-31. us-nyc covers 2026-01-01 through 2027-12-31.",
    "inputSchema": {
      "type": "object",
      "properties": {},
      "required": [],
      "additionalProperties": false
    }
  },
  {
    "name": "list_holidays",
    "title": "List holidays",
    "description": "Holiday rows for one year. us-federal-opm and us-fed-banking return the eleven nationwide legal public holidays. On us-fed-banking, observed is null when the legal date is a Saturday, because Friday stays open. us-nyse returns the NYSE full-day table and accepts only 2026 through 2028. us-sifma returns the SIFMA U.S. full-close table and accepts only 2026 and 2027. us-ca returns the California state-office table and accepts only 2026. us-ny returns the New York State office table and accepts only 2026 and 2027. us-nyc returns the New York City office table and accepts only 2026 and 2027. A Saturday holiday closes Friday. year is 2021 through 2100 on the federal calendars. Years after 2030 use the same rules and are not a later official table.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "year": {
          "type": "integer",
          "minimum": 2021,
          "maximum": 2100,
          "description": "Calendar year, 2021 through 2100."
        },
        "calendar": {
          "type": "string",
          "enum": [
            "us-federal-opm",
            "us-fed-banking",
            "us-nyse",
            "us-sifma",
            "us-ca",
            "us-ny",
            "us-nyc"
          ],
          "description": "Calendar id. Omit for us-federal-opm. Unknown ids are an error. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. A Saturday holiday does not close Friday. us-ny is New York State executive-branch offices for 2026 and 2027. A floating holiday stays open. us-nyc is New York City offices for 2026 and 2027. A Saturday holiday closes Friday."
        }
      },
      "required": [
        "year"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "is_business_day",
    "title": "Is business day",
    "description": "Whether a civil date is a business day, and why. Omit calendar for us-federal-opm (US federal offices). us-fed-banking is the Federal Reserve Banks schedule: a Saturday holiday does not close the preceding Friday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. fixed-income full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. Farmworkers Day is closed. Friday, July 3, 2026 stays open. us-ny is New York State executive-branch offices for 2026 and 2027. Friday, July 3, 2026 stays open. Election Day 2026 stays open. us-nyc is New York City offices for 2026 and 2027. Friday, July 3, 2026 is closed. Election Day 2026 is closed. The result includes calendar, sources, and disclaimer. Not legal, payroll, or financial advice.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "date": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "calendar": {
          "type": "string",
          "enum": [
            "us-federal-opm",
            "us-fed-banking",
            "us-nyse",
            "us-sifma",
            "us-ca",
            "us-ny",
            "us-nyc"
          ],
          "description": "Calendar id. Omit for us-federal-opm. Unknown ids are an error. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. A Saturday holiday does not close Friday. us-ny is New York State executive-branch offices for 2026 and 2027. A floating holiday stays open. us-nyc is New York City offices for 2026 and 2027. A Saturday holiday closes Friday."
        }
      },
      "required": [
        "date"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "add_business_days",
    "title": "Add business days",
    "description": "The date that is days business days after start. The start date is day 0, matching Excel WORKDAY, so days=1 always leaves the start date. days is an integer from -3660 to 3660. Omit calendar for us-federal-opm. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "start": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "days": {
          "type": "integer",
          "minimum": -3660,
          "maximum": 3660,
          "description": "Business days to add. Negative counts backward. Zero returns the start date."
        },
        "calendar": {
          "type": "string",
          "enum": [
            "us-federal-opm",
            "us-fed-banking",
            "us-nyse",
            "us-sifma",
            "us-ca",
            "us-ny",
            "us-nyc"
          ],
          "description": "Calendar id. Omit for us-federal-opm. Unknown ids are an error. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. A Saturday holiday does not close Friday. us-ny is New York State executive-branch offices for 2026 and 2027. A floating holiday stays open. us-nyc is New York City offices for 2026 and 2027. A Saturday holiday closes Friday."
        }
      },
      "required": [
        "start",
        "days"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "count_business_days",
    "title": "Count business days",
    "description": "How many business days are in the inclusive span from start through end, matching Excel NETWORKDAYS. Negative when end is earlier. The span must be 3660 days or less. Omit calendar for us-federal-opm.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "start": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "end": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "calendar": {
          "type": "string",
          "enum": [
            "us-federal-opm",
            "us-fed-banking",
            "us-nyse",
            "us-sifma",
            "us-ca",
            "us-ny",
            "us-nyc"
          ],
          "description": "Calendar id. Omit for us-federal-opm. Unknown ids are an error. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. A Saturday holiday does not close Friday. us-ny is New York State executive-branch offices for 2026 and 2027. A floating holiday stays open. us-nyc is New York City offices for 2026 and 2027. A Saturday holiday closes Friday."
        }
      },
      "required": [
        "start",
        "end"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "roll_date",
    "title": "Roll to a business day",
    "description": "Stay on date when it is already a business day. Otherwise move to the nearest business day in direction next or previous. This is not Excel WORKDAY, and it does not decide whether a filing is timely. Omit calendar for us-federal-opm.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "date": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "direction": {
          "type": "string",
          "enum": [
            "next",
            "previous"
          ],
          "description": "next walks forward. previous walks backward."
        },
        "calendar": {
          "type": "string",
          "enum": [
            "us-federal-opm",
            "us-fed-banking",
            "us-nyse",
            "us-sifma",
            "us-ca",
            "us-ny",
            "us-nyc"
          ],
          "description": "Calendar id. Omit for us-federal-opm. Unknown ids are an error. us-fed-banking keeps Reserve Banks open on the Friday before a Saturday holiday. us-nyse is NYSE full-day holidays for 2026 through 2028. us-sifma is SIFMA recommended U.S. full closes for 2026 and 2027. An early close stays open. us-ca is California state offices for 2026. A Saturday holiday does not close Friday. us-ny is New York State executive-branch offices for 2026 and 2027. A floating holiday stays open. us-nyc is New York City offices for 2026 and 2027. A Saturday holiday closes Friday."
        }
      },
      "required": [
        "date",
        "direction"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "frcp_6a_deadline",
    "title": "FRCP 6(a) deadline",
    "description": "Count a period stated in days under Fed. R. Civ. P. 6(a)(1). Exclude the trigger day. Count every calendar day, including intermediate Saturdays, Sundays, and legal holidays. Roll only the last day. direction is after or before. days is an integer from 1 to 3660. There is no calendar argument. Legal holidays are the Rule 6(a)(6)(A) days on the federal-office observed weekday, including Juneteenth. This is not Excel WORKDAY. It does not apply state holidays, one-off holidays, clerk inaccessibility, Good Friday, or Inauguration Day, and it does not decide whether a filing is timely.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "trigger": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "description": "Civil date, YYYY-MM-DD. Not a timestamp."
        },
        "days": {
          "type": "integer",
          "minimum": 1,
          "maximum": 3660,
          "description": "Days to count. Integer from 1 to 3660. Zero and negative values are rejected."
        },
        "direction": {
          "type": "string",
          "enum": [
            "after",
            "before"
          ],
          "description": "after counts forward. before counts backward. next and previous are rejected."
        }
      },
      "required": [
        "trigger",
        "days",
        "direction"
      ],
      "additionalProperties": false
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `workdaycalc error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class WorkdaycalcClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "workdaycalc", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): WorkdaycalcClient {
  return new WorkdaycalcClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new WorkdaycalcClient(deps).callTool(name, args);
}
