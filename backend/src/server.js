import "dotenv/config";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { GeminiProvider } from "./ai/geminiProvider.js";
import { createCapabilityAuthorizer } from "./authorization/capabilities.js";
import { createFirestoreConsentProvider } from "./authorization/firestoreConsent.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
console.info("DIVE enabled AI capabilities:", config.enabledAiCapabilities);
const assistantProvider = new GeminiProvider({
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
    timeoutMs: config.geminiTimeoutMs
});
const authorizeCapability = createCapabilityAuthorizer({
    getAdministratorPolicy: async ({ capability }) =>
        config.enabledAiCapabilities.includes(capability),
    getUserConsent: createFirestoreConsentProvider()
});
const app = createApp({ config, assistantProvider, authorizeCapability });

const server = createServer(app);
app.locals.liveSpeechService.attach(server);
server.listen(config.port, "0.0.0.0", () => {
    console.info(`DIVE backend listening on port ${config.port}.`);
});
