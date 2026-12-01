// Talks to the optional pairing service beside Immich (pair-service/,
// ADR 0024): finds it from the server address, starts a pairing, and checks
// for the phone's answer. Chromium 63 can't abort a fetch, so each request
// stops waiting after a timeout instead.

// A pairing lasts until the service reports it expired (10 minutes).
export type StartedPairing = {
  code: string;
  // The address the QR code opens on the phone.
  pairUrl: string;
  pollIntervalMs: number;
  pollSecret: string;
};

export type PairingCheck =
  | { status: "waiting" }
  | { apiKey: string; status: "approved"; userName: string }
  | { status: "expired" };

export type PairClient = {
  // The service's address for an Immich server, or null when it has none.
  find(serverUrl: string): Promise<string | null>;
  poll(serviceUrl: string, pollSecret: string): Promise<PairingCheck>;
  start(serviceUrl: string, deviceName: string): Promise<StartedPairing>;
};

type PairClientOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

// Where a pairing service may be: at /tv-pair on the server's own address
// (a reverse proxy routes it), or on port 2284 of the same host (no proxy).
export function readPairServiceCandidates(serverUrl: string): string[] {
  const base = serverUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/i, "");
  const candidates = [`${base}/tv-pair`];

  try {
    const url = new URL(base);
    const sidePort = `http://${url.hostname}:2284/tv-pair`;

    if (candidates.indexOf(sidePort) === -1) {
      candidates.push(sidePort);
    }
  } catch {
    // Not an address; only the first candidate, which will simply fail.
  }

  return candidates;
}

export function createPairClient(options: PairClientOptions = {}): PairClient {
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? 8000;

  function request(url: string, body?: unknown): Promise<{ data: unknown; status: number }> {
    const call = fetchImpl(url, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      method: body === undefined ? "GET" : "POST"
    }).then((response) =>
      response.json().then(
        (data: unknown) => ({ data, status: response.status }),
        () => ({ data: null, status: response.status })
      )
    );

    return new Promise((resolve, reject) => {
      const timerId = setTimeout(
        () => reject(new Error("The pairing service did not respond in time.")),
        timeoutMs
      );

      call.then(
        (result) => {
          clearTimeout(timerId);
          resolve(result);
        },
        (error: unknown) => {
          clearTimeout(timerId);
          reject(error);
        }
      );
    });
  }

  return {
    async find(serverUrl) {
      for (const candidate of readPairServiceCandidates(serverUrl)) {
        try {
          const { data, status } = await request(`${candidate}/api/info`);
          const info = readObject(data);

          if (status === 200 && info.service === "immich-tv-pair" && info.protocol === 1) {
            return candidate;
          }
        } catch {
          // Not there; try the next place.
        }
      }

      return null;
    },
    async poll(serviceUrl, pollSecret) {
      const { data, status } = await request(`${serviceUrl}/api/pairings/poll`, { pollSecret });
      const body = readObject(data);

      if (status === 404) {
        return { status: "expired" };
      }

      if (status === 200 && body.status === "waiting") {
        return { status: "waiting" };
      }

      if (
        status === 200 &&
        body.status === "approved" &&
        typeof body.apiKey === "string" &&
        body.apiKey
      ) {
        return {
          apiKey: body.apiKey,
          status: "approved",
          userName: typeof body.userName === "string" ? body.userName : ""
        };
      }

      throw new Error(
        readError(body) ?? "The pairing service sent an answer the TV couldn't read."
      );
    },
    async start(serviceUrl, deviceName) {
      const { data, status } = await request(`${serviceUrl}/api/pairings`, { deviceName });
      const body = readObject(data);

      if (
        status !== 201 ||
        typeof body.code !== "string" ||
        typeof body.pairUrl !== "string" ||
        typeof body.pollSecret !== "string"
      ) {
        throw new Error(readError(body) ?? "The pairing service couldn't start pairing.");
      }

      const interval = typeof body.pollIntervalSeconds === "number" ? body.pollIntervalSeconds : 2;

      return {
        code: body.code,
        pairUrl: body.pairUrl,
        pollIntervalMs: Math.min(10, Math.max(1, interval)) * 1000,
        pollSecret: body.pollSecret
      };
    }
  };
}

function readObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function readError(body: Record<string, unknown>): string | null {
  return typeof body.error === "string" && body.error ? body.error : null;
}
