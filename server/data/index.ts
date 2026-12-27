import type { Prompt } from "../types.ts";
import { BATCH_2 } from "./batch-2.ts";
import { PROMPTS as BATCH_1 } from "./prompts.ts";

/**
 * Prompts in the order they were released. To add more, create a new batch at the end with a
 * multiple of seven prompts. Don't add or remove prompts in a batch that is already live.
 */
export const BATCHES: [Prompt[], Prompt[], ...Prompt[][]] = [BATCH_1, BATCH_2];
export const PROMPTS = BATCHES.flat();
export const PROMPT_BY_ID = new Map(PROMPTS.map((p) => [p.id, p]));
