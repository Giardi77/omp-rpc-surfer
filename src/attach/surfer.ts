import type { RpcAvailableSlashCommand } from "@oh-my-pi/pi-coding-agent";
import { CustomEditor } from "@oh-my-pi/pi-coding-agent/modes/components";
import { getEditorTheme, theme } from "@oh-my-pi/pi-coding-agent/modes/theme/theme";
import { Container, ProcessTerminal, Spacer, Text, TUI } from "@oh-my-pi/pi-tui";
import { AttachRpc } from "./attach-rpc";
import { loadLaptopChrome } from "./chrome";
import { connectAttach } from "./connect";
import { DialogHost } from "./dialogs";
import { slashAutocomplete } from "./slash";
import { LiveTranscript, REMOTE_FILES_UNAVAILABLE, renderSnapshot } from "./transcript";
import type { RpcFrame } from "./transport";
import { WebSocketTransport } from "./websocket";

export async function runSurfer(url: string): Promise<void> {
	const { keybindings } = await loadLaptopChrome();
	const ws = await connectAttach(url);
	const rpc = new AttachRpc(new WebSocketTransport(ws));

	const ui = new TUI(new ProcessTerminal());
	const chat = new Container();
	const widgetsAbove = new Container();
	const widgetsBelow = new Container();
	const editor = new CustomEditor(getEditorTheme());
	editor.setActionKeys("app.interrupt", keybindings.getKeys("app.interrupt"));
	editor.setActionKeys("app.clear", keybindings.getKeys("app.clear"));
	editor.setActionKeys("app.exit", keybindings.getKeys("app.exit"));
	const editorContainer = new Container();
	editorContainer.addChild(editor);
	const status = new Text(theme.fg("muted", `Attached ${url}`), 1, 0);

	ui.addChild(new Spacer(1));
	ui.addChild(chat);
	ui.addChild(widgetsAbove);
	ui.addChild(editorContainer);
	ui.addChild(widgetsBelow);
	ui.addChild(status);
	ui.setFocus(editor);

	const transcript = new LiveTranscript(chat, ui, REMOTE_FILES_UNAVAILABLE);
	const dialogs = new DialogHost(ui, editorContainer, editor, rpc);

	const applyCommands = (commands: RpcAvailableSlashCommand[]) => {
		editor.setAutocompleteProvider(slashAutocomplete(commands));
	};

	rpc.onCommands(applyCommands);

	editor.onSubmit = text => {
		const trimmed = text.trim();
		if (!trimmed) return;
		editor.setText("");
		transcript.addUser(trimmed);
		void rpc.prompt(trimmed).catch(error => {
			transcript.status(error instanceof Error ? error.message : String(error), "error");
		});
	};
	editor.onEscape = () => {
		void rpc.abort().catch(() => {});
	};
	editor.onExit = () => {
		rpc.close();
		ui.stop();
	};
	editor.onClear = () => {
		if (!editor.getText()) {
			rpc.close();
			ui.stop();
		} else {
			editor.setText("");
		}
	};

	rpc.onFrame(frame => {
		if (dialogs.handle(frame)) return;
		handleExtensionUi(frame, editor, status, widgetsAbove, widgetsBelow, transcript);
		transcript.handle(frame);
	});

	try {
		const snap = await rpc.snapshot();
		renderSnapshot(chat, snap.messages, ui);
		applyCommands(snap.commands);
		const model = snap.state.model?.id ?? "";
		status.setText(theme.fg("muted", [model, url].filter(Boolean).join(" · ")));
	} catch (error) {
		transcript.status(error instanceof Error ? error.message : String(error), "error");
	}

	ui.start();
	await new Promise<void>(resolve => {
		ws.addEventListener("close", () => {
			ui.stop();
			resolve();
		});
	});
}

function handleExtensionUi(
	frame: RpcFrame,
	editor: CustomEditor,
	status: Text,
	widgetsAbove: Container,
	widgetsBelow: Container,
	transcript: LiveTranscript,
): void {
	if (frame.type !== "extension_ui_request") return;
	switch (frame.method) {
		case "notify":
			transcript.status(
				frame.message,
				frame.notifyType === "error" || frame.notifyType === "warning" ? frame.notifyType : "info",
			);
			break;
		case "setStatus":
			status.setText(frame.statusText === undefined ? "" : theme.fg("muted", frame.statusText));
			break;
		case "setWidget": {
			const target = frame.widgetPlacement === "belowEditor" ? widgetsBelow : widgetsAbove;
			target.clear();
			if (Array.isArray(frame.widgetLines)) {
				for (const line of frame.widgetLines) {
					target.addChild(new Text(line, 1, 0));
				}
			}
			break;
		}
		case "setTitle":
			process.stdout.write(`\x1b]0;${frame.title}\x07`);
			break;
		case "set_editor_text":
			editor.setText(frame.text);
			break;
		case "open_url":
			transcript.status(frame.url, "info");
			break;
	}
}
