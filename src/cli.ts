#!/usr/bin/env bun
import { parseArgv } from "./argv";
import { runSurfer } from "./attach/surfer";
import { startBridge } from "./serve/bridge";

const argv = process.argv.slice(2);

try {
	const command = parseArgv(argv);
	if (command.kind === "serve") {
		const ac = new AbortController();
		const bridge = await startBridge({ ompArgs: command.passthrough, signal: ac.signal });
		const onStop = () => {
			ac.abort();
			void bridge.stop();
		};
		process.on("SIGINT", onStop);
		process.on("SIGTERM", onStop);
		await bridge.closed;
	} else {
		await runSurfer(command.url);
	}
} catch (error) {
	const message = error instanceof Error ? error.message : String(error);
	console.error(message);
	process.exitCode = 1;
}
