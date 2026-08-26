import { expect, test } from "bun:test";
import { parseArgv } from "../src/argv";

test("serve with no extra args has empty omp passthrough", () => {
	expect(parseArgv(["serve"])).toEqual({ kind: "serve", passthrough: [] });
});

test("serve forwards argv after -- to omp unchanged", () => {
	expect(parseArgv(["serve", "--", "--no-session", "-n", "lab"])).toEqual({
		kind: "serve",
		passthrough: ["--no-session", "-n", "lab"],
	});
});

test("attach requires a url", () => {
	expect(parseArgv(["attach", "ws://10.0.0.5:9"])).toEqual({
		kind: "attach",
		url: "ws://10.0.0.5:9",
	});
	expect(() => parseArgv(["attach"])).toThrow(/url/i);
});

test("unknown command fails clearly", () => {
	expect(() => parseArgv([])).toThrow(/serve|attach/);
	expect(() => parseArgv(["publish"])).toThrow(/serve|attach/);
});
