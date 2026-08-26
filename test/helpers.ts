import { isRpcFrame, type RpcFrame, type RpcTransport } from "../src/attach/transport";

export function wait(ms: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, ms));
}

export async function waitForText(
	get: () => string | Promise<string>,
	match: string | RegExp,
	timeoutMs = 2000,
): Promise<string> {
	const start = Date.now();
	let last = "";
	while (Date.now() - start < timeoutMs) {
		last = await get();
		if (typeof match === "string" ? last.includes(match) : match.test(last)) return last;
		await wait(20);
	}
	throw new Error(`never saw ${String(match)} in: ${last}`);
}

export function collectWriter(): { chunks: string[]; write: (s: string) => void; text: () => string } {
	const chunks: string[] = [];
	return {
		chunks,
		write: (s: string) => {
			chunks.push(s);
		},
		text: () => chunks.join(""),
	};
}

export class FakeTransport implements RpcTransport {
	sent: RpcFrame[] = [];
	#handlers: Array<(frame: RpcFrame) => void> = [];

	send(frame: unknown): void {
		if (isRpcFrame(frame)) this.sent.push(frame);
	}

	onFrame(handler: (frame: RpcFrame) => void): () => void {
		this.#handlers.push(handler);
		return () => {
			this.#handlers = this.#handlers.filter(h => h !== handler);
		};
	}

	emit(frame: RpcFrame): void {
		for (const handler of this.#handlers) handler(frame);
	}

	close(): void {}
}

export function respondTo(
	transport: FakeTransport,
	predicate: (frame: RpcFrame) => boolean,
	data: Record<string, unknown>,
): void {
	const check = () => {
		const last = transport.sent.at(-1);
		if (!last || !predicate(last)) return;
		transport.emit({
			id: "id" in last && typeof last.id === "string" ? last.id : undefined,
			type: "response",
			command: last.type,
			success: true,
			...data,
		} as RpcFrame);
	};
	const original = transport.send.bind(transport);
	transport.send = (frame: unknown) => {
		original(frame);
		queueMicrotask(check);
	};
}

export async function waitForFrame(
	ws: WebSocket,
	match: (frame: Record<string, unknown>) => boolean,
	timeoutMs = 3000,
): Promise<Record<string, unknown>> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("timed out waiting for frame")), timeoutMs);
		const onMessage = (event: MessageEvent) => {
			let frame: Record<string, unknown>;
			try {
				const parsed: unknown = JSON.parse(String(event.data));
				if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return;
				frame = parsed as Record<string, unknown>;
			} catch {
				return;
			}
			if (!match(frame)) return;
			clearTimeout(timer);
			ws.removeEventListener("message", onMessage);
			resolve(frame);
		};
		ws.addEventListener("message", onMessage);
	});
}

export function closeWs(ws: WebSocket): Promise<void> {
	if (ws.readyState === WebSocket.CLOSED) return Promise.resolve();
	return new Promise(resolve => {
		ws.addEventListener("close", () => resolve(), { once: true });
		ws.close();
	});
}
