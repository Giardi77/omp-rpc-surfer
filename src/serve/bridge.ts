import { networkInterfaces } from "node:os";
import { attachUrls, type LanIface } from "./lan-urls";
import { parseProtocolLine, pumpLines } from "./jsonl";
import {
	asSpawned,
	MissingOmpError,
	resolveOmpFromPath,
	spawnOmp,
	type SpawnedChild,
	writeChildFrame,
} from "./spawn";
import type { Subprocess } from "bun";

export type LineWriter = { write: (s: string) => unknown };

export type BridgeOptions = {
	spawnChild?: () => SpawnedChild | Subprocess;
	resolveOmp?: () => string | null;
	ompArgs?: string[];
	cwd?: string;
	hostname?: string;
	port?: number;
	stdout?: LineWriter;
	stderr?: LineWriter;
	networkInterfaces?: () => NodeJS.Dict<LanIface[] | undefined>;
	signal?: AbortSignal;
};

export type Bridge = {
	port: number;
	urls: string[];
	stop: () => Promise<void>;
	closed: Promise<void>;
};

type AttachSocket = {
	send: (data: string) => void;
	close: (code?: number, reason?: string) => void;
	readyState: number;
};

export async function startBridge(options: BridgeOptions = {}): Promise<Bridge> {
	const out = options.stdout ?? process.stdout;
	const err = options.stderr ?? process.stderr;
	const child = spawnRpcInstance(options);

	let attach: AttachSocket | null = null;

	const server = Bun.serve<undefined>({
		hostname: options.hostname ?? "0.0.0.0",
		port: options.port ?? 0,
		idleTimeout: 0,
		fetch(req, srv) {
			if (req.headers.get("Upgrade")?.toLowerCase() === "websocket") {
				if (srv.upgrade(req)) return undefined as unknown as Response;
				return new Response("WebSocket upgrade failed\n", { status: 500 });
			}
			return new Response("omp-rpc-surfer Bridge. Attach with a WebSocket.\n", { status: 200 });
		},
		websocket: {
			maxPayloadLength: 2 * 1024 * 1024,
			open(ws) {
				if (attach) {
					// Close after the handshake so the Surfer sees 4000 instead of 1006.
					setTimeout(() => ws.close(4000, "Attach already held"), 0);
					return;
				}
				attach = ws;
			},
			message(_ws, message) {
				if (_ws !== attach) return;
				const text = typeof message === "string" ? message : new TextDecoder().decode(message);
				if (!text.trim()) return;
				writeChildFrame(child, text);
			},
			close(ws) {
				if (attach === ws) attach = null;
			},
		},
	});

	let stopped = false;
	let resolveClosed: () => void;
	const closed = new Promise<void>(resolve => {
		resolveClosed = resolve;
	});

	const port = server.port;
	if (typeof port !== "number") {
		server.stop(true);
		throw new Error("Bridge did not bind a TCP port");
	}
	const urls = attachUrls(port, options.networkInterfaces?.() ?? networkInterfaces());
	out.write(`Attach:\n${urls.map(url => `  ${url}`).join("\n")}\n\nWaiting for Attach. Ctrl-C stops Serve and kills the RPC instance.\n`);

	const stdoutPump = pumpLines(child.stdout, line => {
		const frame = parseProtocolLine(line);
		if (frame) {
			if (attach && attach.readyState === 1) {
				attach.send(line);
			}
			return;
		}
		if (line.length > 0) out.write(`${line}\n`);
	});

	const stderrPump = child.stderr
		? pumpLines(child.stderr, line => {
				if (line.length > 0) err.write(`${line}\n`);
			})
		: Promise.resolve();

	const stop = async () => {
		if (stopped) return;
		stopped = true;
		options.signal?.removeEventListener("abort", onAbort);
		attach?.close(1001, "Serve stopping");
		attach = null;
		server.stop(true);
		try {
			child.kill("SIGTERM");
		} catch {
			// already gone
		}
		await Promise.race([child.exited, Bun.sleep(1000)]);
		if (child.exitCode === null && !child.killed) {
			try {
				child.kill("SIGKILL");
			} catch {
				// already gone
			}
			await child.exited.catch(() => {});
		}
		await Promise.allSettled([stdoutPump, stderrPump]);
		resolveClosed();
	};

	const onAbort = () => {
		void stop();
	};
	options.signal?.addEventListener("abort", onAbort, { once: true });

	void child.exited.then(async code => {
		if (stopped) return;
		err.write(`RPC instance exited (${code}).\n`);
		await stop();
	});

	return {
		port,
		urls,
		stop,
		closed,
	};
}

function spawnRpcInstance(options: BridgeOptions): SpawnedChild {
	if (options.spawnChild) {
		return asSpawned(options.spawnChild() as Subprocess);
	}
	const resolve = options.resolveOmp ?? resolveOmpFromPath;
	const omp = resolve();
	if (!omp) throw new MissingOmpError();
	return spawnOmp(omp, options.ompArgs ?? [], options.cwd ?? process.cwd());
}
