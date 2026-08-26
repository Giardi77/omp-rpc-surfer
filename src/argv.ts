export type ServeCommand = { kind: "serve"; passthrough: string[] };
export type AttachCommand = { kind: "attach"; url: string };
export type Command = ServeCommand | AttachCommand;

const USAGE = "Usage: omp-rpc-surfer serve [-- <omp args>] | omp-rpc-surfer attach <url>";

export function parseArgv(argv: string[]): Command {
	const [cmd, ...rest] = argv;
	if (cmd === "serve") {
		const dd = rest.indexOf("--");
		if (dd === -1) {
			if (rest.length > 0) {
				throw new Error(`${USAGE}\nserve extra arguments must come after --`);
			}
			return { kind: "serve", passthrough: [] };
		}
		if (rest.slice(0, dd).length > 0) {
			throw new Error(`${USAGE}\nserve extra arguments must come after --`);
		}
		return { kind: "serve", passthrough: rest.slice(dd + 1) };
	}
	if (cmd === "attach") {
		const url = rest[0];
		if (!url) throw new Error(`${USAGE}\nattach requires a WebSocket url`);
		return { kind: "attach", url };
	}
	throw new Error(USAGE);
}
