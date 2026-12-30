import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { CodemodeSandbox } from "@earendil-works/pi-codemode";
import {
	defineTool,
	type JsonObject,
	MemoryStorage,
	type ToolRegistration,
	ToolResultEntry,
} from "@earendil-works/pi-durable";
import { obj } from "@earendil-works/pi-schema";
import { describe, expect, it } from "vitest";
import { createCodemodeExtension } from "../src/codemode/codemode.ts";
import { allEntries, type ChatSetup, chatSetup, openChat } from "./chat-support.ts";
import { addTool } from "./harness-support.ts";
import { context } from "./session-support.ts";

const Parameters = obj({});
const DONE = fauxAssistantMessage([fauxText("done")]);

function tool(name: string, execute: ToolRegistration<typeof Parameters>["execute"]) {
	return defineTool({ name, description: name, parameters: Parameters, execute, replay: "unsafe" });
}

describe("durable code mode's hint on direct calls of script-only tools", () => {
	const HINT =
		"Tool grep is not available as a direct tool call: call it from a codemode script, as \x60await tools.grep(args)\x60";

	/**
	 * What the model gets for a direct call in a chat with the codemode extension and script-only grep tool.
	 * modelTools filters what the model is offered; respond runs as the model answers.
	 */
	async function modelCall(
		call: { name: string; arguments?: JsonObject },
		options: { modelTools?: readonly ToolRegistration[]; respond?: (setup: ChatSetup) => void } = {},
	) {
		const setup = chatSetup();
		setup.registry.install(createCodemodeExtension({ sandbox: new CodemodeSandbox(), models: false }));
		addTool(setup.registry, { ...tool("grep", async () => ({ output: [] })), callers: ["tools"] });
		setup.faux.setResponses([
			() => {
				options.respond?.(setup);
				return fauxAssistantMessage([fauxToolCall(call.name, call.arguments ?? {}, { id: "d1" })], {
					stopReason: "toolUse",
				});
			},
			DONE,
		]);
		const { harness, root } = await openChat(new MemoryStorage(), setup);
		try {
			if (options.modelTools !== undefined) await root.configure({ modelTools: options.modelTools }, context);
			await (await root.submit({ type: "input", content: "go" }, context)).wait(context);
			const entry = (await allEntries(root)).find((candidate) => ToolResultEntry.is(candidate))!;
			const message = entry.model![0]!;
			return {
				text:
					message.role === "toolResult"
						? message.content.map((item) => (item.type === "text" ? item.text : "")).join("")
						: "",
				diagnostics: entry.data.diagnostics.map(({ message }) => message),
			};
		} finally {
			await harness.close(context);
		}
	}

	it("tells the model to call a tool only scripts may call from a code mode script", async () => {
		expect(await modelCall({ name: "grep" })).toEqual({
			text: `<harness>\n[error] ${HINT}\n</harness>`,
			diagnostics: [HINT],
		});
	});

	it("leaves a tool no one may call as it was", async () => {
		expect((await modelCall({ name: "nope" })).diagnostics).toEqual(["Tool nope is not available"]);
	});

	it("leaves a script-only tool as it was where the model is not offered code mode", async () => {
		expect((await modelCall({ name: "grep" }, { modelTools: [] })).diagnostics).toEqual([
			"Tool grep is not available",
		]);
	});

	it("leaves a tool installed during the run as it was: the next request offers it", async () => {
		const late = tool("late", async () => ({ output: [] }));
		const { diagnostics } = await modelCall({ name: "late" }, { respond: (setup) => addTool(setup.registry, late) });
		expect(diagnostics).toEqual(["Tool late is not available"]);
	});

	it("leaves a script's call that fails tool_unavailable as it was", async () => {
		const unavailable = {
			severity: "error",
			code: "tool_unavailable",
			message: "Tool proxied is not available",
		} as const;
		const respond = (setup: ChatSetup) =>
			addTool(setup.registry, {
				...tool("proxy", async () => ({ output: [], isError: true, diagnostics: [unavailable] })),
				callers: ["tools"],
			});
		const code = "return await tools.proxy({}).catch((error) => error.message);";
		const { text } = await modelCall({ name: "codemode", arguments: { code } }, { respond });
		expect(text).toContain("Tool proxied is not available");
		expect(text).not.toContain("direct tool call");
	});
});
