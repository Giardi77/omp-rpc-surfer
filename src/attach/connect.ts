export class AttachHeldError extends Error {
	constructor() {
		super("Attach already held. Drop the existing Surfer and retry.");
		this.name = "AttachHeldError";
	}
}

function isAttachHeldClose(code: number, reason: string): boolean {
	return code === 4000 || code === 1008 || /already held/i.test(reason);
}

export function connectAttach(url: string): Promise<WebSocket> {
	if (!/^wss?:\/\//i.test(url)) {
		return Promise.reject(new Error(`Attach url must be ws:// or wss:// (got ${url})`));
	}
	const ws = new WebSocket(url);
	return new Promise((resolve, reject) => {
		let settled = false;
		let opened = false;
		const timer = setTimeout(() => finish(() => reject(new Error(`Could not Attach to ${url}`))), 5000);
		const finish = (fn: () => void) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			fn();
		};
		ws.addEventListener("open", () => {
			opened = true;
			// Exclusive Attach is refused after upgrade. Wait a macrotask so a
			// close 4000 (or a bun:test 1006 stand-in) is not mistaken for success.
			setTimeout(() => {
				if (!settled && ws.readyState === WebSocket.OPEN) finish(() => resolve(ws));
			}, 50);
		});
		ws.addEventListener("close", event => {
			const code = Number(event.code);
			const reason = String(event.reason ?? "");
			if (isAttachHeldClose(code, reason) || opened) {
				finish(() => reject(new AttachHeldError()));
				return;
			}
			finish(() => reject(new Error(`Could not Attach to ${url} (close ${code}: ${reason})`)));
		});
	});
}
