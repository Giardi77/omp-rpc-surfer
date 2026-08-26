import { expect, test } from "bun:test";
import { slashAutocomplete } from "../src/attach/slash";

test("slash autocomplete lists RPC commands and accepting one yields a slash prompt", async () => {
	const provider = slashAutocomplete([
		{ name: "compact", description: "Compact the session", source: "builtin" },
		{ name: "model", description: "Switch model", source: "builtin" },
	]);
	const result = await provider.getSuggestions(["/comp"], 0, 5);
	expect(result).not.toBeNull();
	const compact = result?.items.find(item => item.value === "compact" || item.label === "compact");
	expect(compact).toBeDefined();

	const applied = provider.applyCompletion(["/comp"], 0, 5, compact!, result!.prefix);
	expect(applied.lines[0]).toMatch(/^\/compact/);
});

test("slash autocomplete does not complete laptop paths", async () => {
	const provider = slashAutocomplete([{ name: "compact", description: "Compact", source: "builtin" }]);
	const result = await provider.getSuggestions(["src/"], 0, 4);
	expect(result).toBeNull();
	expect("getForceFileSuggestions" in provider).toBe(false);
});
