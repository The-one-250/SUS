import "dotenv/config";
import { createApp } from "./app.js";
import { GeminiProvider } from "./ai/geminiProvider.js";
import { createCapabilityAuthorizer } from "./authorization/capabilities.js";
import { createFirestoreConsentProvider } from "./authorization/firestoreConsent.js";
import { loadConfig } from "./config.js";
import { getFirebaseAdminFirestore } from "./firebaseAdmin.js";
import { createEntitlementService } from "./billing/entitlements.js";
import { createTaskService } from "./tasks/taskService.js";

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
const getFirestore = getFirebaseAdminFirestore;
const entitlementService = createEntitlementService({
    getFirestore,
    config
});
const taskService = createTaskService({
    getFirestore,
    entitlementService,
    assistantProvider,
    config
});
const app = createApp({
    config,
    assistantProvider,
    authorizeCapability,
    entitlementService,
    taskService
});

void taskService.processDueTasks().catch((error) => {
    console.error("Could not perform initial task scheduler scan.", {
        error: error?.message || "Unknown scheduler error"
    });
});
void entitlementService.reconcileAllAccounts().catch((error) => {
    console.error("Could not reconcile account trials.", {
        error: error?.message || "Unknown entitlement error"
    });
});
const taskScheduler = setInterval(() => {
    void taskService.processDueTasks().catch((error) => {
        console.error("Could not poll scheduled tasks.", {
            error: error?.message || "Unknown scheduler error"
        });
    });
    void entitlementService.reconcileAllAccounts().catch((error) => {
        console.error("Could not reconcile account trials.", {
            error: error?.message || "Unknown entitlement error"
        });
    });
}, config.taskSchedulerPollMs);
taskScheduler.unref?.();

app.listen(config.port, "0.0.0.0", () => {
    console.info(`DIVE backend listening on port ${config.port}.`);
});
