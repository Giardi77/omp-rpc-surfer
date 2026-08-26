import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import {
	AssistantMessageComponent,
	ToolExecutionComponent,
	UserMessageComponent,
} from "@oh-my-pi/pi-coding-agent/modes/components";
import { theme } from "@oh-my-pi/pi-coding-agent/modes/theme/theme";
import { Container, Text, type TUI } from "@oh-my-pi/pi-tui";
import type { RpcFrame } from "./transport";

/** Tool cards must not read laptop files. The RPC instance cwd is not here. */
export const REMOTE_FILES_UNAVAILABLE = "/omp-rpc-instance";

function textOf(message: AgentMessage): string {
	const content = "content" in message ? message.content : undefined;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.filter((block): block is { type: "text"; text: string } => {
			return (
				typeof block === "object" &&
				block !== null &&
				"type" in block &&
				block.type === "text" &&
				"text" in block &&
				typeof block.text === "string"
			);
		})
		.map(block => block.text)
		.join("");
}

export function renderSnapshot(chat: Container, messages: AgentMessage[], ui: TUI): void {
	for (const message of messages) {
		if (!("role" in message)) continue;
		if (message.role === "user") {
			const text = textOf(message);
			if (text) chat.addChild(new UserMessageComponent(text, false));
			continue;
		}
		if (message.role === "assistant") {
			chat.addChild(new AssistantMessageComponent(message as never, false, () => ui.requestRender()));
		}
	}
}

export class LiveTranscript {
	#streaming: AssistantMessageComponent | undefined;
	#tools = new Map<string, ToolExecutionComponent>();
	#skipUser: string | undefined;

	constructor(
		private readonly chat: Container,
		private readonly ui: TUI,
		private readonly cwd: string = REMOTE_FILES_UNAVAILABLE,
	) {}

	addUser(text: string): void {
		this.#skipUser = text;
		this.chat.addChild(new UserMessageComponent(text, false));
		this.ui.requestRender();
	}

	status(message: string, kind: "info" | "warning" | "error" = "info"): void {
		const color = kind === "error" ? "error" : kind === "warning" ? "warning" : "muted";
		this.chat.addChild(new Text(theme.fg(color, message), 1, 0));
		this.ui.requestRender();
	}

	handle(frame: RpcFrame): void {
		switch (frame.type) {
			case "message_start":
				this.#onMessageStart(frame.message);
				break;
			case "message_update":
				this.#onMessageUpdate(frame.message);
				break;
			case "message_end":
				this.#onMessageEnd(frame.message);
				break;
			case "tool_execution_start":
				this.#onToolStart(frame);
				break;
			case "tool_execution_update":
				this.#onToolUpdate(frame);
				break;
			case "tool_execution_end":
				this.#onToolEnd(frame);
				break;
			case "command_output":
				if (frame.text) this.status(frame.text);
				break;
			case "notice":
				this.status(frame.message, frame.level === "error" || frame.level === "warning" ? frame.level : "info");
				break;
		}
		this.ui.requestRender();
	}

	#onMessageStart(message: AgentMessage): void {
		if (!("role" in message)) return;
		if (message.role === "user") {
			const text = textOf(message);
			if (text && text === this.#skipUser) {
				this.#skipUser = undefined;
				return;
			}
			if (text) this.chat.addChild(new UserMessageComponent(text, false));
			return;
		}
		if (message.role === "assistant") {
			this.#streaming = new AssistantMessageComponent(message as never, false, () => this.ui.requestRender());
			this.chat.addChild(this.#streaming);
		}
	}

	#onMessageUpdate(message: AgentMessage): void {
		if (!("role" in message) || message.role !== "assistant") return;
		if (!this.#streaming) {
			this.#streaming = new AssistantMessageComponent(message as never, false, () => this.ui.requestRender());
			this.chat.addChild(this.#streaming);
			return;
		}
		this.#streaming.updateContent(message as never);
	}

	#onMessageEnd(message: AgentMessage): void {
		if (this.#streaming && "role" in message && message.role === "assistant") {
			this.#streaming.updateContent(message as never);
		}
		this.#streaming = undefined;
	}

	#onToolStart(frame: Extract<RpcFrame, { type: "tool_execution_start" }>): void {
		const component = new ToolExecutionComponent(
			frame.toolName,
			frame.args ?? {},
			{},
			undefined,
			this.ui,
			this.cwd,
			frame.toolCallId,
		);
		if (frame.toolCallId) this.#tools.set(frame.toolCallId, component);
		this.chat.addChild(component);
	}

	#onToolUpdate(frame: Extract<RpcFrame, { type: "tool_execution_update" }>): void {
		const component = this.#tools.get(frame.toolCallId);
		if (!component) return;
		if (frame.args !== undefined) component.updateArgs(frame.args, frame.toolCallId);
		if (frame.partialResult) component.updateResult(frame.partialResult, true, frame.toolCallId);
	}

	#onToolEnd(frame: Extract<RpcFrame, { type: "tool_execution_end" }>): void {
		const component = this.#tools.get(frame.toolCallId);
		if (!component) return;
		const result = frame.result ?? { content: [], isError: frame.isError === true };
		component.updateResult(result, false, frame.toolCallId);
		this.#tools.delete(frame.toolCallId);
	}
}
