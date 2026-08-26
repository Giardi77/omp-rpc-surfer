import { afterEach, expect, test } from "bun:test";
import { join } from "node:path";
import { AttachHeldError, connectAttach } from "../src/attach/connect";
import { startBridge, type Bridge } from "../src/serve/bridge";
import { closeWs } from "./helpers";

const fixture = join(import.meta.dir, "fixtures/jsonl-child.ts");
const bridges: Bridge[] = [];

afterEach(async () => {
	while (bridges.length > 0) {
		await bridges.pop()?.stop();
	}
});

test("a second Surfer fails clearly when Attach is already held", async () => {
	const child = Bun.spawn([process.execPath, fixture], {
		stdin: "pipe",
		stdout: "pipe",
		stderr: "pipe",
	});
	const bridge = await startBridge({
		spawnChild: () => child,
		stdout: { write: () => {} },
		stderr: { write: () => {} },
		networkInterfaces: () => ({ lan: [{ address: "10.0.0.5", family: "IPv4", internal: false }] }),
	});
	bridges.push(bridge);
	const url = `ws://127.0.0.1:${bridge.port}`;
	const first = await connectAttach(url);
	await expect(connectAttach(url)).rejects.toBeInstanceOf(AttachHeldError);
	await closeWs(first);
});
