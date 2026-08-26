import type { Subprocess } from "bun";

export type SpawnedChild = {
	stdin: { write: (data: string | Uint8Array) => number | Promise<number> };
	stdout: ReadableStream<Uint8Array>;
	stderr: ReadableStream<Uint8Array> | undefined;
	kill: (signal?: number | NodeJS.Signals) => void;
	exited: Promise<number>;
	pid?: number;
	exitCode: number | null;
	killed: boolean;
};

export function ompRpcUiArgv(ompPath: string, passthrough: string[]): string[] {
	return [ompPath, "--mode", "rpc-ui", ...passthrough];
}

export function spawnOmp(ompPath: string, passthrough: string[], cwd: string): SpawnedChild {
	const proc = Bun.spawn(ompRpcUiArgv(ompPath, passthrough), {
		cwd,
		stdin: "pipe",
		stdout: "pipe",
		stderr: "pipe",
	});
	return asSpawned(proc);
}

export function asSpawned(proc: Subprocess): SpawnedChild {
	if (proc.stdin === undefined || typeof proc.stdin === "number") {
		throw new Error("RPC instance stdin is not writable");
	}
	if (!(proc.stdout instanceof ReadableStream)) {
		throw new Error("RPC instance stdout is not a stream");
	}
	const stderr = proc.stderr instanceof ReadableStream ? proc.stderr : undefined;
	return {
		stdin: proc.stdin,
		stdout: proc.stdout,
		stderr,
		kill: signal => proc.kill(signal),
		exited: proc.exited,
		get pid() {
			return proc.pid;
		},
		get exitCode() {
			return proc.exitCode;
		},
		get killed() {
			return proc.killed;
		},
	};
}

export function writeChildFrame(child: SpawnedChild, message: string): void {
	const line = message.endsWith("\n") ? message : `${message}\n`;
	void child.stdin.write(line);
}

export class MissingOmpError extends Error {
	constructor() {
		super("omp not found on PATH. Install omp on this machine and retry.");
		this.name = "MissingOmpError";
	}
}

export function resolveOmpFromPath(): string | null {
	return Bun.which("omp");
}
