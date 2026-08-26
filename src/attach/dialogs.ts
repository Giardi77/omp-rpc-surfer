import {
	HookEditorComponent,
	HookInputComponent,
	HookSelectorComponent,
} from "@oh-my-pi/pi-coding-agent/modes/components";
import { Container, type TUI } from "@oh-my-pi/pi-tui";
import type { AttachRpc } from "./attach-rpc";
import type { RpcFrame } from "./transport";

type DialogComponent = {
	handleInput?(data: string): void;
	dispose?(): void;
};

export class DialogHost {
	#current: { id: string; component: DialogComponent } | undefined;

	constructor(
		private readonly ui: TUI,
		private readonly editorContainer: Container,
		private readonly editor: { handleInput?(data: string): void },
		private readonly rpc: AttachRpc,
	) {}

	handle(frame: RpcFrame): boolean {
		if (frame.type !== "extension_ui_request") return false;
		switch (frame.method) {
			case "select":
				this.#showSelect(frame);
				return true;
			case "confirm":
				this.#showConfirm(frame);
				return true;
			case "input":
				this.#showInput(frame);
				return true;
			case "editor":
				this.#showEditor(frame);
				return true;
			case "cancel":
				if (this.#current?.id === frame.targetId) this.#hide();
				return true;
			default:
				return false;
		}
	}

	#showSelect(frame: Extract<RpcFrame, { type: "extension_ui_request"; method: "select" }>): void {
		this.#mount(
			frame.id,
			new HookSelectorComponent(
				frame.title,
				frame.options,
				value => this.#answerValue(frame.id, value),
				() => this.#cancel(frame.id),
				{ tui: this.ui, timeout: frame.timeout },
			),
		);
	}

	#showConfirm(frame: Extract<RpcFrame, { type: "extension_ui_request"; method: "confirm" }>): void {
		this.#mount(
			frame.id,
			new HookSelectorComponent(
				`${frame.title}\n${frame.message}`,
				["Yes", "No"],
				value => {
					this.#hide();
					this.rpc.answerExtensionUi({
						type: "extension_ui_response",
						id: frame.id,
						confirmed: value === "Yes",
					});
				},
				() => this.#cancel(frame.id),
				{ tui: this.ui, timeout: frame.timeout },
			),
		);
	}

	#showInput(frame: Extract<RpcFrame, { type: "extension_ui_request"; method: "input" }>): void {
		this.#mount(
			frame.id,
			new HookInputComponent(
				frame.title,
				frame.placeholder,
				value => this.#answerValue(frame.id, value),
				() => this.#cancel(frame.id),
				{ tui: this.ui, timeout: frame.timeout },
			),
		);
	}

	#showEditor(frame: Extract<RpcFrame, { type: "extension_ui_request"; method: "editor" }>): void {
		this.#mount(
			frame.id,
			new HookEditorComponent(
				this.ui,
				frame.title,
				frame.prefill,
				value => this.#answerValue(frame.id, value),
				() => this.#cancel(frame.id),
				{ promptStyle: frame.promptStyle === true },
			),
		);
	}

	#answerValue(id: string, value: string): void {
		this.#hide();
		this.rpc.answerExtensionUi({ type: "extension_ui_response", id, value });
	}

	#cancel(id: string): void {
		this.#hide();
		this.rpc.answerExtensionUi({ type: "extension_ui_response", id, cancelled: true });
	}

	#mount(id: string, component: DialogComponent): void {
		this.#hide();
		this.#current = { id, component };
		this.editorContainer.clear();
		this.editorContainer.addChild(component as never);
		this.ui.setFocus(component as never);
		this.ui.requestRender();
	}

	#hide(): void {
		this.#current?.component.dispose?.();
		this.#current = undefined;
		this.editorContainer.clear();
		this.editorContainer.addChild(this.editor as never);
		this.ui.setFocus(this.editor as never);
		this.ui.requestRender();
	}
}
