/**
 * Stand-in JSONL child for Bridge tests. Speaks one JSON object per line on
 * stdin/stdout. Not omp — the Bridge must copy frames without understanding them.
 */
export {};
const childId = Bun.env.CHILD_ID ?? "1";
const alivePath = Bun.env.ALIVE_PATH;

process.stdout.write(`${JSON.stringify({ type: "ready", childId })}\n`);

if (Bun.env.DIAGNOSTIC) {
	process.stdout.write("diagnostic: child started\n");
}
if (Bun.env.STDERR_LINE) {
	process.stderr.write(`${Bun.env.STDERR_LINE}\n`);
}

if (alivePath) {
	await Bun.write(alivePath, `${process.pid}`);
}

const decoder = new TextDecoder();
let buf = "";

for await (const chunk of Bun.stdin.stream()) {
	buf += decoder.decode(chunk);
	for (;;) {
		const nl = buf.indexOf("\n");
		if (nl === -1) break;
		const line = buf.slice(0, nl).replace(/\r$/, "");
		buf = buf.slice(nl + 1);
		if (!line.trim()) continue;
		let msg: unknown;
		try {
			msg = JSON.parse(line);
		} catch {
			process.stderr.write(`non-json: ${line}\n`);
			continue;
		}
		if (msg === null || typeof msg !== "object" || Array.isArray(msg)) continue;
		const frame = msg as Record<string, unknown>;
		if (frame.type === "ping") {
			process.stdout.write(`${JSON.stringify({ type: "pong", id: frame.id, childId })}\n`);
			continue;
		}
		if (frame.type === "die") {
			process.exit(0);
		}
		process.stdout.write(`${JSON.stringify({ type: "echo", frame })}\n`);
	}
}
