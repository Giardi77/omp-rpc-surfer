import { expect, test } from "bun:test";
import { initTheme } from "@oh-my-pi/pi-coding-agent/modes/theme/theme";
import { Container, type TUI } from "@oh-my-pi/pi-tui";
import { AttachRpc } from "../src/attach/attach-rpc";
import { DialogHost } from "../src/attach/dialogs";
import { FakeTransport } from "./helpers";

test("confirm dialog answers with extension_ui_response", async () => {
	await initTheme();
	const transport = new FakeTransport();
	const rpc = new AttachRpc(transport);
	const editorContainer = new Container();
	const editor = { handleInput(_data: string) {} };
	const ui = {
		setFocus() {},
		requestRender() {},
	} as unknown as TUI;
	const dialogs = new DialogHost(ui, editorContainer, editor, rpc);

	const shown = dialogs.handle({
		type: "extension_ui_request",
		id: "ui_7",
		method: "confirm",
		title: "Continue?",
		message: "Apply changes?",
	});
	expect(shown).toBe(true);
	expect(editorContainer.children.length).toBe(1);

	const dialog = editorContainer.children[0] as { handleInput?(data: string): void };
	dialog.handleInput?.("\r");

	expect(transport.sent).toEqual([{ type: "extension_ui_response", id: "ui_7", confirmed: true }]);
});
