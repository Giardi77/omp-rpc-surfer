import { expect, test } from "bun:test";
import { initTheme } from "@oh-my-pi/pi-coding-agent/modes/theme/theme";
import { Container, type TUI } from "@oh-my-pi/pi-tui";
import { LiveTranscript } from "../src/attach/transcript";

test("does not duplicate a locally added user message when message_start arrives", async () => {
	await initTheme();
	const chat = new Container();
	const ui = { requestRender() {} } as TUI;
	const transcript = new LiveTranscript(chat, ui);
	transcript.addUser("hello");
	transcript.handle({
		type: "message_start",
		message: { role: "user", content: "hello", timestamp: 0 },
	});
	expect(chat.children.length).toBe(1);
});
