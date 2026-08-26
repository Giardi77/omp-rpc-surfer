import { KeybindingsManager, Settings } from "@oh-my-pi/pi-coding-agent";
import { initTheme } from "@oh-my-pi/pi-coding-agent/modes/theme/theme";

export async function loadLaptopChrome(): Promise<{
	settings: Settings;
	keybindings: KeybindingsManager;
}> {
	const instance = await Settings.init();
	const keybindings = KeybindingsManager.create();
	await initTheme(
		true,
		instance.get("symbolPreset"),
		instance.get("colorBlindMode"),
		instance.get("theme.dark"),
		instance.get("theme.light"),
	);
	return { settings: instance, keybindings };
}
