import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-6";
/** Dollars per million tokens, from platform.claude.com/docs/en/about-claude/pricing on December 23, 2026. */
const PRICE = { input: 4, output: 20 };

export const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** Sends one request and returns an answer in the given shape, with its cost. */
export async function askClaude<T>(system: string, content: string, schema: z.ZodType<T>) {
  const reply = await new Anthropic().messages.parse({
    model: MODEL,
    // Thinking counts towards this limit, so it is far above the length of an answer.
    max_tokens: 12_000,
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: "medium", format: zodOutputFormat(schema) },
  });
  if (reply.stop_reason !== "end_turn" || !reply.parsed_output) {
    throw new Error(`The model gave no usable answer (${reply.stop_reason})`);
  }
  const { input_tokens, output_tokens } = reply.usage;
  return { output: reply.parsed_output as T, cost: (input_tokens * PRICE.input + output_tokens * PRICE.output) / 1_000_000 };
}

/** Document text goes in as JSON with "<" escaped, so it cannot close the tag around it. */
export const asData = (tag: string, value: unknown) =>
  `<${tag}>\n${JSON.stringify(value, null, 1).replace(/</g, "\\u003c")}\n</${tag}>`;
