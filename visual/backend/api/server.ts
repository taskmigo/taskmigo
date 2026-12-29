import { createServer } from "@msw/serve";

import { createApiHandlers } from "./handlers.ts";

const server = createServer(...(await createApiHandlers()));
server.listen(4175, "127.0.0.1");
