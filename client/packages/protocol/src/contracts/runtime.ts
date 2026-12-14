import { z } from "zod";
import { defineService } from "#/define-service.ts";

export const runtimeContract = defineService({
  ping: {
    output: z.literal("ready"),
  },
});
