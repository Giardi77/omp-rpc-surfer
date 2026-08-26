import { isRpcFrame, type RpcFrame, type RpcTransport } from "./transport";

export class WebSocketTransport implements RpcTransport {
	constructor(private readonly ws: WebSocket) {}

	send(frame: unknown): void {
		this.ws.send(JSON.stringify(frame));
	}

	onFrame(handler: (frame: RpcFrame) => void): () => void {
		const listener = (event: MessageEvent) => {
			try {
				const parsed: unknown = JSON.parse(String(event.data));
				if (isRpcFrame(parsed)) handler(parsed);
			} catch {
				// ignore non-JSON
			}
		};
		this.ws.addEventListener("message", listener);
		return () => this.ws.removeEventListener("message", listener);
	}

	close(): void {
		if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
			this.ws.close();
		}
	}
}
