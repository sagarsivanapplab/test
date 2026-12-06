import { setupServer } from "msw/node";
import { handlers } from "./handlers";

/** Node-side MSW for Vitest. The app itself answers mocked calls with msw getResponse (lib/api/client.ts). */
export const server = setupServer(...handlers);
