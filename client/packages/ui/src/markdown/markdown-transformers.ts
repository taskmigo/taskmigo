import { CHECK_LIST, TRANSFORMERS } from "@lexical/markdown";

// #654: Match GFM tasks before ordinary bullets without treating bare [x] as a list.
const tasks = { ...CHECK_LIST, regExp: /^(\s*)[-*+]\s+(\[([ x])\])\s/i };

export const markdownTransformers = [tasks, ...TRANSFORMERS];
