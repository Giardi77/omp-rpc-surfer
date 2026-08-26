import { afterEach, expect, test } from "bun:test";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connectAttach } from "../src/attach/connect";
import { startBridge, type Bridge } from "../src/serve/bridge";
import { closeWs, collectWriter, waitForFrame, waitForText } from "./helpers";

const fixture = join(import.meta.dir, "fixtures/jsonl-child.ts");
const bridges: Bridge[] = [];

afterEach(async () => {
	while (bridges.length > 0) {
		await bridges.pop()?.stop();
	}
});

function spawnStandIn(env: Record<string, string> = {}) {
	return Bun.spawn([process.execPath, fixture], {
		stdin: "pipe",
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env, ...env },
	});
}

async function serveStandIn(env: Record<string, string> = {}, interfaces?: Array<{ address: string; family: string; internal: boolean }>) {
	const stdout = collectWriter();
	const stderr = collectWriter();
	const child = spawnStandIn(env);
	const bridge = await startBridge({
		spawnChild: () => child,
		stdout,
		stderr,
		networkInterfaces: interfaces
			? () => ({ lan: interfaces as never })
			: () => ({
					lan: [{ address: "10.0.0.5", family: "IPv4", internal: false }],
				}),
	});
	bridges.push(bridge);
	return { bridge, stdout, stderr, child };
}

test("copies JSONL frames between Attach and the child", async () => {
	const { bridge } = await serveStandIn();
	const ws = await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	ws.send(JSON.stringify({ type: "ping", id: "p1" }));
	const pong = await waitForFrame(ws, frame => frame.type === "pong" && frame.id === "p1");
	expect(pong.type).toBe("pong");
	await closeWs(ws);
});

test("rejects a second Attach while one is held", async () => {
	const { bridge } = await serveStandIn();
	const first = await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	let rejected = false;
	try {
		await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	} catch (error) {
		rejected = error instanceof Error && /Attach already held|Attach failed/.test(error.message);
	}
	expect(rejected).toBe(true);
	first.send(JSON.stringify({ type: "ping", id: "still-first" }));
	const pong = await waitForFrame(first, frame => frame.id === "still-first");
	expect(pong.type).toBe("pong");
	await closeWs(first);
});

test("closing Attach does not kill the child; a later Attach talks to the same instance", async () => {
	const dir = await mkdtemp(join(tmpdir(), "rpc-surfer-"));
	const alivePath = join(dir, "alive");
	const { bridge, child } = await serveStandIn({ CHILD_ID: "same", ALIVE_PATH: alivePath });
	const first = await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	first.send(JSON.stringify({ type: "ping", id: "before" }));
	await waitForFrame(first, frame => frame.id === "before");
	await closeWs(first);

	expect(child.exitCode).toBeNull();
	const pid = (await readFile(alivePath, "utf8")).trim();
	expect(pid).toBe(String(child.pid));

	const second = await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	second.send(JSON.stringify({ type: "ping", id: "after" }));
	const pong = await waitForFrame(second, frame => frame.id === "after");
	expect(pong.childId).toBe("same");
	await closeWs(second);
});

test("prints LAN ws:// URLs, not 0.0.0.0, and that it is waiting", async () => {
	const { stdout, bridge } = await serveStandIn({}, [
		{ address: "10.0.0.5", family: "IPv4", internal: false },
		{ address: "0.0.0.0", family: "IPv4", internal: false },
		{ address: "127.0.0.1", family: "IPv4", internal: true },
	]);
	const text = stdout.text();
	expect(text).toContain(`ws://10.0.0.5:${bridge.port}`);
	expect(text).not.toContain("ws://0.0.0.0:");
	expect(text).toMatch(/waiting/i);
});

test("non-protocol stdout stays on the serve terminal; protocol frames are not mirrored there", async () => {
	const { stdout, bridge } = await serveStandIn({ DIAGNOSTIC: "1" });
	const ws = await connectAttach(`ws://127.0.0.1:${bridge.port}`);
	ws.send(JSON.stringify({ type: "ping", id: "quiet" }));
	await waitForFrame(ws, frame => frame.id === "quiet");
	const text = await waitForText(() => stdout.text(), "diagnostic: child started");
	expect(text).toContain("diagnostic: child started");
	expect(text).not.toContain('"type":"ready"');
	expect(text).not.toContain('"type":"pong"');
	await closeWs(ws);
});

test("child stderr stays on the serve terminal", async () => {
	const { stderr, bridge } = await serveStandIn({ STDERR_LINE: "rpc instance boom" });
	await connectAttach(`ws://127.0.0.1:${bridge.port}`).then(closeWs);
	await waitForText(() => stderr.text(), "rpc instance boom");
});

test("shutdown kills the RPC instance", async () => {
	const { bridge, child } = await serveStandIn();
	await bridge.stop();
	expect(await child.exited).toBeGreaterThanOrEqual(0);
	expect(child.killed || child.exitCode !== null).toBe(true);
});

test("missing omp fails with a clear error and does not leave a listener up", async () => {
	const stdout = collectWriter();
	let thrown: Error | undefined;
	try {
		await startBridge({
			resolveOmp: () => null,
			stdout,
			networkInterfaces: () => ({ lan: [{ address: "10.0.0.5", family: "IPv4", internal: false }] }),
		});
	} catch (error) {
		thrown = error instanceof Error ? error : new Error(String(error));
	}
	expect(thrown?.message).toMatch(/omp/i);
	expect(stdout.text()).not.toMatch(/ws:\/\//);
});
