import crypto from "crypto";

// Cliente de la API de Bitunix.
// Firma: sign = sha256( sha256(nonce + timestamp + apiKey + queryParams + body) + secret )
// - queryParams: claves ordenadas ASCII ascendente, concatenadas clave+valor SIN separadores
// - body: JSON compacto (sin espacios); cadena vacía en GET
// Docs: https://www.bitunix.com/api-docs/

const SPOT_BASE = "https://openapi.bitunix.com";
const FUTURES_BASE = "https://fapi.bitunix.com";

function sha256Hex(s: string) {
  return crypto.createHash("sha256").update(s, "utf8").digest("hex");
}

export class BitunixClient {
  constructor(private apiKey: string, private secret: string) {}

  private async request<T>(
    base: string,
    method: "GET" | "POST",
    path: string,
    params: Record<string, string | number> = {},
    body?: unknown
  ): Promise<T> {
    const nonce = crypto.randomBytes(16).toString("hex"); // 32 chars
    const timestamp = String(Date.now());

    const queryParams = Object.keys(params)
      .sort()
      .map((k) => `${k}${params[k]}`)
      .join("");
    const bodyStr = body !== undefined ? JSON.stringify(body) : "";

    const digest = sha256Hex(nonce + timestamp + this.apiKey + queryParams + bodyStr);
    const sign = sha256Hex(digest + this.secret);

    const qs = Object.keys(params).length
      ? "?" +
        Object.entries(params)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
          .join("&")
      : "";

    const res = await fetch(base + path + qs, {
      method,
      headers: {
        "api-key": this.apiKey,
        nonce,
        timestamp,
        sign,
        "Content-Type": "application/json",
      },
      body: bodyStr || undefined,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Bitunix HTTP ${res.status} en ${path}: ${await res.text()}`);
    }
    const json = (await res.json()) as { code: number; msg: string; data: T };
    if (json.code !== 0) {
      throw new Error(`Bitunix error ${json.code} en ${path}: ${json.msg}`);
    }
    return json.data;
  }

  // ---- Spot ----

  /** Balances de la cuenta spot */
  spotBalances() {
    return this.request<{ coin: string; balance: string; balanceLocked: string }[]>(
      SPOT_BASE,
      "GET",
      "/api/spot/v1/user/account"
    );
  }

  /**
   * Ledger completo de fondos (endpoint "Tax Filing").
   * Las comisiones de partner aparecen con dataTypeCode REFERRAL_COMMISSION.
   * startTime/endTime en ISO8601 UTC, ventana máxima de 365 días, pageSize máx 1000.
   */
  taxFilingPage(opts: {
    startTime: string;
    endTime: string;
    dataTypeCodes?: string[];
    page?: number;
    pageSize?: number;
  }) {
    return this.request<{
      total: number;
      current: number;
      size: number;
      pages: number;
      records: TaxRecord[];
    }>(SPOT_BASE, "POST", "/api/spot/v1/tax/filing/page", {}, {
      startTime: opts.startTime,
      endTime: opts.endTime,
      ...(opts.dataTypeCodes ? { dataTypeCodes: opts.dataTypeCodes } : {}),
      page: opts.page ?? 1,
      pageSize: opts.pageSize ?? 1000,
    });
  }

  // ---- Futuros ----

  /** Cuenta de futuros (equity, margen, PnL no realizado) */
  futuresAccount(marginCoin = "USDT") {
    return this.request<FuturesAccount>(FUTURES_BASE, "GET", "/api/v1/futures/account", {
      marginCoin,
    });
  }

  /** Historial de posiciones cerradas (paginado con skip/limit, máx 100) */
  historyPositions(opts: { startTime?: number; endTime?: number; skip?: number; limit?: number } = {}) {
    const params: Record<string, string | number> = {
      skip: opts.skip ?? 0,
      limit: opts.limit ?? 100,
    };
    if (opts.startTime) params.startTime = opts.startTime;
    if (opts.endTime) params.endTime = opts.endTime;
    return this.request<{ positionList: HistoryPosition[]; total: string | number }>(
      FUTURES_BASE,
      "GET",
      "/api/v1/futures/position/get_history_positions",
      params
    );
  }
}

export type TaxRecord = {
  date: string;
  labelEn: string;
  typeId: string | number;
  account: string;
  incomingAsset: string | null;
  incomingAmount: string | null;
  outgoingAsset: string | null;
  outgoingAmount: string | null;
  feeAsset: string | null;
  feeAmount: string | null;
  referenceId: string | null;
  comment: string | null;
};

export type FuturesAccount = {
  available: string;
  frozen: string;
  margin: string;
  transfer: string;
  positionMode: string;
  crossUnrealizedPNL: string;
  isolationUnrealizedPNL: string;
  bonus: string;
};

export type HistoryPosition = {
  positionId: string;
  symbol: string;
  maxQty: string;
  entryPrice: string;
  closePrice: string;
  side: "LONG" | "SHORT";
  marginMode: string;
  positionMode: string;
  leverage: string | number;
  fee: string;
  funding: string;
  realizedPNL: string;
  liqPrice: string;
  ctime: string | number;
  mtime: string | number;
};

/** Equity total de futuros a partir de la respuesta de cuenta */
export function futuresEquity(a: FuturesAccount): number {
  return (
    parseFloat(a.available || "0") +
    parseFloat(a.frozen || "0") +
    parseFloat(a.margin || "0") +
    parseFloat(a.crossUnrealizedPNL || "0") +
    parseFloat(a.isolationUnrealizedPNL || "0")
  );
}
