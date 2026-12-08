import { existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Api, type Model, normalizeContext, type ProviderHeaders } from "@earendil-works/pi-ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthStorage } from "../src/core/auth-storage.ts";
import { FINECODE_ATTRIBUTION } from "../src/core/client-identity.ts";
import { createAgentSession } from "../src/core/sdk.ts";
import { SessionManager } from "../src/core/session-manager.ts";
import { SettingsManager } from "../src/core/settings-manager.ts";
import { createInMemoryModelRegistry, getModelRuntime } from "./model-runtime-test-utils.ts";

describe("createAgentSession provider attribution headers", () => {
	let tempDir: string;
	let cwd: string;
	let agentDir: string;
	let originalTelemetryEnv: string | undefined;

	beforeEach(() => {
		tempDir = join(tmpdir(), `pi-sdk-attribution-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
		cwd = join(tempDir, "project");
		agentDir = join(tempDir, "agent");
		mkdirSync(cwd, { recursive: true });
		mkdirSync(agentDir, { recursive: true });
		originalTelemetryEnv = process.env.PI_TELEMETRY;
		delete process.env.PI_TELEMETRY;
	});

	afterEach(() => {
		if (originalTelemetryEnv === undefined) {
			delete process.env.PI_TELEMETRY;
		} else {
			process.env.PI_TELEMETRY = originalTelemetryEnv;
		}
		if (tempDir && existsSync(tempDir)) {
			rmSync(tempDir, { recursive: true, force: true });
		}
	});

	function createModel(provider: string, baseUrl: string, id = `${provider}-test-model`): Model<Api> {
		return {
			id,
			name: `${provider} Test Model`,
			api: "openai-completions",
			provider,
			baseUrl,
			reasoning: false,
			input: ["text"],
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
			contextWindow: 128000,
			maxTokens: 4096,
		};
	}

	async function captureHeaders(
		model: Model<Api>,
		options: {
			telemetryEnabled?: boolean;
			providerHeaders?: Record<string, string>;
			requestHeaders?: Record<string, string>;
			sessionId?: string;
		} = {},
	): Promise<ProviderHeaders | undefined> {
		const settingsManager = SettingsManager.create(cwd, agentDir);
		if (options.telemetryEnabled === false) {
			settingsManager.setEnableInstallTelemetry(false);
		}

		const authStorage = AuthStorage.inMemory({
			[model.provider]: {
				type: "api_key",
				key: "test-api-key",
				...(model.provider === "cloudflare-workers-ai" ? { env: { CLOUDFLARE_ACCOUNT_ID: "test-account" } } : {}),
			},
		});
		const modelRegistry = await createInMemoryModelRegistry(authStorage);
		// Attribution headers are added by the provider adapters, so read what goes on the wire.
		const wireHeaders: { current?: Record<string, string> } = {};
		vi.stubGlobal(
			"fetch",
			vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
				wireHeaders.current = Object.fromEntries(new Headers(init?.headers).entries());
				return new Response("{}", { status: 500 });
			}),
		);

		modelRegistry.registerProvider(model.provider, {
			api: model.api,
			headers: options.providerHeaders,
		});

		const modelRuntime = getModelRuntime(modelRegistry);
		const sessionManager = SessionManager.inMemory(cwd);
		if (options.sessionId) {
			sessionManager.newSession({ id: options.sessionId });
		}

		const { session } = await createAgentSession({
			cwd,
			agentDir,
			model,
			modelRuntime,
			settingsManager,
			sessionManager,
		});

		try {
			const stream = await session.agent.streamFunction(model, normalizeContext({ messages: [] }), {
				sessionId: session.sessionId,
				...(options.requestHeaders ? { headers: options.requestHeaders } : {}),
			});
			await stream.result().catch(() => undefined);
			return wireHeaders.current;
		} finally {
			vi.unstubAllGlobals();
			session.dispose();
			modelRegistry.unregisterProvider(model.provider);
		}
	}

	it("identifies FineCode in OpenRouter attribution without claiming the Pi website", async () => {
		const headers = await captureHeaders(createModel("openrouter", "https://openrouter.ai/api/v1"));

		expect(headers?.["http-referer"]).toBe(FINECODE_ATTRIBUTION.url);
		expect(headers?.["x-openrouter-title"]).toBe("FineCode");
		expect(headers?.["x-openrouter-categories"]).toBe("cli-agent");
	});

	it("does not add attribution headers when telemetry is disabled", async () => {
		const headers = await captureHeaders(createModel("openrouter", "https://openrouter.ai/api/v1"), {
			telemetryEnabled: false,
		});

		expect(headers?.["http-referer"]).toBeUndefined();
		expect(headers?.["x-openrouter-title"]).toBeUndefined();
		expect(headers?.["x-openrouter-categories"]).toBeUndefined();
	});

	it("identifies FineCode for custom providers routed through OpenRouter", async () => {
		const headers = await captureHeaders(createModel("custom-openrouter", "https://openrouter.ai/api/v1"));

		expect(headers?.["http-referer"]).toBe(FINECODE_ATTRIBUTION.url);
		expect(headers?.["x-openrouter-title"]).toBe("FineCode");
		expect(headers?.["x-openrouter-categories"]).toBe("cli-agent");
	});

	it("preserves legacy OpenRouter base URL matching with FineCode attribution", async () => {
		const headers = await captureHeaders(createModel("custom-openrouter", "https://legacy.example/openrouter.ai/v1"));

		expect(headers?.["http-referer"]).toBe(FINECODE_ATTRIBUTION.url);
		expect(headers?.["x-openrouter-title"]).toBe("FineCode");
		expect(headers?.["x-openrouter-categories"]).toBe("cli-agent");
	});

	it("lets provider and request headers override the defaults", async () => {
		const headers = await captureHeaders(createModel("openrouter", "https://openrouter.ai/api/v1"), {
			providerHeaders: {
				"http-referer": "https://provider.example",
				"x-openrouter-categories": "provider-category",
			},
			requestHeaders: {
				"x-openrouter-title": "request-title",
			},
		});

		expect(headers?.["http-referer"]).toBe("https://provider.example");
		expect(headers?.["x-openrouter-title"]).toBe("request-title");
		expect(headers?.["x-openrouter-categories"]).toBe("provider-category");
	});

	it("identifies FineCode on direct NVIDIA NIM endpoints", async () => {
		const headers = await captureHeaders(createModel("custom-nim", "https://integrate.api.nvidia.com/v1"));

		expect(headers?.["x-billing-invoke-origin"]).toBe("FineCode");
	});

	it("identifies FineCode for the NVIDIA provider", async () => {
		const headers = await captureHeaders(createModel("nvidia", "https://example.test/v1"));

		expect(headers?.["x-billing-invoke-origin"]).toBe("FineCode");
	});

	it("does not add NVIDIA NIM attribution headers when telemetry is disabled", async () => {
		const headers = await captureHeaders(createModel("nvidia", "https://integrate.api.nvidia.com/v1"), {
			telemetryEnabled: false,
		});

		expect(headers?.["x-billing-invoke-origin"]).toBeUndefined();
	});

	it("lets provider and request headers override NVIDIA NIM defaults", async () => {
		const headers = await captureHeaders(createModel("nvidia", "https://integrate.api.nvidia.com/v1"), {
			providerHeaders: {
				"x-billing-invoke-origin": "Provider",
			},
			requestHeaders: {
				"x-billing-invoke-origin": "Request",
			},
		});

		expect(headers?.["x-billing-invoke-origin"]).toBe("Request");
	});

	it("does not add NVIDIA NIM attribution headers for NVIDIA models routed through OpenRouter", async () => {
		const headers = await captureHeaders(
			createModel("openrouter", "https://openrouter.ai/api/v1", "nvidia/nemotron-3-super-120b-a12b"),
		);

		expect(headers?.["http-referer"]).toBe(FINECODE_ATTRIBUTION.url);
		expect(headers?.["x-openrouter-title"]).toBe("FineCode");
		expect(headers?.["x-billing-invoke-origin"]).toBeUndefined();
	});

	it("does not add NVIDIA NIM attribution headers for NVIDIA models routed through Vercel AI Gateway", async () => {
		const headers = await captureHeaders(
			createModel("vercel-ai-gateway", "https://ai-gateway.vercel.sh/v1", "nvidia/nemotron-3-super-120b-a12b"),
		);

		expect(headers?.["x-billing-invoke-origin"]).toBeUndefined();
	});

	// Upstream sends its detailed User-Agent to Cloudflare (CHANGELOG 1.7.0). FineCode keeps that
	// behavior, so its requests identify as pi in the User-Agent; attribution headers stay FineCode's.
	it("sends the detailed User-Agent to Cloudflare, as upstream does", async () => {
		const headers = await captureHeaders(
			createModel("cloudflare-workers-ai", "https://api.cloudflare.com/client/v4/accounts/test/ai/run/model"),
		);

		expect(headers?.["user-agent"]).toMatch(/^pi\/\S+ \(/);
	});

	it("adds OpenCode session headers", async () => {
		const headers = await captureHeaders(createModel("opencode", "https://opencode.ai/zen/v1"), {
			sessionId: "opencode-session",
		});

		expect(headers?.["x-opencode-session"]).toBe("opencode-session");
		expect(headers?.["x-opencode-client"]).toBe(FINECODE_ATTRIBUTION.name);
	});

	it("lets configured OpenCode headers override the defaults", async () => {
		const headers = await captureHeaders(createModel("opencode", "https://opencode.ai/zen/v1"), {
			sessionId: "opencode-session",
			providerHeaders: {
				"x-opencode-session": "configured-session",
				"x-opencode-client": "configured-client",
			},
		});

		expect(headers?.["x-opencode-session"]).toBe("configured-session");
		expect(headers?.["x-opencode-client"]).toBe("configured-client");
	});
});
