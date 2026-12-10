import { type ClientAttribution, type ClientIdentity, PI_ATTRIBUTION } from "@earendil-works/pi-ai";
import { PACKAGE_NAME, VERSION } from "../config.ts";

export const FINECODE_ATTRIBUTION: ClientAttribution = {
	name: "FineCode",
	url: "https://github.com/oigorbrito/FineCode",
	categories: ["cli-agent"],
};

/**
 * How requests identify to providers: a detailed `User-Agent` with version and attribution.
 */
export function getClientIdentity(): ClientIdentity {
	const defaultAttribution = PACKAGE_NAME === "finecode" ? FINECODE_ATTRIBUTION : PI_ATTRIBUTION;
	return {
		userAgent: "detailed",
		version: VERSION,
		attribution: defaultAttribution,
	};
}
