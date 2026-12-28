import Anthropic from "@anthropic-ai/sdk";
import type { AskModel } from "./classify.js";

export function claude(apiKey: string, model: string): AskModel {
  // The SDK retries rate limits and network errors itself
  const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 20_000 });
  return async (system, messages) => {
    const response = await client.messages.create({ model, max_tokens: 300, system, messages });
    return response.content.map((block) => (block.type === "text" ? block.text : "")).join("").trim();
  };
}
