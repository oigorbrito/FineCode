import { createMcpToolName, mcpNamespace } from "@earendil-works/pi-mcp";
import type { TSchema } from "typebox";
import type { ExtensionAPI, ExtensionContext, ToolDefinition } from "../../core/extensions/types.ts";
import { CODEMODE_TOOL_NAME } from "../codemode/tool.ts";
import { TOOL_SEARCH_TOOL_NAME } from "../tool-search/tool.ts";
import { getMcpToolExposure, type McpExposure, type McpServerEntry } from "./config.ts";
import { exposureOf, isServerEnabled, type McpServer } from "./manager.ts";
import { createMcpResourceToolDefinitions } from "./resources.ts";
import type { McpServerConnection } from "./runtime.ts";
import { createMcpToolDefinition, createMcpToolRenderers, type McpToolDetails } from "./tools.ts";

/** Exposures the server's tools can have, known from its config before it connects. */
export function configuredExposures(entry: McpServerEntry): Set<McpExposure> {
	return new Set([exposureOf(entry), ...Object.values(entry.config.toolExposure ?? {})]);
}

export interface McpToolSyncDeps {
	getServers: () => readonly McpServer[];
	findServer: (name: string) => McpServer | undefined;
	getAutoEnableCodemode: () => boolean;
}

/**
 * Synchronizes MCP tool definitions, resource tools, and discovery tools (`codemode` /
 * `tool_search`) with the extension API.
 */
export function createMcpToolSync(pi: ExtensionAPI, deps: McpToolSyncDeps) {
	/** pi tool name to the `<server>\0<tool>` it was assigned to, so names stay unique and stable. */
	const toolOwners = new Map<string, string>();
	/** Tool names currently offered by each server. */
	const serverTools = new Map<string, Set<string>>();
	/** Last definition registered under each tool name, to re-register withdrawn tools as hidden. */
	const definitions = new Map<string, ToolDefinition<TSchema, McpToolDetails>>();
	let resourceToolsExposure: McpExposure | undefined;
	let warnedUnreachable = false;

	// A resumed session renders calls to MCP tools before their server connected, if it ever does.
	pi.registerToolRenderer((toolName, next) => {
		const match = /^mcp__(.+?)__(.+)$/.exec(toolName);
		return next() ?? (match ? createMcpToolRenderers(`${match[1]}/${match[2]}`) : undefined);
	});

	/** Enabled servers with resources whose exposure is not `hidden`, which the resource tools reach. */
	const serversWithResources = (): McpServer[] =>
		deps
			.getServers()
			.filter(
				(server) =>
					server.connection?.hasResources && isServerEnabled(server) && exposureOf(server.entry) !== "hidden",
			);

	const resourceServers = (): McpServerConnection[] =>
		serversWithResources().flatMap((server) => (server.connection ? [server.connection] : []));

	/**
	 * Register the resource tools with the widest exposure of the servers they reach: `direct` when
	 * one of them is direct, and so on. They are hidden when no server has resources.
	 */
	const syncResourceTools = () => {
		const exposures = new Set(serversWithResources().map((server) => exposureOf(server.entry)));
		const exposure = (["direct", "codemode", "deferred"] as const).find((candidate) => exposures.has(candidate));
		const next = exposure ?? "hidden";
		if (next === resourceToolsExposure || (resourceToolsExposure === undefined && next === "hidden")) return;
		const wasDirect = resourceToolsExposure === "direct";
		resourceToolsExposure = next;
		const resourceDefinitions = createMcpResourceToolDefinitions({ exposure: next, servers: resourceServers });
		for (const definition of resourceDefinitions) pi.registerTool(definition);
		if (wasDirect) {
			const names = new Set(resourceDefinitions.map((definition) => definition.name));
			pi.setActiveTools(pi.getActiveTools().filter((name) => !names.has(name)));
		}
	};

	const registerTools = (connection: McpServerConnection) => {
		const server = connection.entry.name;
		const entry = deps.findServer(server)?.entry ?? connection.entry;
		const description = entry.config.description?.trim();
		const namespace = {
			name: mcpNamespace(server),
			// `describeNamespace("docs")` finds `mcp__docs`.
			aliases: [server],
			...(description ? { description } : {}),
			...(connection.instructions ? { instructions: connection.instructions } : {}),
		};
		const previous = serverTools.get(server) ?? new Set<string>();
		const current = new Set<string>();
		// Like Codex, all tools whose names sanitize to the same name get the hash suffix, so which
		// one would keep the plain name does not depend on the order of the list.
		const plain = [...new Set(connection.tools.map((tool) => tool.name))].map((tool) =>
			createMcpToolName(server, tool),
		);
		const assignName = (tool: string, owner: string) => {
			const name = createMcpToolName(server, tool, (candidate) => {
				const existing = toolOwners.get(candidate);
				return (
					(existing !== undefined && existing !== owner) ||
					current.has(candidate) ||
					plain.indexOf(candidate) !== plain.lastIndexOf(candidate)
				);
			});
			toolOwners.set(name, owner);
			current.add(name);
			return name;
		};
		for (const tool of connection.tools) {
			const definition = createMcpToolDefinition({
				server,
				tool,
				name: assignName(tool.name, `${server}\0${tool.name}`),
				exposure: getMcpToolExposure(entry.config, tool.name),
				namespace,
				timeoutMs: connection.timeoutMs,
				getClient: async () => {
					// A prepared call can outlive this definition's connection while the readiness
					// hook waits for a disable/re-enable. Resolve the replacement at execution time.
					const currentServer = deps.findServer(server);
					if (!currentServer || !isServerEnabled(currentServer))
						throw new Error(`MCP server "${server}" is disabled.`);
					const client = currentServer.connection;
					if (!client) throw new Error(`MCP server "${server}" is still starting.`);
					if (
						getMcpToolExposure(currentServer.entry.config, tool.name) === "hidden" ||
						(client.state === "connected" && !client.tools.some((offered) => offered.name === tool.name))
					) {
						throw new Error(`MCP tool "${server}/${tool.name}" is no longer available.`);
					}
					return client;
				},
				readableResources: () => resourceServers().some((currentServer) => currentServer.name === server),
			});
			definitions.set(definition.name, definition);
			pi.registerTool(definition);
		}
		serverTools.set(server, current);
		// Tools cannot be unregistered, so tools the server dropped are re-registered as hidden. When
		// the server offers them again they are registered with their configured exposure above.
		for (const name of previous) {
			const definition = definitions.get(name);
			if (!current.has(name) && definition) pi.registerTool({ ...definition, exposure: "hidden" });
		}
		syncResourceTools();
	};

	/** Make a disabled server's tools unreachable. */
	const hideTools = (server: string) => {
		for (const name of serverTools.get(server) ?? []) {
			const definition = definitions.get(name);
			if (definition) pi.registerTool({ ...definition, exposure: "hidden" });
		}
		serverTools.set(server, new Set());
		syncResourceTools();
	};

	/**
	 * Tools that are not declared to the model are reached through the codemode tool (scripts call
	 * them) or the tool_search tool (it declares them). Either reaches every such tool. Activate the
	 * one the tools' exposure asks for: codemode for `codemode` unless `autoEnableCodemode` is false,
	 * tool_search for `deferred`.
	 */
	const ensureDiscoveryActive = (ctx: ExtensionContext) => {
		// From the config, so the tool is active before the servers connect. Resource tools share
		// their server's exposure.
		const exposures = new Set<McpExposure>();
		for (const server of deps.getServers()) {
			if (isServerEnabled(server)) for (const exposure of configuredExposures(server.entry)) exposures.add(exposure);
		}
		const needsCodemode = exposures.has("codemode");
		const needsToolSearch = exposures.has("deferred");
		if (!needsCodemode && !needsToolSearch) return;
		// Only a tool of these names that declares `reachesTools` can reach MCP tools; another
		// extension's tool of the same name without it is never activated.
		const tools = pi.getAllTools();
		const hasReachingTool = (name: string) => tools.some((tool) => tool.name === name && tool.reachesTools);
		const hasCodemode = hasReachingTool(CODEMODE_TOOL_NAME);
		const hasToolSearch = hasReachingTool(TOOL_SEARCH_TOOL_NAME);
		const active = pi.getActiveTools();
		const activate: string[] = [];
		const autoEnableCodemode = deps.getAutoEnableCodemode();
		if (needsCodemode && hasCodemode && autoEnableCodemode && !active.includes(CODEMODE_TOOL_NAME)) {
			activate.push(CODEMODE_TOOL_NAME);
		}
		if (needsToolSearch && hasToolSearch && !active.includes(TOOL_SEARCH_TOOL_NAME)) {
			activate.push(TOOL_SEARCH_TOOL_NAME);
		}
		if (activate.length > 0) pi.setActiveTools([...active, ...activate]);
		const reachable = [...active, ...activate];
		if (hasCodemode && reachable.includes(CODEMODE_TOOL_NAME)) return;
		if (hasToolSearch && reachable.includes(TOOL_SEARCH_TOOL_NAME)) return;
		if (warnedUnreachable) return;
		warnedUnreachable = true;
		const reason = needsCodemode && hasCodemode && !autoEnableCodemode ? " (autoEnableCodemode is false)" : "";
		ctx.ui.notify(
			`MCP tools are only reachable from the codemode or tool_search tool, but neither is active${reason}; they cannot be called.`,
			"warning",
		);
	};

	const getToolServer = (toolName: string): string | undefined => toolOwners.get(toolName)?.split("\0", 1)[0];

	const syncServerExposure = (server: McpServer) => {
		if (server.connection?.state === "connected") registerTools(server.connection);
		syncResourceTools();
		// Tools no longer exposed directly leave the declared set; direct tools are activated on registration.
		const indirect = new Set(
			pi
				.getAllTools()
				.filter((tool) => tool.exposure !== "direct")
				.map((tool) => tool.name),
		);
		const tools = serverTools.get(server.entry.name) ?? new Set<string>();
		pi.setActiveTools(pi.getActiveTools().filter((name) => !tools.has(name) || !indirect.has(name)));
	};

	const resetSessionState = () => {
		warnedUnreachable = false;
	};

	return {
		registerTools,
		hideTools,
		ensureDiscoveryActive,
		getToolServer,
		syncServerExposure,
		resetSessionState,
	};
}
