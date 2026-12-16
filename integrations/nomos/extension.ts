import { createAdapter } from "./adapter.mjs";

// Explicit opt-in. Configure the absolute binary path outside the writable workspace.
export default createAdapter({ binary: process.env.PI_NOMOS_BIN });
