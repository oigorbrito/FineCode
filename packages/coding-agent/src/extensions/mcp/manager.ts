import { resolve } from "node:path";
import type { SelectItem } from "@earendil-works/pi-tui";
import { APP_NAME, getAgentDir } from "../../config.ts";
import type { ExtensionContext } from "../../core/extensions/types.ts";
import {
	describeTransport,
	errorMessage,
	getMcpToolExposure,
	type McpExposure,
	type McpServerEntry,
} from "./config.ts";
import type { McpSignInPrompt } from "./oauth.ts";
import type { McpServerConnection } from "./runtime.ts";
import type { McpMenu, McpUi } from "./ui.ts";

/** A configured server. Disabled servers have no connection. */
export interface McpServer {
	entry: McpServerEntry;
	connection?: McpServerConnection;
	/** For servers extensions registered: the config as registered, to detect re-registrations. */
	registeredConfig?: string;
	/** Result of the last `/mcp` action that failed, shown in the manager. */
	message?: string;
	/** Identifies the current connection attempt; disabling or replacing it invalidates earlier work. */
	attempt?: symbol;
	/** Settles when the connection started for the server connected or failed. */
	ready?: Promise<void>;
	/** Cleanup of a detached connection; a replacement waits for it before opening a transport. */
	closing?: Promise<void>;
}

const EXPOSURE_DESCRIPTIONS: Record<Exclude<McpExposure, "hidden">, string> = {
	codemode: "called from codemode scripts, which find them with searchTools()",
	deferred: "not declared until tool_search loads them, then called directly; no codemode needed",
	direct: "declared to the model like built-in tools",
};

function firstLine(text: string): string {
	return text.split("\n", 1)[0] ?? "";
}

export function isServerEnabled(server: Pick<McpServer, "entry">): boolean {
	return server.entry.config.enabled !== false;
}

export function exposureOf(entry: McpServerEntry): McpExposure {
	return entry.config.exposure ?? "codemode";
}

export function authProviderOf(entry: McpServerEntry): string | undefined {
	return "url" in entry.config ? entry.config.auth?.provider : undefined;
}

export function providerAuthMessage(name: string, provider: string, action: "login" | "logout", isTui: boolean): string {
	const command = isTui
		? action === "login"
			? `Run /login ${provider}.`
			: `Run /logout and select "${provider}".`
		: `Run "${APP_NAME} auth ${action} ${provider}".`;
	return `MCP server "${name}" uses the credentials of provider "${provider}". ${command}`;
}

/** Short state for lists and the startup report. `withError` appends the first line of a failure. */
export function describeState(server: McpServer, withError = true, isTui = true): string {
	if (!isServerEnabled(server)) return "disabled";
	const connection = server.connection;
	if (!connection) return "starting";
	switch (connection.state) {
		case "needs-auth": {
			const provider = authProviderOf(server.entry);
			return provider ? `needs sign-in (${isTui ? `/login ${provider}` : `${APP_NAME} auth login ${provider}`})` : "needs sign-in";
		}
		case "failed":
			return withError ? `failed: ${firstLine(connection.error ?? "unknown error")}` : "failed";
		case "connected": {
			const { tools, hasResources } = connection;
			return `connected · ${tools.length} tool${tools.length === 1 ? "" : "s"}${hasResources ? " · resources" : ""}`;
		}
		case "connecting":
			return "connecting…";
		default:
			return connection.state;
	}
}

/** Servers that need the user first. */
function attentionRank(server: McpServer): number {
	if (!isServerEnabled(server)) return 5;
	switch (server.connection?.state) {
		case "needs-auth":
			return 0;
		case "failed":
			return 1;
		case "disconnected":
			return 2;
		case "connected":
			return 4;
		default:
			return 3;
	}
}

export interface McpManagerDeps {
	getServers: () => readonly McpServer[];
	findServer: (name: string) => McpServer | undefined;
	getConfigErrors: () => readonly string[];
	getOverridden: () => readonly string[];
	hasProjectConfig: () => boolean;
	getSessionSignal: () => AbortSignal;
	subscribe: (listener: () => void) => () => void;
	emitChange: () => void;
	ensureDiscoveryActive: (ctx: ExtensionContext) => void;
	track: <T>(work: Promise<T>) => Promise<T>;
	openUrl: (url: string) => void;
	signIn: (server: McpServer, prompt: McpSignInPrompt, signal?: AbortSignal) => Promise<string | undefined>;
	signOut: (server: McpServer) => Promise<boolean>;
	reconnect: (server: McpServer) => Promise<string | undefined>;
	setEnabled: (server: McpServer, enabled: boolean, inProject: boolean) => Promise<string | undefined>;
	setExposure: (server: McpServer, exposure: McpExposure) => string | undefined;
}

/** Builds the `/mcp` TUI manager loop and its menus/actions. */
export function createMcpManager(deps: McpManagerDeps): {
	manage: (ui: McpUi, ctx: ExtensionContext) => Promise<void>;
	signInWithUi: (ui: McpUi, server: McpServer) => Promise<string | undefined>;
} {
	const notices = () => [
		...deps.getConfigErrors().map((error) => `config: ${error}`),
		...deps.getOverridden().map((line) => `overridden: ${line}`),
	];

	const serversMenu = (): McpMenu => ({
		title: "MCP servers",
		error: notices().join("\n") || undefined,
		items: [...deps.getServers()]
			.sort((a, b) => attentionRank(a) - attentionRank(b) || a.entry.name.localeCompare(b.entry.name))
			.map((server) => ({
				value: server.entry.name,
				label: server.entry.name,
				description: `${describeState(server)} · ${exposureOf(server.entry)} · ${server.entry.override ? "global, project override" : (server.entry.scope ?? server.entry.source)}`,
			})),
		empty: `No MCP servers configured. Add them to ${resolve(getAgentDir(), "mcp.json")} or .pi/mcp.json.`,
		confirmLabel: "manage",
		cancelLabel: "close",
	});

	const serverMenu = (name: string): McpMenu => {
		const server = deps.findServer(name);
		if (!server) {
			return {
				title: name,
				items: [],
				empty: "This server is no longer configured.",
				confirmLabel: "",
				cancelLabel: "back",
			};
		}
		const { entry, connection } = server;
		const saved =
			entry.scope === "extension"
				? "for this session"
				: entry.override
					? "saved to the project mcp.json"
					: entry.scope
						? `saved to the ${entry.scope} mcp.json`
						: "saved to mcp.json";
		// Global servers without an override can be turned on or off for the trusted project alone.
		const inProject = entry.scope === "global" && !entry.override && deps.hasProjectConfig();
		const inProjectSaved = "saved to the project mcp.json";
		const items: SelectItem[] = [];
		if (!isServerEnabled(server)) {
			items.push({ value: "enable", label: "Enable", description: saved });
			if (inProject) {
				items.push({ value: "enable-project", label: "Enable in this project", description: inProjectSaved });
			}
		} else {
			const state = connection?.state;
			if (state === "needs-auth" && !authProviderOf(server.entry))
				items.push({ value: "signin", label: "Sign in", description: "opens the browser" });
			if (state === "connected" && connection) {
				items.push({ value: "tools", label: "Tools", description: `${connection.tools.length} offered` });
			}
			if (state === "failed" || state === "disconnected" || state === "connected" || state === "needs-auth") {
				items.push({ value: "reconnect", label: "Reconnect" });
			}
			if (state === "connected" && connection?.oauthUrl) {
				items.push({ value: "signout", label: "Sign out", description: "deletes the stored credentials" });
			}
			items.push({ value: "exposure", label: "Exposure", description: exposureOf(entry) });
			items.push({ value: "disable", label: "Disable", description: saved });
			if (inProject) {
				items.push({ value: "disable-project", label: "Disable in this project", description: inProjectSaved });
			}
		}
		const details = [
			describeTransport(entry),
			`${entry.scope ?? "config"}: ${entry.source}`,
			...(entry.override ? [`project override: ${entry.override}`] : []),
			`State: ${describeState(server, false)}`,
		];
		const error = [server.message, connection?.state === "connected" ? undefined : connection?.error]
			.filter((line): line is string => line !== undefined)
			.join("\n");
		return {
			title: `MCP server ${name}`,
			details: details.join("\n"),
			error: error || undefined,
			items,
			selected: items[0]?.value,
			confirmLabel: "select",
			cancelLabel: "back",
		};
	};

	const showTools = async (ui: McpUi, server: McpServer) => {
		const exposure = exposureOf(server.entry);
		const overridden = Object.keys(server.entry.config.toolExposure ?? {}).length > 0;
		await ui.menu(() => ({
			title: `Tools of ${server.entry.name}`,
			details: `Exposure ${exposure}: ${exposure === "hidden" ? "unreachable" : EXPOSURE_DESCRIPTIONS[exposure]}${overridden ? "\nSome tools override it with toolExposure." : ""}`,
			items: (server.connection?.tools ?? []).map((tool) => {
				const toolExposure = getMcpToolExposure(server.entry.config, tool.name);
				const description = firstLine(tool.description ?? "");
				return {
					value: tool.name,
					label: tool.name,
					description: toolExposure === exposure ? description : `[${toolExposure}] ${description}`,
				};
			}),
			empty: "The server offers no tools.",
			confirmLabel: "back",
			cancelLabel: "back",
		}));
	};

	const chooseExposure = async (ui: McpUi, server: McpServer): Promise<string | undefined> => {
		const current = exposureOf(server.entry);
		const choice = await ui.menu(() => ({
			title: `Exposure of ${server.entry.name}`,
			details:
				server.entry.scope === "extension"
					? `Applies to this session; the server is registered by ${server.entry.source}.`
					: `Saved to ${server.entry.override ?? server.entry.source}.`,
			items: (Object.keys(EXPOSURE_DESCRIPTIONS) as (keyof typeof EXPOSURE_DESCRIPTIONS)[]).map((exposure) => ({
				value: exposure,
				label: `${exposure === current ? "✓ " : "  "}${exposure}`,
				description: EXPOSURE_DESCRIPTIONS[exposure],
			})),
			selected: current,
			confirmLabel: "save",
			cancelLabel: "back",
		}));
		if (!choice || choice === current) return undefined;
		return deps.setExposure(server, choice as McpExposure);
	};

	/** Sign in with the manager view's sign-in screen, which shows the URL with a copy key and cancels with Esc. */
	const signInWithUi = (ui: McpUi, server: McpServer): Promise<string | undefined> => {
		const title = `Sign in to ${server.entry.name}`;
		const cancel = new AbortController();
		const status = (message: string) => ui.status(title, message, () => cancel.abort());
		let authorizationUrl = "";
		status("Contacting the authorization server…");
		return deps.signIn(
			server,
			{
				showAuthorizationUrl: (url) => {
					authorizationUrl = url.href;
					deps.openUrl(url.href);
				},
				promptForRedirectUrl: async (signal) => {
					const value = await ui.redirectUrl(title, authorizationUrl, signal);
					status("Connecting…");
					return value;
				},
			},
			cancel.signal,
		);
	};

	/** Keep the subscribed menu usable while a connection opens or closes. */
	const runInBackground = (ctx: ExtensionContext, server: McpServer, operation: () => Promise<string | undefined>) => {
		const ready = operation();
		const attempt = server.attempt;
		const signal = deps.getSessionSignal();
		const finish = (message: string | undefined) => {
			if (signal.aborted || server.attempt !== attempt || !deps.getServers().includes(server)) return;
			server.message = message;
			deps.ensureDiscoveryActive(ctx);
			deps.emitChange();
		};
		void deps.track(ready.then(finish, (error: unknown) => finish(errorMessage(error))));
	};

	const runAction = async (ui: McpUi, ctx: ExtensionContext, server: McpServer, action: string) => {
		const signal = deps.getSessionSignal();
		let message: string | undefined;
		switch (action) {
			case "signin":
				message = await signInWithUi(ui, server);
				break;
			case "reconnect":
				// Connection state and error already report failures, including required sign-ins.
				runInBackground(ctx, server, async () => {
					await deps.reconnect(server);
					return undefined;
				});
				break;
			case "signout":
				await deps.signOut(server);
				break;
			case "tools":
				await showTools(ui, server);
				break;
			case "exposure":
				message = await chooseExposure(ui, server);
				break;
			case "enable":
			case "disable":
			case "enable-project":
			case "disable-project": {
				const enable = action.startsWith("enable");
				runInBackground(ctx, server, () => deps.setEnabled(server, enable, action.endsWith("-project")));
				break;
			}
		}
		// The session ended meanwhile (for example during a sign-in), which made ctx stale.
		if (signal.aborted) return;
		server.message = message;
		deps.ensureDiscoveryActive(ctx);
		deps.emitChange();
	};

	const manage = async (ui: McpUi, ctx: ExtensionContext) => {
		for (;;) {
			const name = await ui.menu(serversMenu, deps.subscribe);
			if (!name) return;
			for (;;) {
				const action = await ui.menu(() => serverMenu(name), deps.subscribe);
				const server = deps.findServer(name);
				if (!action || !server) break;
				await runAction(ui, ctx, server, action);
			}
		}
	};

	return { manage, signInWithUi };
}
