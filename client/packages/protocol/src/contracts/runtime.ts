import { z } from "zod";
import { defineService } from "../define-service";

export const runtimeContract = defineService({
  ping: {
    output: z.literal("ready"),
  },
});
