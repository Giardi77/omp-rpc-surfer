export type LanIface = {
	address: string;
	family: string | number;
	internal: boolean;
};

export function attachUrls(port: number, ifaces: NodeJS.Dict<LanIface[] | undefined>): string[] {
	const infos = Object.values(ifaces)
		.flat()
		.filter((info): info is LanIface => info != null);
	const urls: string[] = [];
	const seen = new Set<string>();
	for (const info of infos) {
		if (info.internal) continue;
		const family = String(info.family);
		let host: string | undefined;
		if (family === "IPv4" || family === "4") {
			if (info.address === "0.0.0.0") continue;
			host = info.address;
		} else if (family === "IPv6" || family === "6") {
			if (info.address === "::" || info.address.toLowerCase().startsWith("fe80")) continue;
			host = `[${info.address}]`;
		}
		if (!host) continue;
		const url = `ws://${host}:${port}`;
		if (seen.has(url)) continue;
		seen.add(url);
		urls.push(url);
	}
	if (urls.length === 0) urls.push(`ws://127.0.0.1:${port}`);
	return urls;
}
