/**
 * Выбор AI-провайдера и правило «уходят ли данные за рубеж». Запуск:
 *   npx tsx --conditions=react-server src/features/ai/provider.test.ts
 */
import assert from "node:assert/strict";
import { aiProvider, externalAiConfigured, liveExaminerMode, providerOfModel } from "./provider";

const KEYS = ["AI_PROVIDER", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "REALTIME_ENABLED", "REALTIME_FAKE"];
function env(o: Record<string, string>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, o);
}

env({});
assert.equal(aiProvider(), null, "без ключей — демо");
assert.equal(externalAiConfigured("text"), false);
assert.equal(externalAiConfigured("audio"), false);

// Исправленная ошибка: только OPENAI_API_KEY — текст уходит в OpenAI, согласие обязательно.
env({ OPENAI_API_KEY: "k" });
assert.equal(aiProvider(), "openai");
assert.equal(externalAiConfigured("text"), true);
assert.equal(externalAiConfigured("audio"), true);

env({ ANTHROPIC_API_KEY: "k" });
assert.equal(aiProvider(), "anthropic");
assert.equal(externalAiConfigured("text"), true);

env({ OPENAI_API_KEY: "k", ANTHROPIC_API_KEY: "k" });
assert.equal(aiProvider(), "openai", "по умолчанию — OpenAI");
env({ OPENAI_API_KEY: "k", ANTHROPIC_API_KEY: "k", AI_PROVIDER: "anthropic" });
assert.equal(aiProvider(), "anthropic", "AI_PROVIDER важнее");
env({ ANTHROPIC_API_KEY: "k", AI_PROVIDER: "openai" });
assert.equal(aiProvider(), null, "выбран провайдер без ключа — демо, а не тихая подмена");
env({ OPENAI_API_KEY: "k", AI_PROVIDER: "demo" });
assert.equal(aiProvider(), null);

env({ ELEVENLABS_API_KEY: "k" });
assert.equal(externalAiConfigured("text"), false, "только STT: текст никуда не уходит");
assert.equal(externalAiConfigured("audio"), true, "только STT: голос уходит");

env({ OPENAI_API_KEY: "k" });
assert.equal(liveExaminerMode(), null, "живой экзаменатор выключен без REALTIME_ENABLED");
env({ OPENAI_API_KEY: "k", REALTIME_ENABLED: "1" });
assert.equal(liveExaminerMode(), "real");
env({ REALTIME_ENABLED: "1" });
assert.equal(liveExaminerMode(), null, "без ключа — выключен");

assert.equal(providerOfModel("openai:gpt-6.2-sol"), "openai");
assert.equal(providerOfModel("anthropic:claude-opus-5-5"), "anthropic");
assert.equal(providerOfModel("claude-sonnet-5-5"), "anthropic", "старые записи без префикса");
assert.equal(providerOfModel("demo"), null);
assert.equal(providerOfModel("rule"), null);
assert.equal(providerOfModel("demo-seed"), null);

console.log("ai provider tests: ok");
