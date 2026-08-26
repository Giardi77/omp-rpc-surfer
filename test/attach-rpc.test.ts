import { expect, test } from "bun:test";
import { AttachRpc } from "../src/attach/attach-rpc";
import { FakeTransport, respondTo } from "./helpers";

test("snapshot issues get_state then paged get_messages", async () => {
	const transport = new FakeTransport();
	respondTo(transport, f => f.type === "get_state", {
		data: { sessionId: "s1", messageCount: 2, isStreaming: false },
	});
	respondTo(transport, f => f.type === "get_messages_page" && !("cursor" in f && f.cursor), {
		data: {
			messages: [{ role: "user", content: [{ type: "text", text: "hi" }], timestamp: 0 }],
			totalMessages: 2,
			nextCursor: "c2",
		},
	});
	respondTo(transport, f => f.type === "get_messages_page" && "cursor" in f && f.cursor === "c2", {
		data: {
			messages: [{ role: "assistant", content: [{ type: "text", text: "hello" }], timestamp: 0 }],
			totalMessages: 2,
		},
	});
	respondTo(transport, f => f.type === "get_available_commands", {
		data: { commands: [{ name: "compact", description: "Compact" }] },
	});

	const rpc = new AttachRpc(transport);
	const snap = await rpc.snapshot();
	expect(snap.state.sessionId).toBe("s1");
	expect(snap.messages).toHaveLength(2);
	expect(snap.commands.map(c => c.name)).toEqual(["compact"]);
	expect(transport.sent.map(f => f.type)).toEqual([
		"get_state",
		"get_messages_page",
		"get_messages_page",
		"get_available_commands",
	]);
});

test("falls back to get_messages when paging is busy", async () => {
	const transport = new FakeTransport();
	respondTo(transport, f => f.type === "get_state", {
		data: { sessionId: "s1", isStreaming: true },
	});
	const original = transport.send.bind(transport);
	transport.send = (frame: unknown) => {
		original(frame);
		const last = transport.sent.at(-1);
		if (!last) return;
		queueMicrotask(() => {
			if (last.type === "get_messages_page") {
				transport.emit({
					id: "id" in last && typeof last.id === "string" ? last.id : undefined,
					type: "response",
					command: "get_messages_page",
					success: false,
					error: "busy",
					code: "session_busy",
				});
			} else if (last.type === "get_messages") {
				transport.emit({
					id: "id" in last && typeof last.id === "string" ? last.id : undefined,
					type: "response",
					command: "get_messages",
					success: true,
					data: { messages: [{ role: "user", content: [{ type: "text", text: "torn" }], timestamp: 0 }] },
				});
			} else if (last.type === "get_available_commands") {
				transport.emit({
					id: "id" in last && typeof last.id === "string" ? last.id : undefined,
					type: "response",
					command: "get_available_commands",
					success: false,
					error: "unknown",
				});
			}
		});
	};

	const rpc = new AttachRpc(transport);
	const snap = await rpc.snapshot();
	expect(snap.messages).toHaveLength(1);
	expect(transport.sent.some(f => f.type === "get_messages")).toBe(true);
});

test("non-slash prompt and abort send official frames; slash command is a prompt", async () => {
	const transport = new FakeTransport();
	respondTo(transport, f => f.type === "prompt" || f.type === "abort", {});
	const rpc = new AttachRpc(transport);
	await rpc.prompt("hello there");
	await rpc.prompt("/compact");
	await rpc.abort();
	expect(transport.sent).toEqual([
		expect.objectContaining({ type: "prompt", message: "hello there" }),
		expect.objectContaining({ type: "prompt", message: "/compact" }),
		expect.objectContaining({ type: "abort" }),
	]);
});

test("follows available_commands_update and answers extension_ui_request", async () => {
	const transport = new FakeTransport();
	const rpc = new AttachRpc(transport);
	const commands: string[] = [];
	rpc.onCommands(list => {
		commands.push(...list.map(c => c.name));
	});
	transport.emit({
		type: "available_commands_update",
		commands: [{ name: "model", description: "Switch model", source: "builtin" }],
	});
	expect(rpc.commands.map(c => c.name)).toEqual(["model"]);
	expect(commands).toEqual(["model"]);

	rpc.answerExtensionUi({ type: "extension_ui_response", id: "ui_7", confirmed: true });
	expect(transport.sent).toEqual([{ type: "extension_ui_response", id: "ui_7", confirmed: true }]);
});

test("does not register laptop host tools or URI schemes", async () => {
	const transport = new FakeTransport();
	respondTo(transport, f => typeof f.type === "string", { data: { sessionId: "s", messages: [], commands: [] } });
	const rpc = new AttachRpc(transport);
	await rpc.snapshot().catch(() => {});
	await rpc.prompt("x").catch(() => {});
	expect(transport.sent.some(f => f.type === "set_host_tools" || f.type === "set_host_uri_schemes")).toBe(false);
});
