import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import type {
	RpcAvailableSlashCommand,
	RpcCommand,
	RpcExtensionUIResponse,
	RpcResponse,
	RpcSessionState,
} from "@oh-my-pi/pi-coding-agent";
import type { RpcFrame, RpcTransport } from "./transport";

export type RpcSnapshot = {
	state: RpcSessionState;
	messages: AgentMessage[];
	commands: RpcAvailableSlashCommand[];
};

type Pending = {
	resolve: (frame: RpcResponse) => void;
	reject: (error: Error) => void;
};

export class AttachRpc {
	commands: RpcAvailableSlashCommand[] = [];
	#pending = new Map<string, Pending>();
	#nextId = 0;
	#unsub: () => void;
	#commandListeners: Array<(commands: RpcAvailableSlashCommand[]) => void> = [];
	#frameListeners: Array<(frame: RpcFrame) => void> = [];

	constructor(private readonly transport: RpcTransport) {
		this.#unsub = transport.onFrame(frame => this.#onFrame(frame));
	}

	onCommands(listener: (commands: RpcAvailableSlashCommand[]) => void): () => void {
		this.#commandListeners.push(listener);
		return () => {
			this.#commandListeners = this.#commandListeners.filter(l => l !== listener);
		};
	}

	onFrame(listener: (frame: RpcFrame) => void): () => void {
		this.#frameListeners.push(listener);
		return () => {
			this.#frameListeners = this.#frameListeners.filter(l => l !== listener);
		};
	}

	async snapshot(): Promise<RpcSnapshot> {
		const stateRes = await this.request({ type: "get_state" });
		if (!stateRes.success || stateRes.command !== "get_state") {
			throw new Error(String(stateRes.success === false ? stateRes.error : "get_state failed"));
		}
		const messages = await this.#loadMessages();
		this.commands = await this.#loadCommands();
		this.#emitCommands();
		return { state: stateRes.data, messages, commands: this.commands };
	}

	async prompt(message: string): Promise<void> {
		const response = await this.request({ type: "prompt", message });
		if (response.success === false) throw new Error(String(response.error ?? "prompt failed"));
	}

	async abort(): Promise<void> {
		const response = await this.request({ type: "abort" });
		if (response.success === false) throw new Error(String(response.error ?? "abort failed"));
	}

	answerExtensionUi(response: RpcExtensionUIResponse): void {
		this.#send(response);
	}

	close(): void {
		this.#unsub();
		for (const pending of this.#pending.values()) {
			pending.reject(new Error("Attach closed"));
		}
		this.#pending.clear();
		this.transport.close();
	}

	async request(body: RpcCommand, timeoutMs = 15_000): Promise<RpcResponse> {
		const id = `req_${++this.#nextId}`;
		this.#send({ ...body, id });
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				this.#pending.delete(id);
				reject(new Error(`RPC timed out: ${body.type}`));
			}, timeoutMs);
			this.#pending.set(id, {
				resolve: response => {
					clearTimeout(timer);
					resolve(response);
				},
				reject: error => {
					clearTimeout(timer);
					reject(error);
				},
			});
		});
	}

	#send(frame: RpcCommand | RpcExtensionUIResponse): void {
		if (frame.type === "set_host_tools" || frame.type === "set_host_uri_schemes") {
			throw new Error("Surfer does not register laptop host tools or URI schemes");
		}
		this.transport.send(frame);
	}

	#onFrame(frame: RpcFrame): void {
		if (frame.type === "response" && typeof frame.id === "string") {
			const pending = this.#pending.get(frame.id);
			if (pending) {
				this.#pending.delete(frame.id);
				pending.resolve(frame);
				return;
			}
		}
		if (frame.type === "available_commands_update") {
			this.commands = readCommands(frame.commands);
			this.#emitCommands();
		}
		for (const listener of this.#frameListeners) listener(frame);
	}

	#emitCommands(): void {
		for (const listener of this.#commandListeners) listener(this.commands);
	}

	async #loadMessages(): Promise<AgentMessage[]> {
		const first = await this.request({ type: "get_messages_page", limit: 100 });
		if (!first.success || first.command !== "get_messages_page") {
			return this.#legacyMessages();
		}
		const messages = [...first.data.messages];
		let cursor = first.data.nextCursor;
		while (cursor) {
			const page = await this.request({ type: "get_messages_page", cursor, limit: 100 });
			if (!page.success || page.command !== "get_messages_page") return this.#legacyMessages();
			messages.push(...page.data.messages);
			cursor = page.data.nextCursor;
		}
		return messages;
	}

	async #legacyMessages(): Promise<AgentMessage[]> {
		const res = await this.request({ type: "get_messages" });
		if (!res.success || res.command !== "get_messages") return [];
		return res.data.messages;
	}

	async #loadCommands(): Promise<RpcAvailableSlashCommand[]> {
		const res = await this.request({ type: "get_available_commands" });
		if (!res.success || res.command !== "get_available_commands") return [];
		return readCommands(res.data.commands);
	}
}

const COMMAND_SOURCES = new Set(["builtin", "skill", "extension", "custom", "mcp_prompt", "file"]);

export function readCommands(value: unknown): RpcAvailableSlashCommand[] {
	if (!Array.isArray(value)) return [];
	const commands: RpcAvailableSlashCommand[] = [];
	for (const item of value) {
		if (item === null || typeof item !== "object" || Array.isArray(item)) continue;
		const rec = item as Record<string, unknown>;
		if (typeof rec.name !== "string") continue;
		const source = typeof rec.source === "string" && COMMAND_SOURCES.has(rec.source) ? rec.source : "builtin";
		const input = rec.input;
		commands.push({
			name: rec.name.replace(/^\//, ""),
			description: typeof rec.description === "string" ? rec.description : undefined,
			aliases: Array.isArray(rec.aliases) ? rec.aliases.filter((a): a is string => typeof a === "string") : undefined,
			input:
				input !== null &&
				typeof input === "object" &&
				!Array.isArray(input) &&
				typeof (input as { hint?: unknown }).hint === "string"
					? { hint: (input as { hint: string }).hint }
					: undefined,
			source: source as RpcAvailableSlashCommand["source"],
		});
	}
	return commands;
}
