import { afterEach, expect, test } from "bun:test";
import { realpath } from "node:fs/promises";
import { chmod, mkdir, mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startBridge, type Bridge } from "../src/serve/bridge";
import { ompRpcUiArgv } from "../src/serve/spawn";
import { collectWriter, waitForText } from "./helpers";

const bridges: Bridge[] = [];

afterEach(async () => {
	while (bridges.length > 0) {
		await bridges.pop()?.stop();
	}
});

test("serve argv is omp --mode rpc-ui plus passthrough", () => {
	expect(ompRpcUiArgv("/usr/bin/omp", ["--no-session", "-n", "lab"])).toEqual([
		"/usr/bin/omp",
		"--mode",
		"rpc-ui",
		"--no-session",
		"-n",
		"lab",
	]);
});

test("Bridge spawns that argv in the given cwd", async () => {
	const dir = await mkdtemp(join(tmpdir(), "rpc-surfer-spawn-"));
	const work = join(dir, "work");
	await mkdir(work);
	const argvPath = join(dir, "argv.json");
	const omp = join(dir, "omp");
	await Bun.write(
		omp,
		`#!/usr/bin/env bun
await Bun.write(${JSON.stringify(argvPath)}, JSON.stringify({ argv: Bun.argv.slice(2), cwd: process.cwd() }));
process.stdout.write(${JSON.stringify(JSON.stringify({ type: "ready" }) + "\n")});
for await (const _ of Bun.stdin.stream()) {}
`,
	);
	await chmod(omp, 0o755);

	const stdout = collectWriter();
	const bridge = await startBridge({
		resolveOmp: () => omp,
		ompArgs: ["--no-session", "-n", "lab"],
		cwd: work,
		stdout,
		stderr: { write: () => {} },
		networkInterfaces: () => ({ lan: [{ address: "10.0.0.5", family: "IPv4", internal: false }] }),
	});
	bridges.push(bridge);

	await waitForText(async () => {
		try {
			return await readFile(argvPath, "utf8");
		} catch {
			return "";
		}
	}, "--mode");

	const recorded = JSON.parse(await readFile(argvPath, "utf8")) as { argv: string[]; cwd: string };
	expect(recorded.argv).toEqual(["--mode", "rpc-ui", "--no-session", "-n", "lab"]);
	expect(recorded.cwd).toBe(await realpath(work));
});
