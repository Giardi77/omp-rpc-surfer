import type { RpcAvailableSlashCommand } from "@oh-my-pi/pi-coding-agent";
import {
	CombinedAutocompleteProvider,
	findLeadingSlashCommandStart,
	type AutocompleteProvider,
	type SlashCommand,
} from "@oh-my-pi/pi-tui";

export function toSlashCommands(commands: RpcAvailableSlashCommand[]): SlashCommand[] {
	return commands.map(command => ({
		name: command.name,
		description: command.description,
		argumentHint: command.input?.hint,
	}));
}

/** Slash-only autocomplete. File/@ completion would scan the laptop, not the RPC instance. */
export function slashAutocomplete(commands: RpcAvailableSlashCommand[]): AutocompleteProvider {
	const inner = new CombinedAutocompleteProvider(toSlashCommands(commands));
	return {
		getSuggestions: async (lines, cursorLine, cursorCol, signal) => {
			const text = (lines[cursorLine] ?? "").slice(0, cursorCol);
			if (findLeadingSlashCommandStart(text) === null) return null;
			return inner.getSuggestions(lines, cursorLine, cursorCol, signal);
		},
		applyCompletion: (lines, cursorLine, cursorCol, item, prefix) =>
			inner.applyCompletion(lines, cursorLine, cursorCol, item, prefix),
		trySyncSlashCompletion: text => inner.trySyncSlashCompletion(text),
		getInlineHint: (lines, cursorLine, cursorCol) => inner.getInlineHint(lines, cursorLine, cursorCol),
	};
}
