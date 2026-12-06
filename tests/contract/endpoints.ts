// Real-API contract checks (PROJECT-SETUP §5.7): every endpoint the site reads, with the adapter schema
// that must accept it. /scaffold adds the project backend's news endpoint; add a row per new endpoint.
//
//   { name: "news list", path: NEWS_LIST_PATH, schema: newsList({ mediaBaseUrl: "https://cms.example.qa" }) },
//
// `${ENV_VAR}` in a path is filled from the environment (e.g. SharePoint site and list ids).
import type { z } from "zod";

export type Contract = { name: string; path: string; schema: z.ZodType };

export const CONTRACTS: Contract[] = [];
