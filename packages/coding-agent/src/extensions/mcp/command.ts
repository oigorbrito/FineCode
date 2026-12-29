import { resolve } from "node:path";
import { APP_NAME, getAgentDir } from "../../config.ts";
import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext } from "../../core/extensions/types.ts";
import {
	authProviderOf,
	describeState,
	exposureOf,
	isServerEnabled,
	providerAuthMessage,
	type McpServer,
} from "./manager.ts";
import type { McpSignInPrompt } from "./oauth.ts";
import { type McpUi, showMcpManager } from "./ui.ts";

const MCP_USAGE = "Usage: /mcp, /mcp login [server], /mcp logout [server], /mcp reconnect [server]";

export interface McpCommandDeps {
	getServers: () => readonly McpServer[];
	findServer: (name: string) => McpServer | undefined;
	getConfigErrors: () => readonly string[];
	getOverridden: () => readonly string[];
	getPending: () => Promise<void>;
	getSessionSignal: () => AbortSignal;
	openUrl: (url: string) => void;
	signIn: (server: McpServer, prompt: McpSignInPrompt, signal?: AbortSignal) => Promise<string | undefined>;
	signOut: (server: McpServer) => Promise<boolean>;
	reconnect: (server: McpServer) => Promise<string | undefined>;
	ensureDiscoveryActive: (ctx: ExtensionContext) => void;
	manage: (ui: McpUi, ctx: ExtensionContext) => Promise<void>;
	signInWithUi: (ui: McpUi, server: McpServer) => Promise<string | undefined>;
}

/** Registers the `/mcp` slash command for TUI management, plain status, login, logout, and reconnect. */
export function registerMcpCommand(pi: ExtensionAPI, deps: McpCommandDeps): void {
	const formatStatus = (): string => {
		const servers = deps.getServers();
		const configErrors = deps.getConfigErrors();
		const overridden = deps.getOverridden();
		if (servers.length === 0 && configErrors.length === 0 && overridden.length === 0) {
			return `No MCP servers configured. Add them to ${resolve(getAgentDir(), "mcp.json")} or .pi/mcp.json.`;
		}
		const lines = servers.map((server) => {
			const { name } = server.entry;
			const exposure = exposureOf(server.entry);
			const connection = server.connection;
			if (connection?.state === "needs-auth") {
				const provider = authProviderOf(server.entry);
				if (provider) return `${name}: needs sign-in, run "${APP_NAME} auth login ${provider}" (${exposure})`;
				return `${name}: needs sign-in, run /mcp login ${name} (${exposure})`;
			}
			const tools = connection?.state === "connected" ? `, ${connection.tools.length} tools` : "";
			const state = !isServerEnabled(server)
				? "disabled"
				: connection?.state === "disconnected"
					? "disconnected, reconnects on next call"
					: (connection?.state ?? "starting");
			const error =
				connection?.error && connection.state !== "connected"
					? `\n    ${connection.error.split("\n").join("\n    ")}`
					: "";
			return `${name}: ${state}${tools} (${exposure})${error}`;
		});
		for (const error of configErrors) lines.push(`config error: ${error}`);
		for (const line of overridden) lines.push(`overridden: ${line}`);
		return lines.join("\n");
	};

	/** Resolve the server for a subcommand, asking when the name is omitted and ambiguous. */
	const pickServer = async (
		name: string | undefined,
		ctx: ExtensionCommandContext,
		options: { eligible: (server: McpServer) => boolean; preferred: (server: McpServer) => boolean; none: string },
	): Promise<McpServer | undefined> => {
		if (name) {
			const server = deps.findServer(name);
			if (!server) ctx.ui.notify(`No MCP server named "${name}".`, "error");
			else if (!options.eligible(server)) ctx.ui.notify(options.none, "error");
			return server && options.eligible(server) ? server : undefined;
		}
		const candidates = deps.getServers().filter(options.eligible);
		if (candidates.length === 0) {
			ctx.ui.notify(options.none, "info");
			return undefined;
		}
		const preferred = candidates.filter(options.preferred);
		if (candidates.length === 1) return candidates[0];
		if (preferred.length === 1) return preferred[0];
		const choice = await ctx.ui.select(
			"MCP server",
			candidates.map((server) => server.entry.name),
		);
		return candidates.find((server) => server.entry.name === choice);
	};

	const usesOAuth = (server: McpServer) => server.connection?.oauthUrl !== undefined;
	const oauthPick = {
		eligible: usesOAuth,
		preferred: (server: McpServer) => server.connection?.state === "needs-auth",
		none: "No enabled MCP server uses OAuth. Only HTTP servers without an Authorization header do.",
	};

	const pickOAuthServer = async (
		action: "login" | "logout",
		name: string | undefined,
		ctx: ExtensionCommandContext,
	): Promise<McpServer | undefined> => {
		const isTui = ctx.mode === "tui";
		if (name) {
			const target = deps.findServer(name);
			const provider = target ? authProviderOf(target.entry) : undefined;
			if (target && provider) {
				ctx.ui.notify(providerAuthMessage(target.entry.name, provider, action, isTui), "error");
				return undefined;
			}
			return pickServer(name, ctx, oauthPick);
		}
		const servers = deps.getServers();
		if (!servers.some(usesOAuth)) {
			const providerServers = servers.flatMap((server) => {
				const provider = authProviderOf(server.entry);
				return provider ? [{ server, provider }] : [];
			});
			if (providerServers.length === 1) {
				const { server, provider } = providerServers[0];
				ctx.ui.notify(providerAuthMessage(server.entry.name, provider, action, isTui), "error");
			} else if (providerServers.length > 1) {
				const providers = [...new Set(providerServers.map(({ provider }) => provider))].join(", ");
				ctx.ui.notify(`No enabled MCP server uses OAuth. Run /logout and select a provider (${providers}).`, "info");
			} else {
				ctx.ui.notify(oauthPick.none, "info");
			}
			return undefined;
		}
		return pickServer(undefined, ctx, oauthPick);
	};

	const loginCommand = async (server: McpServer, ctx: ExtensionCommandContext) => {
		const { name } = server.entry;
		if (!ctx.hasUI) {
			ctx.ui.notify(`Signing in to MCP server "${name}" requires interactive mode.`, "error");
			return;
		}
		const signal = deps.getSessionSignal();
		let failure: string | undefined;
		if (ctx.mode === "tui") {
			await showMcpManager(ctx, async (ui) => {
				failure = await deps.signInWithUi(ui, server);
			});
		} else {
			failure = await deps.signIn(server, {
				showAuthorizationUrl: (url) => {
					ctx.ui.notify(`Sign in to MCP server "${name}" in your browser:\n${url.href}`, "info");
					deps.openUrl(url.href);
				},
				promptForRedirectUrl: (promptSignal) =>
					ctx.ui.input(
						`Waiting for sign-in to "${name}". If the browser cannot reach this machine, paste the URL it was redirected to.`,
						"http://127.0.0.1:.../callback?code=...",
						{ signal: promptSignal },
					),
			});
		}
		// The session ended meanwhile, which cancelled the sign-in and made ctx stale.
		if (signal.aborted) return;
		if (failure) {
			ctx.ui.notify(failure, failure === "Sign-in cancelled." ? "info" : "error");
			return;
		}
		deps.ensureDiscoveryActive(ctx);
		ctx.ui.notify(`Signed in to MCP server "${name}" (${server.connection?.tools.length ?? 0} tools).`, "info");
	};

	pi.registerCommand("mcp", {
		description: "Manage MCP servers: sign in, reconnect, enable or disable, and change exposure",
		getArgumentCompletions: (prefix) => {
			const [action, server, ...rest] = prefix.trimStart().split(/\s+/);
			if (rest.length > 0) return null;
			if (server === undefined) {
				return ["login", "logout", "reconnect"]
					.filter((item) => item.startsWith(action ?? ""))
					.map((item) => ({ value: `${item} `, label: item }));
			}
			if (action !== "login" && action !== "logout" && action !== "reconnect") return null;
			const items = deps
				.getServers()
				.filter((candidate) => (action === "reconnect" ? candidate.connection !== undefined : usesOAuth(candidate)))
				.filter((candidate) => candidate.entry.name.startsWith(server))
				.map((candidate) => ({
					value: `${action} ${candidate.entry.name}`,
					label: candidate.entry.name,
					description: describeState(candidate),
				}));
			return items.length > 0 ? items : null;
		},
		handler: async (args, ctx) => {
			const [action, name, ...extra] = args.trim().split(/\s+/).filter(Boolean);
			if (action === undefined) {
				if (ctx.mode === "tui") await showMcpManager(ctx, (ui) => deps.manage(ui, ctx));
				else {
					await deps.getPending();
					ctx.ui.notify(formatStatus(), "info");
				}
				return;
			}
			if (extra.length > 0) {
				ctx.ui.notify(MCP_USAGE, "warning");
				return;
			}
			await deps.getPending();
			switch (action) {
				case "login": {
					const server = await pickOAuthServer("login", name, ctx);
					if (server) await loginCommand(server, ctx);
					return;
				}
				case "logout": {
					const server = await pickOAuthServer("logout", name, ctx);
					if (!server) return;
					const removed = await deps.signOut(server);
					ctx.ui.notify(
						removed
							? `Signed out of MCP server "${server.entry.name}".`
							: `No stored credentials for MCP server "${server.entry.name}".`,
						"info",
					);
					return;
				}
				case "reconnect": {
					const server = await pickServer(name, ctx, {
						eligible: (candidate) => candidate.connection !== undefined,
						preferred: (candidate) =>
							candidate.connection?.state === "failed" || candidate.connection?.state === "disconnected",
						none: "No enabled MCP server to reconnect.",
					});
					if (!server) return;
					const failure = await deps.reconnect(server);
					if (failure) ctx.ui.notify(failure, "error");
					else {
						deps.ensureDiscoveryActive(ctx);
						ctx.ui.notify(`Reconnected to MCP server "${server.entry.name}" (${describeState(server, true, ctx.mode === "tui")}).`, "info");
					}
					return;
				}
				default:
					ctx.ui.notify(MCP_USAGE, "warning");
			}
		},
	});
}
