// Upstream activity: sync upstream issues and pull requests locally, and serve the PR review UI.
// See README.md.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Corpus, type PullRequestDecisionStatus, REPO } from "./github.ts";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.TRIAGE_DATA ?? join(scriptDir, "data");
mkdirSync(dataDir, { recursive: true });
const syncMinutes = Number(process.env.TRIAGE_SYNC_MINUTES ?? 20);

const corpus = new Corpus(join(dataDir, "corpus.json"), Number(process.env.TRIAGE_CORPUS_DAYS ?? 120));

const tokenPath = join(dataDir, "token");
if (!existsSync(tokenPath)) writeFileSync(tokenPath, randomBytes(24).toString("hex"), { mode: 0o600 });
const token = readFileSync(tokenPath, "utf8").trim();

const sync = { running: false, lastSync: "", lastError: "", lastCount: 0 };
async function runSync(): Promise<void> {
	if (sync.running) return;
	sync.running = true;
	try {
		sync.lastCount = await corpus.sync();
		sync.lastSync = new Date().toISOString();
		sync.lastError = "";
	} catch (error) {
		sync.lastError = error instanceof Error ? error.message : String(error);
		console.error("sync:", error);
	} finally {
		sync.running = false;
	}
}

function view() {
	return {
		repo: REPO,
		pullRequests: corpus.allPullRequests().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
		sync,
	};
}

function authorized(req: IncomingMessage): boolean {
	const cookie = /(?:^|;\s*)triage=([0-9a-f]+)/.exec(req.headers.cookie ?? "")?.[1] ?? "";
	return cookie.length === token.length && timingSafeEqual(Buffer.from(cookie), Buffer.from(token));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>;
}

function send(res: ServerResponse, status: number, body: string, type = "application/json"): void {
	res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
	res.end(body);
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
	const url = new URL(req.url ?? "/", "http://localhost");
	if (url.searchParams.get("t") === token) {
		res.writeHead(302, {
			"set-cookie": `triage=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`,
			location: "/",
		});
		res.end();
		return;
	}
	if (!authorized(req)) return send(res, 401, "Open the link with ?t=<token> once.", "text/plain");

	if (req.method === "GET" && url.pathname === "/") {
		return send(res, 200, readFileSync(join(scriptDir, "ui.html"), "utf8"), "text/html; charset=utf-8");
	}
	if (req.method === "GET" && url.pathname === "/api/state") return send(res, 200, JSON.stringify(view()));
	if (req.method === "POST" && url.pathname === "/api/sync") {
		void runSync();
		return send(res, 202, "{}");
	}
	if (req.method === "POST" && url.pathname === "/api/pr-decide") {
		const body = await readJson(req);
		const statuses: PullRequestDecisionStatus[] = ["pending", "port", "adapt", "decline"];
		if (typeof body.status !== "string" || !statuses.includes(body.status as PullRequestDecisionStatus)) {
			return send(res, 400, '{"error":"bad pull request decision"}');
		}
		const number = Number(body.number);
		if (!Number.isSafeInteger(number) || number < 1) return send(res, 400, '{"error":"bad pull request number"}');
		if (!corpus.allPullRequests().some((pullRequest) => pullRequest.number === number)) {
			return send(res, 404, '{"error":"pull request not found"}');
		}
		corpus.decidePullRequest(
			number,
			body.status as PullRequestDecisionStatus,
			typeof body.note === "string" ? body.note.slice(0, 16_000) : "",
		);
		return send(res, 200, "{}");
	}
	send(res, 404, '{"error":"not found"}');
}

const server = createServer((req, res) => {
	handle(req, res).catch((error: unknown) => {
		console.error(error);
		if (!res.headersSent) send(res, 500, JSON.stringify({ error: String(error) }));
	});
});
const socket = process.env.TRIAGE_SOCKET;
if (socket) {
	if (existsSync(socket)) unlinkSync(socket);
	server.listen(socket, () => chmodSync(socket, 0o660));
	console.log(`listening on ${socket}, token in ${tokenPath}`);
} else {
	const port = Number(process.env.TRIAGE_PORT ?? 7788);
	server.listen(port, "127.0.0.1");
	console.log(`http://127.0.0.1:${port}/?t=<token from ${tokenPath}>`);
}

void runSync();
setInterval(() => void runSync(), syncMinutes * 60_000);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		server.close();
		process.exit(0);
	});
}
