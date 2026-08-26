import type {
	RpcAvailableCommandsUpdateFrame,
	RpcChunkFrame,
	RpcCommand,
	RpcExtensionUIRequest,
	RpcExtensionUIResponse,
	RpcPromptResultFrame,
	RpcReadyFrame,
	RpcResponse,
	RpcSessionEventFrame,
} from "@oh-my-pi/pi-coding-agent";

/** Official rpc-ui emits this for slash-command stdout; it is not in rpc-types. */
export type RpcCommandOutputFrame = { type: "command_output"; text?: string };

export type RpcFrame =
	| RpcCommand
	| RpcResponse
	| RpcExtensionUIRequest
	| RpcExtensionUIResponse
	| RpcAvailableCommandsUpdateFrame
	| RpcReadyFrame
	| RpcPromptResultFrame
	| RpcSessionEventFrame
	| RpcChunkFrame
	| RpcCommandOutputFrame;

export interface RpcTransport {
	send(frame: unknown): void;
	onFrame(handler: (frame: RpcFrame) => void): () => void;
	close(): void;
}

export function isRpcFrame(value: unknown): value is RpcFrame {
	return (
		value !== null &&
		typeof value === "object" &&
		!Array.isArray(value) &&
		"type" in value &&
		typeof (value as { type: unknown }).type === "string"
	);
}
