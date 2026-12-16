
/* =====================================
   DIVE AI - MAIN JAVASCRIPT
===================================== */

const DIVE_PERMISSION_DEFAULTS = Object.freeze({
    microphone: true,
    camera: false,
    files: true,
    internet: true,
    location: false,
    memory: true,
    speaker: true,
    externalTools: false,
    dataAnalysis: false
});
const DIVE_PERMISSION_STORAGE_KEY = "diveAiPermissionPreferences";
const DIVE_LIVE_VISION_INTERVAL_MS = 15_000;
const DIVE_LANGUAGE_STORAGE_KEY = "diveAiLanguage";
const DIVE_THEME_STORAGE_KEY = "diveAiTheme";
const DIVE_THEMES = Object.freeze(["dark", "light", "midnight", "warm", "system"]);
const DIVE_APPEARANCE_STORAGE_KEY = "diveAiAppearance";
const DIVE_APPEARANCE_DEFAULTS = Object.freeze({
    layout: "split",
    orb: "radiant",
    waveform: "bars",
    avatar: "abstract",
    motion: "subtle",
    cardShape: "rounded",
    buttonShape: "pill",
    panelStyle: "glass",
    borderStyle: "subtle",
    shadowStyle: "subtle",
    iconStyle: "outlined",
    messageStyle: "rounded",
    chatPosition: "right",
    chatWidth: 42,
    researchLayout: "cards",
    documentLayout: "stacked",
    chartStyle: "bars",
    responseWidth: 85,
    panelPosition: "inline",
    fullScreen: false,
    backgroundStyle: "gradient",
    reducedEffects: false,
    highContrast: false,
    spacing: "comfortable"
});
const DIVE_APPEARANCE_OPTIONS = Object.freeze({
    layout: ["immersive", "split", "workspace", "minimal"],
    orb: ["radiant", "ring", "flat"],
    waveform: ["bars", "line", "pulse"],
    avatar: ["abstract", "initial", "minimal"],
    motion: ["dynamic", "subtle", "none"],
    cardShape: ["rounded", "square", "minimal"],
    buttonShape: ["pill", "rounded", "square"],
    panelStyle: ["glass", "solid", "transparent"],
    borderStyle: ["subtle", "visible", "none"],
    shadowStyle: ["off", "subtle", "prominent"],
    iconStyle: ["minimal", "outlined", "filled"],
    messageStyle: ["rounded", "flat", "compact"],
    chatPosition: ["right", "left"],
    researchLayout: ["cards", "compact"],
    documentLayout: ["stacked", "side-by-side"],
    chartStyle: ["bars", "table", "compact"],
    panelPosition: ["inline", "floating", "fixed"],
    backgroundStyle: ["solid", "gradient", "abstract", "animated", "minimal"],
    spacing: ["comfortable", "compact"]
});

function normalizeDiveAppearance(value = {}) {
    const source = value && typeof value === "object" ? value : {};
    const appearance = { ...DIVE_APPEARANCE_DEFAULTS };
    Object.entries(DIVE_APPEARANCE_OPTIONS).forEach(([key, options]) => {
        if (options.includes(source[key])) appearance[key] = source[key];
    });
    ["fullScreen", "reducedEffects", "highContrast"].forEach((key) => {
        if (typeof source[key] === "boolean") appearance[key] = source[key];
    });
    ["chatWidth", "responseWidth"].forEach((key) => {
        const number = Number(source[key]);
        if (Number.isFinite(number)) {
            const min = key === "chatWidth" ? 35 : 55;
            const max = key === "chatWidth" ? 65 : 100;
            appearance[key] = Math.min(max, Math.max(min, Math.round(number)));
        }
    });
    return appearance;
}

function applyDiveAppearance(value) {
    const appearance = normalizeDiveAppearance(value);
    const root = document.documentElement;
    Object.entries(appearance).forEach(([key, setting]) => {
        root.dataset[key] = String(setting);
    });
    root.style.setProperty("--chat-width", `${appearance.chatWidth}%`);
    root.style.setProperty("--response-width", `${appearance.responseWidth}%`);
    window.DIVE_APPEARANCE_SETTINGS = appearance;
    return appearance;
}

function saveDiveAppearance(value) {
    const appearance = normalizeDiveAppearance(value);
    window.localStorage.setItem(DIVE_APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
    return applyDiveAppearance(appearance);
}

window.DIVEAppearance = Object.freeze({
    defaults: DIVE_APPEARANCE_DEFAULTS,
    get: () => normalizeDiveAppearance(window.DIVE_APPEARANCE_SETTINGS),
    apply: applyDiveAppearance,
    save: saveDiveAppearance,
    reset: () => saveDiveAppearance(DIVE_APPEARANCE_DEFAULTS)
});

const buttonDisabledStates = new WeakMap();

function renderLucideIcons() {
    if (typeof window.lucide?.createIcons === "function") {
        window.lucide.createIcons();
    }
}

function createLucideIcon(name, className = "button-icon") {
    const icon = document.createElement("i");
    icon.dataset.lucide = name;
    icon.className = className;
    icon.setAttribute("aria-hidden", "true");
    return icon;
}

function setButtonLoading(button, isLoading) {
    if (!button) return;
    if (isLoading) {
        if (!buttonDisabledStates.has(button)) {
            buttonDisabledStates.set(button, button.disabled);
        }
        button.disabled = true;
        button.classList.add("is-loading");
        button.setAttribute("aria-busy", "true");
        return;
    }

    if (buttonDisabledStates.has(button)) {
        button.disabled = buttonDisabledStates.get(button);
        buttonDisabledStates.delete(button);
    }
    button.classList.remove("is-loading");
    button.removeAttribute("aria-busy");
}

async function withButtonLoading(button, action) {
    setButtonLoading(button, true);
    try {
        return await action();
    } finally {
        setButtonLoading(button, false);
    }
}

const DIVE_TRANSLATIONS = {
    en: {
        pageTitle: "DIVE AI | Sustainability Assistant", statusOffline: "AI not connected",
        languageLabel: "Select language", profileLink: "Profile", greetingPrefix: "Hello,",
        greetingFallback: "there", assistantSubtitle: "Sustainability Intelligence",
        mission: "Artificial intelligence for a more sustainable Earth.",
        micLabel: "Activate microphone", voiceReady: "Tap the microphone and speak to DIVE...",
        voiceHint: "Your microphone only listens when you activate it.",
        cameraActivate: "Activate camera",
        cameraPrivacy: "Camera stays off until you activate it. Preview is local; a frame is sent only when you choose Analyze or Start Live Vision.",
        cameraActive: "Camera active", cameraStop: "Stop camera", cameraOff: "Camera is off.",
        liveVisionStart: "Start Live Vision", liveVisionStop: "Stop Live Vision",
        liveVisionDisclosure: "Live Vision sends one still image about every 15 seconds while active. It does not send continuous video.",
        liveVisionStarted: "Live Vision is active. A still frame is sent about every 15 seconds.",
        liveVisionSampling: "Analyzing a still frame. Separate snapshots do not establish continuous observation.",
        liveVisionFailed: "Live Vision stopped because this frame could not be analyzed.",
        chatTitle: "Chat with DIVE",
        chatSubtitle: "Speak or type here; your conversation stays together.",
        researchButton: "Research",
        chatWelcome: "Explore climate, clean energy, waste, ecosystems, and practical sustainability solutions. Ask DIVE by voice or text.",
        attachmentLabel: "Choose an image or document", chatPlaceholder: "Ask DIVE anything...",
        sendLabel: "Send message", backendUnavailable: "Gemini is not connected yet. Your request will not be sent to an AI service.",
        researchTitle: "Research a Sustainability Topic",
        researchSubtitle: "Explore environmental evidence and solutions with DIVE.",
        researchPlaceholder: "What would you like to research?", searchButton: "Search",
        researchResults: "Research results", returnVoice: "← Return to Voice Assistant",
        footerTagline: "Powered by Intelligence. Inspired by Possibility.",
        micListening: "Listening to you...", micListeningHint: "Speak naturally. DIVE is listening.",
        youSaid: "You said: {transcript}", micDenied: "Microphone permission was denied.",
        noSpeech: "No speech detected. Tap to try again.",
        voiceUnsupported: "Voice recognition is not supported by this browser.",
        voiceError: "Voice recognition encountered an error.",
        micWait: "Please wait before trying again.",
        micDisabled: "Microphone use is disabled in Profile > Privacy & Permissions.",
        cameraDisabled: "Camera permission is disabled. Enable it in Profile > Privacy & Permissions first.",
        cameraUnavailable: "Camera access is unavailable. Use a supported browser on a secure connection.",
        cameraWaiting: "Waiting for camera permission…",
        cameraPreviewOnly: "Local preview only. DIVE is not sending or saving camera images.",
        cameraStopped: "Camera stopped. No footage was saved or sent.",
        cameraEnded: "Camera access ended or was revoked.",
        cameraDisabledElsewhere: "Camera access was disabled in another tab.",
        cameraError: "Camera access failed: {error}",
        researchDisabled: "Internet research is disabled in Profile > Privacy & Permissions.",
        voiceNotProcessed: "Voice request captured in this page only; Gemini is not connected, so it was not processed.",
        messageNotProcessed: "Request saved in this page only; Gemini is not connected, so it was not processed.",
        attachmentSelected: "Selected file: {name}. It will not be uploaded until backend support is connected.",
        filesDisabled: "Photo and file access is disabled in Profile > Privacy & Permissions.",
        researchUnavailable: "Research is not connected yet",
        researchNotPerformed: "No web search was performed for “{query}”. Connect Gemini through a secure backend and a search service to enable sourced research.",
        activityHeading: "DIVE activity", activitySources: "Sources",
        activityChart: "Data visualization", activityDocument: "Extracted document text",
        activityExplanation: "More explanation", activityContinue: "Continue exploring",
        activityThinking: "Thinking", activitySearching: "Searching", activityAnalyzing: "Analyzing findings",
        activityVision: "Vision analysis", activityDocumentPhase: "Document analysis",
        activityChartPhase: "Preparing visualization", activitySpeaking: "Speaking",
        activityListening: "Listening", activityTranscribed: "Speech transcribed",
        activityListeningStopped: "Listening stopped", activityCompleted: "Completed",
        activityError: "Could not complete"
    },
    fr: {
        pageTitle: "DIVE AI | Assistant pour la durabilité", statusOffline: "IA non connectée",
        languageLabel: "Choisir la langue", profileLink: "Profil", greetingPrefix: "Bonjour,",
        greetingFallback: "à vous", assistantSubtitle: "Intelligence au service de la durabilité",
        mission: "L’intelligence artificielle pour une Terre plus durable.",
        micLabel: "Activer le microphone", voiceReady: "Touchez le microphone et parlez à DIVE…",
        voiceHint: "Le microphone n’écoute que lorsque vous l’activez.",
        cameraActivate: "Activer la caméra",
        cameraPrivacy: "La caméra reste éteinte jusqu’à son activation. L’aperçu est local ; une image est envoyée uniquement si vous choisissez Analyser ou Vision en direct.",
        cameraActive: "Caméra active", cameraStop: "Arrêter la caméra", cameraOff: "La caméra est éteinte.",
        liveVisionStart: "Démarrer la vision en direct", liveVisionStop: "Arrêter la vision en direct",
        liveVisionDisclosure: "La vision en direct envoie une image fixe environ toutes les 15 secondes lorsqu’elle est active. Aucune vidéo continue n’est envoyée.",
        liveVisionStarted: "La vision en direct est active. Une image fixe est envoyée environ toutes les 15 secondes.",
        liveVisionSampling: "Analyse d’une image fixe. Des instantanés distincts ne prouvent pas une observation continue.",
        liveVisionFailed: "La vision en direct s’est arrêtée, car cette image n’a pas pu être analysée.",
        chatTitle: "Discuter avec DIVE",
        chatSubtitle: "Parlez ou écrivez ici ; votre conversation reste réunie.",
        researchButton: "Recherche",
        chatWelcome: "Explorez le climat, les énergies propres, les déchets, les écosystèmes et des solutions durables concrètes. Échangez avec DIVE par la voix ou par écrit.",
        attachmentLabel: "Choisir une image ou un document", chatPlaceholder: "Demandez ce que vous voulez à DIVE…",
        sendLabel: "Envoyer le message", backendUnavailable: "Gemini n’est pas encore connecté. Votre demande ne sera pas envoyée à un service d’IA.",
        researchTitle: "Rechercher un sujet de durabilité",
        researchSubtitle: "Explorez les données environnementales et les solutions avec DIVE.",
        researchPlaceholder: "Que souhaitez-vous rechercher ?", searchButton: "Rechercher",
        researchResults: "Résultats de recherche", returnVoice: "← Retour à l’assistant vocal",
        footerTagline: "Propulsé par l’intelligence. Inspiré par les possibles.",
        micListening: "Je vous écoute…", micListeningHint: "Parlez naturellement. DIVE vous écoute.",
        youSaid: "Vous avez dit : {transcript}", micDenied: "L’autorisation du microphone a été refusée.",
        noSpeech: "Aucune parole détectée. Touchez pour réessayer.",
        voiceUnsupported: "La reconnaissance vocale n’est pas prise en charge par ce navigateur.",
        voiceError: "Une erreur de reconnaissance vocale s’est produite.",
        micWait: "Veuillez patienter avant de réessayer.",
        micDisabled: "Le microphone est désactivé dans Profil > Confidentialité et autorisations.",
        cameraDisabled: "La caméra est désactivée. Activez-la d’abord dans Profil > Confidentialité et autorisations.",
        cameraUnavailable: "La caméra est indisponible. Utilisez un navigateur compatible sur une connexion sécurisée.",
        cameraWaiting: "En attente de l’autorisation de la caméra…",
        cameraPreviewOnly: "Aperçu local uniquement. DIVE n’envoie ni n’enregistre les images.",
        cameraStopped: "Caméra arrêtée. Aucune vidéo n’a été enregistrée ni envoyée.",
        cameraEnded: "L’accès à la caméra a pris fin ou a été révoqué.",
        cameraDisabledElsewhere: "L’accès à la caméra a été désactivé dans un autre onglet.",
        cameraError: "Échec de l’accès à la caméra : {error}",
        researchDisabled: "La recherche Internet est désactivée dans Profil > Confidentialité et autorisations.",
        voiceNotProcessed: "Demande vocale capturée uniquement sur cette page ; Gemini n’est pas connecté, elle n’a pas été traitée.",
        messageNotProcessed: "Demande enregistrée uniquement sur cette page ; Gemini n’est pas connecté, elle n’a pas été traitée.",
        attachmentSelected: "Fichier sélectionné : {name}. Il ne sera pas téléversé tant que le serveur n’est pas connecté.",
        filesDisabled: "L’accès aux photos et fichiers est désactivé dans Profil > Confidentialité et autorisations.",
        researchUnavailable: "La recherche n’est pas encore connectée",
        researchNotPerformed: "Aucune recherche Web n’a été effectuée pour « {query} ». Connectez Gemini à un serveur sécurisé et à un service de recherche pour activer les sources.",
        activityHeading: "Activité de DIVE", activitySources: "Sources",
        activityChart: "Visualisation des données", activityDocument: "Texte extrait du document",
        activityExplanation: "Plus d’explications", activityContinue: "Continuer l’exploration",
        activityThinking: "Réflexion", activitySearching: "Recherche", activityAnalyzing: "Analyse des résultats",
        activityVision: "Analyse visuelle", activityDocumentPhase: "Analyse du document",
        activityChartPhase: "Préparation de la visualisation", activitySpeaking: "Parole",
        activityListening: "Écoute", activityTranscribed: "Parole transcrite",
        activityListeningStopped: "Écoute arrêtée", activityCompleted: "Terminé",
        activityError: "Échec de l’opération"
    },
    ar: {
        pageTitle: "DIVE AI | مساعد الاستدامة", statusOffline: "الذكاء الاصطناعي غير متصل",
        languageLabel: "اختيار اللغة", profileLink: "الملف الشخصي", greetingPrefix: "مرحبًا،",
        greetingFallback: "بك", assistantSubtitle: "ذكاء من أجل الاستدامة",
        mission: "الذكاء الاصطناعي من أجل أرض أكثر استدامة.",
        micLabel: "تفعيل الميكروفون", voiceReady: "اضغط على الميكروفون وتحدث إلى DIVE...",
        voiceHint: "لن يستمع الميكروفون إلا عند تفعيله.",
        cameraActivate: "تفعيل الكاميرا",
        cameraPrivacy: "تظل الكاميرا متوقفة حتى تفعيلها. المعاينة محلية؛ لا تُرسل صورة إلا عند اختيار التحليل أو الرؤية المباشرة.",
        cameraActive: "الكاميرا نشطة", cameraStop: "إيقاف الكاميرا", cameraOff: "الكاميرا متوقفة.",
        liveVisionStart: "بدء الرؤية المباشرة", liveVisionStop: "إيقاف الرؤية المباشرة",
        liveVisionDisclosure: "ترسل الرؤية المباشرة صورة ثابتة كل 15 ثانية تقريبًا أثناء تشغيلها. لا يُرسل فيديو مستمر.",
        liveVisionStarted: "الرؤية المباشرة نشطة. تُرسل صورة ثابتة كل 15 ثانية تقريبًا.",
        liveVisionSampling: "جارٍ تحليل صورة ثابتة. لا تثبت اللقطات المنفصلة مراقبة مستمرة.",
        liveVisionFailed: "توقفت الرؤية المباشرة لتعذر تحليل هذه الصورة.",
        chatTitle: "الدردشة مع DIVE",
        chatSubtitle: "تحدث أو اكتب هنا؛ ستبقى محادثتك في مكان واحد.",
        researchButton: "بحث",
        chatWelcome: "استكشف المناخ والطاقة النظيفة والنفايات والنظم البيئية والحلول العملية للاستدامة. تحدث مع DIVE بالصوت أو الكتابة.",
        attachmentLabel: "اختيار صورة أو مستند", chatPlaceholder: "اسأل DIVE عن أي شيء...",
        sendLabel: "إرسال الرسالة", backendUnavailable: "لم يتم ربط Gemini بعد. لن يتم إرسال طلبك إلى خدمة ذكاء اصطناعي.",
        researchTitle: "ابحث في موضوع للاستدامة",
        researchSubtitle: "استكشف الأدلة البيئية والحلول مع DIVE.",
        researchPlaceholder: "ما الموضوع الذي تريد البحث عنه؟", searchButton: "بحث",
        researchResults: "نتائج البحث", returnVoice: "← العودة إلى المساعد الصوتي",
        footerTagline: "مدعوم بالذكاء. ومستوحى من الإمكانات.",
        micListening: "أستمع إليك...", micListeningHint: "تحدث بشكل طبيعي. DIVE يستمع.",
        youSaid: "قلت: {transcript}", micDenied: "تم رفض إذن الميكروفون.",
        noSpeech: "لم يتم اكتشاف كلام. اضغط للمحاولة مجددًا.",
        voiceUnsupported: "هذا المتصفح لا يدعم التعرّف على الكلام.",
        voiceError: "حدث خطأ في التعرّف على الكلام.",
        micWait: "يرجى الانتظار قبل المحاولة مجددًا.",
        micDisabled: "تم تعطيل الميكروفون في الملف الشخصي > الخصوصية والأذونات.",
        cameraDisabled: "إذن الكاميرا معطل. فعّله أولًا في الملف الشخصي > الخصوصية والأذونات.",
        cameraUnavailable: "الكاميرا غير متاحة. استخدم متصفحًا مدعومًا واتصالًا آمنًا.",
        cameraWaiting: "بانتظار إذن الكاميرا…",
        cameraPreviewOnly: "معاينة محلية فقط. لا يرسل DIVE صور الكاميرا ولا يحفظها.",
        cameraStopped: "تم إيقاف الكاميرا. لم يتم حفظ أي تسجيل أو إرساله.",
        cameraEnded: "انتهى الوصول إلى الكاميرا أو تم إلغاؤه.",
        cameraDisabledElsewhere: "تم تعطيل الوصول إلى الكاميرا في علامة تبويب أخرى.",
        cameraError: "تعذر الوصول إلى الكاميرا: {error}",
        researchDisabled: "تم تعطيل البحث عبر الإنترنت في الملف الشخصي > الخصوصية والأذونات.",
        voiceNotProcessed: "تم تسجيل الطلب الصوتي في هذه الصفحة فقط؛ Gemini غير متصل، لذلك لم تتم معالجته.",
        messageNotProcessed: "تم حفظ الطلب في هذه الصفحة فقط؛ Gemini غير متصل، لذلك لم تتم معالجته.",
        attachmentSelected: "الملف المحدد: {name}. لن يتم رفعه حتى يتم ربط الخادم.",
        filesDisabled: "تم تعطيل الوصول إلى الصور والملفات في الملف الشخصي > الخصوصية والأذونات.",
        researchUnavailable: "البحث غير متصل بعد",
        researchNotPerformed: "لم يتم إجراء بحث على الويب عن «{query}». اربط Gemini بخادم آمن وخدمة بحث لتفعيل المصادر.",
        activityHeading: "نشاط DIVE", activitySources: "المصادر",
        activityChart: "تصور البيانات", activityDocument: "النص المستخرج من المستند",
        activityExplanation: "شرح إضافي", activityContinue: "مواصلة الاستكشاف",
        activityThinking: "يفكر", activitySearching: "يبحث", activityAnalyzing: "يحلل النتائج",
        activityVision: "تحليل بصري", activityDocumentPhase: "تحليل المستند",
        activityChartPhase: "إعداد التصور", activitySpeaking: "يتحدث",
        activityListening: "يستمع", activityTranscribed: "تم تحويل الكلام إلى نص",
        activityListeningStopped: "توقف الاستماع", activityCompleted: "اكتمل",
        activityError: "تعذر الإكمال"
    },
    sw: {
        pageTitle: "DIVE AI | Msaidizi wa Uendelevu", statusOffline: "AI haijaunganishwa",
        languageLabel: "Chagua lugha", profileLink: "Wasifu", greetingPrefix: "Habari,",
        greetingFallback: "rafiki", assistantSubtitle: "Akili kwa Uendelevu",
        mission: "Akili bandia kwa Dunia endelevu zaidi.",
        micLabel: "Washa maikrofoni", voiceReady: "Gusa maikrofoni uzungumze na DIVE...",
        voiceHint: "Maikrofoni husikiliza tu unapoianzisha.",
        cameraActivate: "Washa kamera",
        cameraPrivacy: "Kamera hubaki imezimwa hadi uiwashe. Mwonekano ni wa ndani; picha hutumwa tu ukichagua Kuchanganua au Uoni wa Moja kwa Moja.",
        cameraActive: "Kamera imewashwa", cameraStop: "Simamisha kamera", cameraOff: "Kamera imezimwa.",
        liveVisionStart: "Anzisha Uoni wa Moja kwa Moja", liveVisionStop: "Simamisha Uoni wa Moja kwa Moja",
        liveVisionDisclosure: "Uoni wa Moja kwa Moja hutuma picha moja kila takriban sekunde 15 ukiwa umewashwa. Hautumi video endelevu.",
        liveVisionStarted: "Uoni wa Moja kwa Moja umewashwa. Picha hutumwa takriban kila sekunde 15.",
        liveVisionSampling: "Inachanganua picha moja. Picha tofauti hazithibitishi uangalizi endelevu.",
        liveVisionFailed: "Uoni wa Moja kwa Moja umesimamishwa kwa sababu picha hii haikuweza kuchanganuliwa.",
        chatTitle: "Zungumza na DIVE",
        chatSubtitle: "Zungumza au andika hapa; mazungumzo yako yatabaki pamoja.",
        researchButton: "Utafiti",
        chatWelcome: "Chunguza mabadiliko ya tabianchi, nishati safi, taka, mifumo ya ikolojia na suluhisho endelevu. Wasiliana na DIVE kwa sauti au maandishi.",
        attachmentLabel: "Chagua picha au hati", chatPlaceholder: "Uliza DIVE chochote...",
        sendLabel: "Tuma ujumbe", backendUnavailable: "Gemini bado haijaunganishwa. Ombi lako halitatumwa kwa huduma ya AI.",
        researchTitle: "Fanya utafiti kuhusu uendelevu",
        researchSubtitle: "Chunguza ushahidi na suluhisho za mazingira ukitumia DIVE.",
        researchPlaceholder: "Ungependa kutafiti nini?", searchButton: "Tafuta",
        researchResults: "Matokeo ya utafiti", returnVoice: "← Rudi kwa msaidizi wa sauti",
        footerTagline: "Inaendeshwa na Akili. Inahamasishwa na Uwezekano.",
        micListening: "Ninakusikiliza...", micListeningHint: "Ongea kwa kawaida. DIVE inakusikiliza.",
        youSaid: "Umesema: {transcript}", micDenied: "Ruhusa ya maikrofoni imekataliwa.",
        noSpeech: "Hakuna usemi uliogunduliwa. Gusa ujaribu tena.",
        voiceUnsupported: "Kivinjari hiki hakitumii utambuzi wa sauti.",
        voiceError: "Hitilafu imetokea katika utambuzi wa sauti.",
        micWait: "Tafadhali subiri kabla ya kujaribu tena.",
        micDisabled: "Matumizi ya maikrofoni yamezimwa kwenye Wasifu > Faragha na Ruhusa.",
        cameraDisabled: "Ruhusa ya kamera imezimwa. Iwashe kwanza kwenye Wasifu > Faragha na Ruhusa.",
        cameraUnavailable: "Kamera haipatikani. Tumia kivinjari kinachotumika kupitia muunganisho salama.",
        cameraWaiting: "Inasubiri ruhusa ya kamera…",
        cameraPreviewOnly: "Mwonekano wa ndani tu. DIVE haitumi wala kuhifadhi picha za kamera.",
        cameraStopped: "Kamera imesimamishwa. Hakuna video iliyohifadhiwa au kutumwa.",
        cameraEnded: "Ufikiaji wa kamera umekoma au umeondolewa.",
        cameraDisabledElsewhere: "Ufikiaji wa kamera umezimwa kwenye kichupo kingine.",
        cameraError: "Ufikiaji wa kamera umeshindikana: {error}",
        researchDisabled: "Utafiti wa mtandaoni umezimwa kwenye Wasifu > Faragha na Ruhusa.",
        voiceNotProcessed: "Ombi la sauti limenaswa kwenye ukurasa huu tu; Gemini haijaunganishwa, hivyo halijachakatwa.",
        messageNotProcessed: "Ombi limehifadhiwa kwenye ukurasa huu tu; Gemini haijaunganishwa, hivyo halijachakatwa.",
        attachmentSelected: "Faili lililochaguliwa: {name}. Halitapakiwa hadi seva iunganishwe.",
        filesDisabled: "Ufikiaji wa picha na faili umezimwa kwenye Wasifu > Faragha na Ruhusa.",
        researchUnavailable: "Utafiti bado haujaunganishwa",
        researchNotPerformed: "Hakuna utafutaji wa wavuti uliofanywa kuhusu “{query}”. Unganisha Gemini na huduma ya utafutaji kupitia seva salama ili kuwezesha vyanzo.",
        activityHeading: "Shughuli ya DIVE", activitySources: "Vyanzo",
        activityChart: "Taswira ya data", activityDocument: "Maandishi yaliyotolewa kwenye hati",
        activityExplanation: "Maelezo zaidi", activityContinue: "Endelea kuchunguza",
        activityThinking: "Inafikiri", activitySearching: "Inatafuta", activityAnalyzing: "Inachambua matokeo",
        activityVision: "Uchambuzi wa picha", activityDocumentPhase: "Uchambuzi wa hati",
        activityChartPhase: "Inaandaa taswira", activitySpeaking: "Inazungumza",
        activityListening: "Inasikiliza", activityTranscribed: "Sauti imegeuzwa kuwa maandishi",
        activityListeningStopped: "Usikilizaji umesimamishwa", activityCompleted: "Imekamilika",
        activityError: "Imeshindwa kukamilisha"
    },
    rw: {
        pageTitle: "DIVE AI | Umufasha w’Ubuziranenge bw’Ibidukikije", statusOffline: "AI ntiyahujwe",
        languageLabel: "Hitamo ururimi", profileLink: "Umwirondoro", greetingPrefix: "Muraho,",
        greetingFallback: "nshuti", assistantSubtitle: "Ubwenge mu kubungabunga ibidukikije",
        mission: "Ubwenge buhangano bugamije Isi irambye kurushaho.",
        micLabel: "Fungura mikoro", voiceReady: "Kanda kuri mikoro uvugane na DIVE...",
        voiceHint: "Mikoro yumva ari uko uyifunguye gusa.",
        cameraActivate: "Fungura kamera",
        cameraPrivacy: "Kamera iguma ifunze kugeza uyifunguye. Ishusho iba kuri iki gikoresho; ifoto yoherezwa ari uko uhisemo kuyisesengura cyangwa Urebe Imbonankubone.",
        cameraActive: "Kamera irafunguye", cameraStop: "Hagarika kamera", cameraOff: "Kamera irafunze.",
        liveVisionStart: "Tangira Kureba Imbonankubone", liveVisionStop: "Hagarika Kureba Imbonankubone",
        liveVisionDisclosure: "Kureba Imbonankubone byohereza ifoto imwe buri masegonda 15 hafi igihe bifunguye. Nta mashusho agenda ahoraho yoherezwa.",
        liveVisionStarted: "Kureba Imbonankubone birakora. Ifoto yoherezwa hafi buri masegonda 15.",
        liveVisionSampling: "Turasesengura ifoto imwe. Amafoto atandukanye ntiyemeza ko dukurikirana buri kanya.",
        liveVisionFailed: "Kureba Imbonankubone byahagaze kuko iyi foto itashoboye gusesengurwa.",
        chatTitle: "Ganira na DIVE",
        chatSubtitle: "Vuga cyangwa wandike hano; ibiganiro byawe biguma hamwe.",
        researchButton: "Ubushakashatsi",
        chatWelcome: "Sobanukirwa n’imihindagurikire y’ikirere, ingufu zisukuye, imyanda n’ibisubizo birambye. Vugana na DIVE ukoresheje ijwi cyangwa inyandiko.",
        attachmentLabel: "Hitamo ifoto cyangwa inyandiko", chatPlaceholder: "Baza DIVE icyo ushaka...",
        sendLabel: "Ohereza ubutumwa", backendUnavailable: "Gemini ntirahuzwa. Ubusabe bwawe ntibuzoherezwa kuri serivisi ya AI.",
        researchTitle: "Kora ubushakashatsi ku iterambere rirambye",
        researchSubtitle: "Shakisha ibimenyetso n’ibisubizo by’ibidukikije hamwe na DIVE.",
        researchPlaceholder: "Ni iki wifuza gukora ubushakashatsiho?", searchButton: "Shakisha",
        researchResults: "Ibisubizo by’ubushakashatsi", returnVoice: "← Subira ku mufasha uvuga",
        footerTagline: "Bikoresha Ubwenge. Bishingiye ku Icyizere.",
        micListening: "Ndakumva...", micListeningHint: "Vuga bisanzwe. DIVE irakumva.",
        youSaid: "Wavuze uti: {transcript}", micDenied: "Uruhushya rwa mikoro rwanze.",
        noSpeech: "Nta jambo ryumvikanye. Kanda wongere ugerageze.",
        voiceUnsupported: "Iyi mushakisha ntishyigikira kumenya amagambo avuzwe.",
        voiceError: "Habaye ikosa mu kumenya amagambo avuzwe.",
        micWait: "Tegereza gato wongere ugerageze.",
        micDisabled: "Gukoresha mikoro byahagaritswe muri Umwirondoro > Ibanga n’Uburenganzira.",
        cameraDisabled: "Uruhushya rwa kamera rwahagaritswe. Banza urufungure muri Umwirondoro > Ibanga n’Uburenganzira.",
        cameraUnavailable: "Kamera ntiboneka. Koresha mushakisha ibishyigikira n’umuyoboro utekanye.",
        cameraWaiting: "Hategerejwe uruhushya rwa kamera…",
        cameraPreviewOnly: "Ishusho igaragara kuri iki gikoresho gusa. DIVE ntibika cyangwa ngo yohereze amashusho.",
        cameraStopped: "Kamera yahagaritswe. Nta mashusho yabitswe cyangwa yoherejwe.",
        cameraEnded: "Uburenganzira bwo gukoresha kamera bwahagaritswe cyangwa bwakuweho.",
        cameraDisabledElsewhere: "Uburenganzira bwa kamera bwahagaritswe mu kindi gice cya mushakisha.",
        cameraError: "Kamera ntiyakoreshejwe: {error}",
        researchDisabled: "Ubushakashatsi kuri interineti bwahagaritswe muri Umwirondoro > Ibanga n’Uburenganzira.",
        voiceNotProcessed: "Ubusabe bw’amajwi bwafashwe kuri uru rupapuro gusa; Gemini ntihujwe, bityo ntibwakoreweho.",
        messageNotProcessed: "Ubusabe bwabitswe kuri uru rupapuro gusa; Gemini ntihujwe, bityo ntibwakoreweho.",
        attachmentSelected: "Dosiye yatoranyijwe: {name}. Ntizoherezwa kugeza seriveri ihujwe.",
        filesDisabled: "Gukoresha amafoto na dosiye byahagaritswe muri Umwirondoro > Ibanga n’Uburenganzira.",
        researchUnavailable: "Ubushakashatsi ntiburahuzwa",
        researchNotPerformed: "Nta gushakisha kuri interineti kwabaye kuri “{query}”. Huza Gemini na serivisi y’ubushakashatsi biciye kuri seriveri itekanye kugira ngo haboneke amasoko.",
        activityHeading: "Ibikorwa bya DIVE", activitySources: "Amasoko",
        activityChart: "Ishusho y’amakuru", activityDocument: "Inyandiko yakuwe muri dosiye",
        activityExplanation: "Ibindi bisobanuro", activityContinue: "Komeza gushakisha",
        activityThinking: "Itekereza", activitySearching: "Irashakisha", activityAnalyzing: "Irasuzuma ibyavuye mu bushakashatsi",
        activityVision: "Isesengura amashusho", activityDocumentPhase: "Isesengura inyandiko",
        activityChartPhase: "Itegura igishushanyo", activitySpeaking: "Iravuga",
        activityListening: "Iratega amatwi", activityTranscribed: "Ijwi ryahinduwe inyandiko",
        activityListeningStopped: "Guteza amatwi byahagaze", activityCompleted: "Byarangiye",
        activityError: "Ntibyashobotse kurangiza"
    },
    es: {
        pageTitle: "DIVE AI | Asistente de sostenibilidad", statusOffline: "IA no conectada",
        languageLabel: "Seleccionar idioma", profileLink: "Perfil", greetingPrefix: "Hola,",
        greetingFallback: "bienvenido/a", assistantSubtitle: "Inteligencia para la sostenibilidad",
        mission: "Inteligencia artificial para una Tierra más sostenible.",
        micLabel: "Activar micrófono", voiceReady: "Toca el micrófono y habla con DIVE...",
        voiceHint: "El micrófono solo escucha cuando lo activas.",
        cameraActivate: "Activar cámara",
        cameraPrivacy: "La cámara permanece apagada hasta que la actives. La vista previa es local; solo se envía una imagen si eliges analizarla o iniciar la visión en directo.",
        cameraActive: "Cámara activa", cameraStop: "Detener cámara", cameraOff: "La cámara está apagada.",
        liveVisionStart: "Iniciar visión en directo", liveVisionStop: "Detener visión en directo",
        liveVisionDisclosure: "La visión en directo envía una imagen fija aproximadamente cada 15 segundos mientras está activa. No envía vídeo continuo.",
        liveVisionStarted: "La visión en directo está activa. Se envía una imagen fija aproximadamente cada 15 segundos.",
        liveVisionSampling: "Analizando una imagen fija. Las instantáneas separadas no demuestran una observación continua.",
        liveVisionFailed: "La visión en directo se detuvo porque no se pudo analizar esta imagen.",
        chatTitle: "Chatea con DIVE",
        chatSubtitle: "Habla o escribe aquí; tu conversación permanece unida.",
        researchButton: "Investigar",
        chatWelcome: "Explora el cambio climático, las energías limpias, los residuos y soluciones sostenibles. Habla con DIVE por voz o por texto.",
        attachmentLabel: "Elegir una imagen o documento", chatPlaceholder: "Pregúntale lo que quieras a DIVE...",
        sendLabel: "Enviar mensaje", backendUnavailable: "Gemini aún no está conectado. Tu solicitud no se enviará a un servicio de IA.",
        researchTitle: "Investiga un tema de sostenibilidad",
        researchSubtitle: "Explora evidencia ambiental y soluciones con DIVE.",
        researchPlaceholder: "¿Qué te gustaría investigar?", searchButton: "Buscar",
        researchResults: "Resultados de investigación", returnVoice: "← Volver al asistente de voz",
        footerTagline: "Impulsado por la inteligencia. Inspirado en las posibilidades.",
        micListening: "Te estoy escuchando...", micListeningHint: "Habla con naturalidad. DIVE te escucha.",
        youSaid: "Dijiste: {transcript}", micDenied: "Se denegó el permiso del micrófono.",
        noSpeech: "No se detectó voz. Toca para intentarlo de nuevo.",
        voiceUnsupported: "Este navegador no admite el reconocimiento de voz.",
        voiceError: "Se produjo un error en el reconocimiento de voz.",
        micWait: "Espera un momento antes de volver a intentarlo.",
        micDisabled: "El micrófono está desactivado en Perfil > Privacidad y permisos.",
        cameraDisabled: "El permiso de cámara está desactivado. Actívalo en Perfil > Privacidad y permisos.",
        cameraUnavailable: "La cámara no está disponible. Usa un navegador compatible con una conexión segura.",
        cameraWaiting: "Esperando el permiso de la cámara…",
        cameraPreviewOnly: "Vista previa local. DIVE no envía ni guarda imágenes de la cámara.",
        cameraStopped: "Cámara detenida. No se guardó ni envió ningún vídeo.",
        cameraEnded: "El acceso a la cámara terminó o fue revocado.",
        cameraDisabledElsewhere: "El acceso a la cámara se desactivó en otra pestaña.",
        cameraError: "No se pudo acceder a la cámara: {error}",
        researchDisabled: "La investigación por Internet está desactivada en Perfil > Privacidad y permisos.",
        voiceNotProcessed: "La solicitud de voz solo se capturó en esta página; Gemini no está conectado y no se procesó.",
        messageNotProcessed: "La solicitud solo se guardó en esta página; Gemini no está conectado y no se procesó.",
        attachmentSelected: "Archivo seleccionado: {name}. No se cargará hasta conectar el backend.",
        filesDisabled: "El acceso a fotos y archivos está desactivado en Perfil > Privacidad y permisos.",
        researchUnavailable: "La investigación aún no está conectada",
        researchNotPerformed: "No se realizó una búsqueda web sobre “{query}”. Conecta Gemini mediante un backend seguro y un servicio de búsqueda para habilitar fuentes.",
        activityHeading: "Actividad de DIVE", activitySources: "Fuentes",
        activityChart: "Visualización de datos", activityDocument: "Texto extraído del documento",
        activityExplanation: "Más explicación", activityContinue: "Seguir explorando",
        activityThinking: "Pensando", activitySearching: "Buscando", activityAnalyzing: "Analizando resultados",
        activityVision: "Análisis visual", activityDocumentPhase: "Análisis de documento",
        activityChartPhase: "Preparando visualización", activitySpeaking: "Hablando",
        activityListening: "Escuchando", activityTranscribed: "Voz transcrita",
        activityListeningStopped: "Escucha detenida", activityCompleted: "Completado",
        activityError: "No se pudo completar"
    },
    pt: {
        pageTitle: "DIVE AI | Assistente de sustentabilidade", statusOffline: "IA não conectada",
        languageLabel: "Selecionar idioma", profileLink: "Perfil", greetingPrefix: "Olá,",
        greetingFallback: "bem-vindo/a", assistantSubtitle: "Inteligência para a sustentabilidade",
        mission: "Inteligência artificial para uma Terra mais sustentável.",
        micLabel: "Ativar microfone", voiceReady: "Toque no microfone e fale com DIVE...",
        voiceHint: "O microfone só escuta quando você o ativa.",
        cameraActivate: "Ativar câmera",
        cameraPrivacy: "A câmera permanece desligada até você ativá-la. A prévia é local; uma imagem só é enviada se você escolher analisar ou iniciar a Visão ao Vivo.",
        cameraActive: "Câmera ativa", cameraStop: "Parar câmera", cameraOff: "A câmera está desligada.",
        liveVisionStart: "Iniciar Visão ao Vivo", liveVisionStop: "Parar Visão ao Vivo",
        liveVisionDisclosure: "A Visão ao Vivo envia uma imagem estática aproximadamente a cada 15 segundos enquanto está ativa. Nenhum vídeo contínuo é enviado.",
        liveVisionStarted: "A Visão ao Vivo está ativa. Uma imagem estática é enviada aproximadamente a cada 15 segundos.",
        liveVisionSampling: "Analisando uma imagem estática. Capturas separadas não comprovam observação contínua.",
        liveVisionFailed: "A Visão ao Vivo foi interrompida porque esta imagem não pôde ser analisada.",
        chatTitle: "Converse com DIVE",
        chatSubtitle: "Fale ou digite aqui; sua conversa fica reunida.",
        researchButton: "Pesquisar",
        chatWelcome: "Explore mudanças climáticas, energia limpa, resíduos, ecossistemas e soluções sustentáveis. Converse com DIVE por voz ou texto.",
        attachmentLabel: "Escolher uma imagem ou documento", chatPlaceholder: "Pergunte qualquer coisa ao DIVE...",
        sendLabel: "Enviar mensagem", backendUnavailable: "O Gemini ainda não está conectado. Sua solicitação não será enviada a um serviço de IA.",
        researchTitle: "Pesquise um tema de sustentabilidade",
        researchSubtitle: "Explore evidências ambientais e soluções com DIVE.",
        researchPlaceholder: "O que você gostaria de pesquisar?", searchButton: "Buscar",
        researchResults: "Resultados da pesquisa", returnVoice: "← Voltar ao assistente de voz",
        footerTagline: "Movido pela inteligência. Inspirado pelas possibilidades.",
        micListening: "Estou ouvindo você...", micListeningHint: "Fale naturalmente. DIVE está ouvindo.",
        youSaid: "Você disse: {transcript}", micDenied: "A permissão do microfone foi negada.",
        noSpeech: "Nenhuma fala detectada. Toque para tentar novamente.",
        voiceUnsupported: "Este navegador não oferece suporte ao reconhecimento de fala.",
        voiceError: "Ocorreu um erro no reconhecimento de fala.",
        micWait: "Aguarde antes de tentar novamente.",
        micDisabled: "O uso do microfone está desativado em Perfil > Privacidade e permissões.",
        cameraDisabled: "A permissão da câmera está desativada. Ative-a em Perfil > Privacidade e permissões.",
        cameraUnavailable: "A câmera não está disponível. Use um navegador compatível em uma conexão segura.",
        cameraWaiting: "Aguardando permissão da câmera…",
        cameraPreviewOnly: "Prévia local apenas. DIVE não envia nem salva imagens da câmera.",
        cameraStopped: "Câmera parada. Nenhum vídeo foi salvo ou enviado.",
        cameraEnded: "O acesso à câmera terminou ou foi revogado.",
        cameraDisabledElsewhere: "O acesso à câmera foi desativado em outra aba.",
        cameraError: "Falha ao acessar a câmera: {error}",
        researchDisabled: "A pesquisa na Internet está desativada em Perfil > Privacidade e permissões.",
        voiceNotProcessed: "A solicitação de voz foi capturada somente nesta página; o Gemini não está conectado e não foi processada.",
        messageNotProcessed: "A solicitação foi salva somente nesta página; o Gemini não está conectado e não foi processada.",
        attachmentSelected: "Arquivo selecionado: {name}. Ele não será enviado até o backend ser conectado.",
        filesDisabled: "O acesso a fotos e arquivos está desativado em Perfil > Privacidade e permissões.",
        researchUnavailable: "A pesquisa ainda não está conectada",
        researchNotPerformed: "Nenhuma pesquisa na web foi feita para “{query}”. Conecte o Gemini a um backend seguro e a um serviço de busca para habilitar fontes.",
        activityHeading: "Atividade do DIVE", activitySources: "Fontes",
        activityChart: "Visualização de dados", activityDocument: "Texto extraído do documento",
        activityExplanation: "Mais explicações", activityContinue: "Continue explorando",
        activityThinking: "Pensando", activitySearching: "Pesquisando", activityAnalyzing: "Analisando resultados",
        activityVision: "Análise visual", activityDocumentPhase: "Análise de documento",
        activityChartPhase: "Preparando visualização", activitySpeaking: "Falando",
        activityListening: "Ouvindo", activityTranscribed: "Fala transcrita",
        activityListeningStopped: "Escuta interrompida", activityCompleted: "Concluído",
        activityError: "Não foi possível concluir"
    },
    ha: {
        pageTitle: "DIVE AI | Mataimakin Dorewa", statusOffline: "AI bai haɗu ba",
        languageLabel: "Zaɓi harshe", profileLink: "Bayani", greetingPrefix: "Sannu,",
        greetingFallback: "aboki", assistantSubtitle: "Basira don dorewa",
        mission: "Hankali na wucin gadi don Duniya mai dorewa.",
        micLabel: "Kunna makirufo", voiceReady: "Taɓa makirufo ka yi magana da DIVE...",
        voiceHint: "Makirufo yana sauraro ne kawai idan ka kunna shi.",
        cameraActivate: "Kunna kyamara",
        cameraPrivacy: "Kyamara tana kashe har sai ka kunna ta. Kallo yana kan na’urar; ana aika hoto ne kawai idan ka zaɓi bincike ko Duba Kai Tsaye.",
        cameraActive: "Kyamara tana kunne", cameraStop: "Dakatar da kyamara", cameraOff: "Kyamara a kashe take.",
        liveVisionStart: "Fara Duba Kai Tsaye", liveVisionStop: "Dakatar da Duba Kai Tsaye",
        liveVisionDisclosure: "Duba Kai Tsaye yana aika hoto guda kusan kowane daƙiƙa 15 yayin da yake aiki. Ba ya aika bidiyo kullum.",
        liveVisionStarted: "Duba Kai Tsaye yana aiki. Ana aika hoto guda kusan kowane daƙiƙa 15.",
        liveVisionSampling: "Ana nazarin hoto guda. Hotuna daban-daban ba sa tabbatar da sa ido na ci gaba.",
        liveVisionFailed: "An dakatar da Duba Kai Tsaye saboda ba a iya nazarin wannan hoton ba.",
        chatTitle: "Yi hira da DIVE",
        chatSubtitle: "Yi magana ko rubutu a nan; hirarka za ta kasance tare.",
        researchButton: "Bincike",
        chatWelcome: "Bincika sauyin yanayi, makamashi mai tsafta, shara da hanyoyin dorewa. Yi magana da DIVE ta murya ko rubutu.",
        attachmentLabel: "Zaɓi hoto ko takarda", chatPlaceholder: "Tambayi DIVE komai...",
        sendLabel: "Aika saƙo", backendUnavailable: "Ba a haɗa Gemini ba tukuna. Ba za a aika buƙatarka ga sabis ɗin AI ba.",
        researchTitle: "Binciki batun dorewa",
        researchSubtitle: "Binciki hujjojin muhalli da mafita tare da DIVE.",
        researchPlaceholder: "Me kake son bincika?", searchButton: "Nema",
        researchResults: "Sakamakon bincike", returnVoice: "← Komawa ga mataimakin murya",
        footerTagline: "Basira ce ke tafiyar da shi. Yiwuwar ce ke ƙarfafa shi.",
        micListening: "Ina sauraronka...", micListeningHint: "Yi magana a sauƙaƙe. DIVE yana sauraro.",
        youSaid: "Ka ce: {transcript}", micDenied: "An hana izinin makirufo.",
        noSpeech: "Ba a ji magana ba. Taɓa don sake gwadawa.",
        voiceUnsupported: "Wannan burauzar ba ta goyon bayan gane magana.",
        voiceError: "An samu matsala wajen gane magana.",
        micWait: "Jira kafin ka sake gwadawa.",
        micDisabled: "An kashe makirufo a Bayani > Sirri da Izini.",
        cameraDisabled: "An kashe izinin kyamara. Kunna shi a Bayani > Sirri da Izini.",
        cameraUnavailable: "Ba a samu kyamara ba. Yi amfani da burauzar da ta dace da haɗin tsaro.",
        cameraWaiting: "Ana jiran izinin kyamara…",
        cameraPreviewOnly: "Kallo na cikin na’ura kawai. DIVE ba ya aika ko adana hotunan kyamara.",
        cameraStopped: "An dakatar da kyamara. Ba a adana ko aika bidiyo ba.",
        cameraEnded: "An ƙare ko soke damar amfani da kyamara.",
        cameraDisabledElsewhere: "An kashe damar kyamara a wani shafi.",
        cameraError: "An kasa samun damar kyamara: {error}",
        researchDisabled: "An kashe binciken intanet a Bayani > Sirri da Izini.",
        voiceNotProcessed: "An ɗauki buƙatar murya a wannan shafi kawai; ba a haɗa Gemini ba, don haka ba a sarrafa ta ba.",
        messageNotProcessed: "An adana buƙatar a wannan shafi kawai; ba a haɗa Gemini ba, don haka ba a sarrafa ta ba.",
        attachmentSelected: "An zaɓi fayil: {name}. Ba za a loda shi ba sai an haɗa sabar.",
        filesDisabled: "An kashe damar hotuna da fayiloli a Bayani > Sirri da Izini.",
        researchUnavailable: "Ba a haɗa bincike ba tukuna",
        researchNotPerformed: "Ba a bincika yanar gizo game da “{query}” ba. Haɗa Gemini da sabis ɗin nema ta sabar mai tsaro don kunna tushe.",
        activityHeading: "Aikin DIVE", activitySources: "Tushe",
        activityChart: "Hoton bayanai", activityDocument: "Rubutun da aka cire daga takarda",
        activityExplanation: "Ƙarin bayani", activityContinue: "Ci gaba da bincike",
        activityThinking: "Yana tunani", activitySearching: "Yana nema", activityAnalyzing: "Yana nazarin sakamako",
        activityVision: "Nazarin hoto", activityDocumentPhase: "Nazarin takarda",
        activityChartPhase: "Ana shirya hoton bayanai", activitySpeaking: "Yana magana",
        activityListening: "Yana sauraro", activityTranscribed: "An mayar da magana zuwa rubutu",
        activityListeningStopped: "An dakatar da sauraro", activityCompleted: "An kammala",
        activityError: "An kasa kammalawa"
    },
    zh: {
        pageTitle: "DIVE AI | 可持续发展助手", statusOffline: "AI 尚未连接",
        languageLabel: "选择语言", profileLink: "个人资料", greetingPrefix: "你好，",
        greetingFallback: "朋友", assistantSubtitle: "可持续发展智能助手",
        mission: "以人工智能推动地球可持续发展。",
        micLabel: "启用麦克风", voiceReady: "点击麦克风，与 DIVE 交谈……",
        voiceHint: "只有在你启用麦克风后，它才会监听。",
        cameraActivate: "启用摄像头",
        cameraPrivacy: "摄像头默认关闭，只有你主动启用后才会开启。预览仅在本地显示；只有选择分析或实时视觉时才会发送画面。",
        cameraActive: "摄像头已开启", cameraStop: "停止摄像头", cameraOff: "摄像头已关闭。",
        liveVisionStart: "开始实时视觉", liveVisionStop: "停止实时视觉",
        liveVisionDisclosure: "实时视觉启用期间约每 15 秒发送一张静态图像，不会发送连续视频。",
        liveVisionStarted: "实时视觉已启用，约每 15 秒发送一张静态图像。",
        liveVisionSampling: "正在分析静态图像。独立快照不能证明持续观察。",
        liveVisionFailed: "无法分析此图像，实时视觉已停止。",
        chatTitle: "与 DIVE 聊天",
        chatSubtitle: "在这里语音或输入，所有对话都会保留在一起。",
        researchButton: "研究",
        chatWelcome: "探索气候变化、清洁能源、废弃物、生态系统和可行的可持续解决方案。可通过语音或文字与 DIVE 对话。",
        attachmentLabel: "选择图片或文档", chatPlaceholder: "向 DIVE 提出任何问题……",
        sendLabel: "发送消息", backendUnavailable: "Gemini 尚未连接。你的请求不会发送到 AI 服务。",
        researchTitle: "研究可持续发展主题",
        researchSubtitle: "与 DIVE 一起探索环境证据和解决方案。",
        researchPlaceholder: "你想研究什么？", searchButton: "搜索",
        researchResults: "研究结果", returnVoice: "← 返回语音助手",
        footerTagline: "以智能驱动，以无限可能为灵感。",
        micListening: "正在聆听……", micListeningHint: "请自然地说话。DIVE 正在聆听。",
        youSaid: "你说：{transcript}", micDenied: "麦克风权限被拒绝。",
        noSpeech: "未检测到语音。点击重试。",
        voiceUnsupported: "此浏览器不支持语音识别。",
        voiceError: "语音识别发生错误。",
        micWait: "请稍等后重试。",
        micDisabled: "麦克风权限已在“个人资料 > 隐私与权限”中关闭。",
        cameraDisabled: "摄像头权限已关闭。请先在“个人资料 > 隐私与权限”中启用。",
        cameraUnavailable: "摄像头不可用。请使用支持的浏览器并通过安全连接访问。",
        cameraWaiting: "正在等待摄像头权限……",
        cameraPreviewOnly: "仅本地预览。DIVE 不会发送或保存摄像头图像。",
        cameraStopped: "摄像头已停止。视频未保存或发送。",
        cameraEnded: "摄像头访问已结束或被撤销。",
        cameraDisabledElsewhere: "摄像头权限已在其他标签页中关闭。",
        cameraError: "摄像头访问失败：{error}",
        researchDisabled: "互联网研究权限已在“个人资料 > 隐私与权限”中关闭。",
        voiceNotProcessed: "语音请求仅在此页面捕获；Gemini 未连接，因此尚未处理。",
        messageNotProcessed: "请求仅保存在此页面；Gemini 未连接，因此尚未处理。",
        attachmentSelected: "已选择文件：{name}。连接后端前不会上传。",
        filesDisabled: "图片和文件访问权限已在“个人资料 > 隐私与权限”中关闭。",
        researchUnavailable: "研究服务尚未连接",
        researchNotPerformed: "未对“{query}”进行网络搜索。连接安全后端中的 Gemini 和搜索服务后才能提供来源。",
        activityHeading: "DIVE 活动", activitySources: "来源",
        activityChart: "数据可视化", activityDocument: "提取的文档文本",
        activityExplanation: "更多说明", activityContinue: "继续探索",
        activityThinking: "思考中", activitySearching: "搜索中", activityAnalyzing: "分析结果",
        activityVision: "视觉分析", activityDocumentPhase: "文档分析",
        activityChartPhase: "准备可视化", activitySpeaking: "正在语音输出",
        activityListening: "正在聆听", activityTranscribed: "语音已转写",
        activityListeningStopped: "已停止聆听", activityCompleted: "已完成",
        activityError: "无法完成"
    },
    hi: {
        pageTitle: "DIVE AI | सतत विकास सहायक", statusOffline: "AI कनेक्ट नहीं है",
        languageLabel: "भाषा चुनें", profileLink: "प्रोफ़ाइल", greetingPrefix: "नमस्ते,",
        greetingFallback: "दोस्त", assistantSubtitle: "सतत विकास के लिए बुद्धिमत्ता",
        mission: "एक अधिक टिकाऊ पृथ्वी के लिए कृत्रिम बुद्धिमत्ता।",
        micLabel: "माइक्रोफ़ोन चालू करें", voiceReady: "माइक्रोफ़ोन दबाकर DIVE से बात करें...",
        voiceHint: "माइक्रोफ़ोन केवल आपके चालू करने पर सुनता है।",
        cameraActivate: "कैमरा चालू करें",
        cameraPrivacy: "कैमरा चालू करने तक बंद रहेगा। पूर्वावलोकन इसी डिवाइस पर है; विश्लेषण या लाइव विज़न चुनने पर ही फ़्रेम भेजा जाएगा।",
        cameraActive: "कैमरा चालू है", cameraStop: "कैमरा बंद करें", cameraOff: "कैमरा बंद है।",
        liveVisionStart: "लाइव विज़न शुरू करें", liveVisionStop: "लाइव विज़न रोकें",
        liveVisionDisclosure: "लाइव विज़न सक्रिय रहने पर लगभग हर 15 सेकंड में एक स्थिर छवि भेजता है। लगातार वीडियो नहीं भेजा जाता।",
        liveVisionStarted: "लाइव विज़न सक्रिय है। लगभग हर 15 सेकंड में एक स्थिर छवि भेजी जाती है।",
        liveVisionSampling: "स्थिर छवि का विश्लेषण हो रहा है। अलग-अलग स्नैपशॉट लगातार निगरानी साबित नहीं करते।",
        liveVisionFailed: "इस छवि का विश्लेषण नहीं हो सका, इसलिए लाइव विज़न रोक दिया गया।",
        chatTitle: "DIVE से चैट करें",
        chatSubtitle: "यहाँ बोलें या लिखें; आपकी बातचीत एक ही जगह रहेगी।",
        researchButton: "अनुसंधान",
        chatWelcome: "जलवायु परिवर्तन, स्वच्छ ऊर्जा, कचरा और टिकाऊ समाधानों को समझें। DIVE से आवाज़ या टेक्स्ट द्वारा बात करें।",
        attachmentLabel: "छवि या दस्तावेज़ चुनें", chatPlaceholder: "DIVE से कुछ भी पूछें...",
        sendLabel: "संदेश भेजें", backendUnavailable: "Gemini अभी कनेक्ट नहीं है। आपका अनुरोध किसी AI सेवा को नहीं भेजा जाएगा।",
        researchTitle: "सतत विकास विषय पर शोध करें",
        researchSubtitle: "DIVE के साथ पर्यावरणीय साक्ष्य और समाधान खोजें।",
        researchPlaceholder: "आप किस विषय पर शोध करना चाहेंगे?", searchButton: "खोजें",
        researchResults: "शोध के परिणाम", returnVoice: "← वॉइस सहायक पर लौटें",
        footerTagline: "बुद्धिमत्ता से संचालित। संभावनाओं से प्रेरित।",
        micListening: "आपकी बात सुन रहा हूँ...", micListeningHint: "स्वाभाविक रूप से बोलें। DIVE सुन रहा है।",
        youSaid: "आपने कहा: {transcript}", micDenied: "माइक्रोफ़ोन की अनुमति अस्वीकार की गई।",
        noSpeech: "कोई आवाज़ नहीं मिली। फिर से प्रयास करने के लिए टैप करें।",
        voiceUnsupported: "यह ब्राउज़र वॉइस पहचान का समर्थन नहीं करता।",
        voiceError: "वॉइस पहचान में त्रुटि हुई।",
        micWait: "फिर से प्रयास करने से पहले प्रतीक्षा करें।",
        micDisabled: "प्रोफ़ाइल > गोपनीयता और अनुमतियों में माइक्रोफ़ोन बंद है।",
        cameraDisabled: "कैमरा अनुमति बंद है। पहले प्रोफ़ाइल > गोपनीयता और अनुमतियों में इसे चालू करें।",
        cameraUnavailable: "कैमरा उपलब्ध नहीं है। सुरक्षित कनेक्शन पर समर्थित ब्राउज़र का उपयोग करें।",
        cameraWaiting: "कैमरा अनुमति की प्रतीक्षा है…",
        cameraPreviewOnly: "केवल स्थानीय पूर्वावलोकन। DIVE कैमरा छवियाँ नहीं भेजता या सहेजता।",
        cameraStopped: "कैमरा बंद किया गया। कोई वीडियो सहेजा या भेजा नहीं गया।",
        cameraEnded: "कैमरा पहुँच समाप्त या रद्द कर दी गई।",
        cameraDisabledElsewhere: "दूसरे टैब में कैमरा पहुँच बंद कर दी गई।",
        cameraError: "कैमरा पहुँच विफल: {error}",
        researchDisabled: "प्रोफ़ाइल > गोपनीयता और अनुमतियों में इंटरनेट शोध बंद है।",
        voiceNotProcessed: "वॉइस अनुरोध केवल इस पृष्ठ पर दर्ज हुआ; Gemini कनेक्ट नहीं है, इसलिए इसे संसाधित नहीं किया गया।",
        messageNotProcessed: "अनुरोध केवल इस पृष्ठ पर सहेजा गया; Gemini कनेक्ट नहीं है, इसलिए इसे संसाधित नहीं किया गया।",
        attachmentSelected: "चुनी गई फ़ाइल: {name}। बैकएंड जुड़ने तक इसे अपलोड नहीं किया जाएगा।",
        filesDisabled: "प्रोफ़ाइल > गोपनीयता और अनुमतियों में फ़ोटो और फ़ाइल पहुँच बंद है।",
        researchUnavailable: "शोध अभी कनेक्ट नहीं है",
        researchNotPerformed: "“{query}” के लिए वेब खोज नहीं की गई। स्रोतों के लिए सुरक्षित बैकएंड में Gemini और खोज सेवा जोड़ें।",
        activityHeading: "DIVE गतिविधि", activitySources: "स्रोत",
        activityChart: "डेटा दृश्य", activityDocument: "दस्तावेज़ से निकाला गया पाठ",
        activityExplanation: "अधिक व्याख्या", activityContinue: "आगे खोजें",
        activityThinking: "सोच रहा है", activitySearching: "खोज रहा है", activityAnalyzing: "निष्कर्षों का विश्लेषण",
        activityVision: "दृश्य विश्लेषण", activityDocumentPhase: "दस्तावेज़ विश्लेषण",
        activityChartPhase: "दृश्य तैयार हो रहा है", activitySpeaking: "बोल रहा है",
        activityListening: "सुन रहा है", activityTranscribed: "वाणी का लिप्यंतरण हुआ",
        activityListeningStopped: "सुनना बंद हुआ", activityCompleted: "पूरा हुआ",
        activityError: "पूरा नहीं हो सका"
    }
};

const DIVE_UI_EXTRA_TRANSLATIONS = {
    en: {
        themeLabel: "Select theme", themeDark: "Dark", themeLight: "Light",
        statusConnecting: "Connecting", statusConnected: "Service online",
        statusUnavailable: "AI unavailable",
        themeMidnight: "Midnight", themeWarm: "Warm", themeSystem: "System",
        activityCloseWorkspace: "Close", interruptAction: "Stop current task",
        cameraAnalyze: "Analyze current frame", assistantUnavailable: "AI service is not configured. Nothing was sent.",
        assistantConnecting: "Sending request to the AI service…",
        switchToChat: "Switch to Chat",
        resultInWorkspace: "Results are available in the task workspace.",
        assistantError: "AI request failed: {error}", requestCancelled: "Request cancelled.",
        assistantAuthRequired: "Sign in to your DIVE account to use the online assistant. Guest mode remains available for local features.",
        firebaseAuthNotConfigured: "Firebase Authentication is not configured. Add the Firebase web app settings in script.js before using the online assistant.",
        firebaseAuthUnavailable: "Firebase Authentication could not load. Check the Firebase SDK scripts and your connection.",
        assistantSessionExpired: "Your sign-in session expired or could not be refreshed. Please sign in again.",
        assistantBusy: "A request is already in progress. Stop it before starting another.",
        analysisDisabled: "Data analysis is disabled in Profile > Privacy & Permissions.",
        speechPause: "Pause speech", speechResume: "Resume speech",
        speechReplay: "Replay response", speechMute: "Mute voice",
        speechUnmute: "Unmute voice", speechVoice: "Voice",
        speechSpeed: "Speech speed", speechUnavailable: "Spoken output is unavailable in this browser.",
        speechBlocked: "Browser audio is blocked. Tap Replay response to try again.",
        speechControls: "Spoken response controls",
        clearConversation: "Clear conversation",
        clearConversationConfirm: "Clear this conversation from this page?",
        cameraFrameUnavailable: "The camera has not produced a frame yet.",
        speechStopped: "Spoken output stopped; the text response remains available.",
        activitySpeechStopped: "Speech stopped", activityCancelled: "Request cancelled.",
        activityCoding: "Coding", activityAnswer: "Answer",
        activityAttachment: "Open attached document",
        activityLearning: "Learning workspace",
        activitySustainability: "Sustainability workspace",
        activityWorking: "Working",
        voiceSessionControls: "Microphone session controls",
        voiceMicMute: "Mute microphone",
        voiceMicUnmute: "Unmute microphone",
        voiceMicStop: "Stop voice session",
        voiceStateReady: "Ready",
        voiceStateListening: "Listening",
        voiceStateThinking: "Thinking",
        voiceStateSearching: "Searching",
        voiceStateWorking: "Working",
        voiceStateSpeaking: "Speaking",
        voiceStateCompleted: "Completed",
        voiceStateError: "Could not complete",
        voiceStateMuted: "Microphone muted",
        copyAction: "Copy", copySuccess: "Copied.", copyFailure: "Could not copy: {error}",
        chartSort: "Sort by value", chartRestore: "Original order"
    },
    fr: {
        themeLabel: "Choisir le thème", themeDark: "Sombre", themeLight: "Clair",
        statusConnecting: "Connexion…", statusConnected: "Service en ligne",
        statusUnavailable: "IA indisponible",
        themeMidnight: "Minuit", themeWarm: "Chaud", themeSystem: "Système",
        activityCloseWorkspace: "Fermer", interruptAction: "Arrêter la tâche",
        cameraAnalyze: "Analyser l’image actuelle", assistantUnavailable: "Service IA non configuré. Rien n’a été envoyé.",
        assistantError: "Échec de la demande IA : {error}", requestCancelled: "Demande annulée.",
        speechPause: "Mettre en pause", speechResume: "Reprendre la lecture",
        speechReplay: "Répéter la réponse", speechMute: "Couper la voix",
        speechUnmute: "Activer la voix", speechVoice: "Voix", speechSpeed: "Vitesse de lecture",
        speechUnavailable: "La synthèse vocale n’est pas disponible dans ce navigateur.",
        speechBlocked: "Le navigateur bloque l’audio. Appuyez sur Répéter la réponse pour réessayer.",
        speechControls: "Commandes de réponse vocale",
        clearConversation: "Effacer la conversation",
        clearConversationConfirm: "Effacer cette conversation de cette page ?",
        copyAction: "Copier"
    },
    ar: {
        themeLabel: "اختر السمة", themeDark: "داكن", themeLight: "فاتح",
        statusConnecting: "جارٍ الاتصال", statusConnected: "الخدمة متصلة",
        statusUnavailable: "الذكاء الاصطناعي غير متاح",
        themeMidnight: "منتصف الليل", themeWarm: "دافئ", themeSystem: "النظام",
        activityCloseWorkspace: "إغلاق", interruptAction: "إيقاف المهمة",
        cameraAnalyze: "تحليل الإطار الحالي", assistantUnavailable: "خدمة الذكاء الاصطناعي غير مهيأة. لم يتم إرسال أي شيء.",
        assistantError: "فشل طلب الذكاء الاصطناعي: {error}", requestCancelled: "تم إلغاء الطلب.",
        speechPause: "إيقاف مؤقت", speechResume: "استئناف الصوت",
        speechReplay: "إعادة الرد", speechMute: "كتم الصوت",
        speechUnmute: "تشغيل الصوت", speechVoice: "الصوت", speechSpeed: "سرعة الكلام",
        speechUnavailable: "النطق الصوتي غير متاح في هذا المتصفح.",
        speechBlocked: "المتصفح يمنع الصوت. اضغط على إعادة الرد للمحاولة مجددًا.",
        speechControls: "عناصر التحكم في الرد الصوتي",
        clearConversation: "مسح المحادثة",
        clearConversationConfirm: "هل تريد مسح هذه المحادثة من هذه الصفحة؟",
        copyAction: "نسخ"
    },
    sw: {
        themeLabel: "Chagua mandhari", themeDark: "Giza", themeLight: "Nuru",
        statusConnecting: "Inaunganisha", statusConnected: "Huduma iko mtandaoni",
        statusUnavailable: "AI haipatikani",
        themeMidnight: "Usiku wa manane", themeWarm: "Joto", themeSystem: "Mfumo",
        activityCloseWorkspace: "Funga", interruptAction: "Simamisha kazi",
        cameraAnalyze: "Changanua fremu ya sasa", assistantUnavailable: "Huduma ya AI haijasanidiwa. Hakuna kilichotumwa.",
        assistantError: "Ombi la AI limeshindikana: {error}", requestCancelled: "Ombi limeghairiwa.",
        speechPause: "Sitisha sauti", speechResume: "Endeleza sauti",
        speechReplay: "Rudia jibu", speechMute: "Nyamazisha sauti",
        speechUnmute: "Washa sauti", speechVoice: "Sauti", speechSpeed: "Kasi ya sauti",
        speechUnavailable: "Matamshi hayapatikani kwenye kivinjari hiki.",
        speechBlocked: "Kivinjari kimezuia sauti. Bonyeza Rudia jibu ujaribu tena.",
        speechControls: "Vidhibiti vya majibu ya sauti",
        clearConversation: "Futa mazungumzo",
        clearConversationConfirm: "Futa mazungumzo haya kwenye ukurasa huu?",
        copyAction: "Nakili"
    },
    rw: {
        themeLabel: "Hitamo insanganyamatsiko", themeDark: "Umwijima", themeLight: "Umucyo",
        statusConnecting: "Irimo guhuza", statusConnected: "Serivisi irakora",
        statusUnavailable: "AI ntiboneka",
        themeMidnight: "Ijoro ry'igicuku", themeWarm: "Ubushyuhe", themeSystem: "Sisitemu",
        activityCloseWorkspace: "Funga", interruptAction: "Hagarika igikorwa",
        cameraAnalyze: "Sesengura ifoto iriho", assistantUnavailable: "Serivisi ya AI ntiyashyizweho. Nta cyoherejwe.",
        assistantError: "Ubusabe bwa AI bwanze: {error}", requestCancelled: "Ubusabe bwahagaritswe.",
        speechPause: "Hagarika ijwi by’agateganyo", speechResume: "Komeza ijwi",
        speechReplay: "Subiramo igisubizo", speechMute: "Zimya ijwi",
        speechUnmute: "Fungura ijwi", speechVoice: "Ijwi", speechSpeed: "Umuvuduko w’ijwi",
        speechUnavailable: "Ijwi ntiriboneka muri iyi mushakisha.",
        speechBlocked: "Mushakisha yabujije ijwi. Kanda Subiramo igisubizo wongere ugerageze.",
        speechControls: "Igenzura ry’igisubizo cy’ijwi",
        clearConversation: "Siba ikiganiro",
        clearConversationConfirm: "Siba iki kiganiro kuri uru rupapuro?",
        copyAction: "Koporora"
    },
    es: {
        themeLabel: "Elegir tema", themeDark: "Oscuro", themeLight: "Claro",
        statusConnecting: "Conectando", statusConnected: "Servicio en línea",
        statusUnavailable: "IA no disponible",
        themeMidnight: "Medianoche", themeWarm: "Cálido", themeSystem: "Sistema",
        activityCloseWorkspace: "Cerrar", interruptAction: "Detener tarea",
        cameraAnalyze: "Analizar fotograma actual", assistantUnavailable: "El servicio de IA no está configurado. No se envió nada.",
        assistantError: "Error en la solicitud de IA: {error}", requestCancelled: "Solicitud cancelada.",
        speechPause: "Pausar voz", speechResume: "Reanudar voz",
        speechReplay: "Repetir respuesta", speechMute: "Silenciar voz",
        speechUnmute: "Activar voz", speechVoice: "Voz", speechSpeed: "Velocidad de voz",
        speechUnavailable: "La voz no está disponible en este navegador.",
        speechBlocked: "El navegador bloqueó el audio. Pulsa Repetir respuesta para intentarlo de nuevo.",
        speechControls: "Controles de respuesta hablada",
        clearConversation: "Borrar conversación",
        clearConversationConfirm: "¿Borrar esta conversación de esta página?",
        copyAction: "Copiar"
    },
    pt: {
        themeLabel: "Escolher tema", themeDark: "Escuro", themeLight: "Claro",
        statusConnecting: "Conectando", statusConnected: "Serviço online",
        statusUnavailable: "IA indisponível",
        themeMidnight: "Meia-noite", themeWarm: "Acolhedor", themeSystem: "Sistema",
        activityCloseWorkspace: "Fechar", interruptAction: "Parar tarefa",
        cameraAnalyze: "Analisar quadro atual", assistantUnavailable: "O serviço de IA não está configurado. Nada foi enviado.",
        assistantError: "Falha na solicitação de IA: {error}", requestCancelled: "Solicitação cancelada.",
        speechPause: "Pausar voz", speechResume: "Retomar voz",
        speechReplay: "Repetir resposta", speechMute: "Silenciar voz",
        speechUnmute: "Ativar voz", speechVoice: "Voz", speechSpeed: "Velocidade da fala",
        speechUnavailable: "A fala não está disponível neste navegador.",
        speechBlocked: "O navegador bloqueou o áudio. Toque em Repetir resposta para tentar novamente.",
        speechControls: "Controles de resposta falada",
        clearConversation: "Limpar conversa",
        clearConversationConfirm: "Limpar esta conversa desta página?",
        copyAction: "Copiar"
    },
    ha: {
        themeLabel: "Zaɓi jigo", themeDark: "Duhu", themeLight: "Haske",
        statusConnecting: "Ana haɗawa", statusConnected: "Sabis ɗin yana aiki",
        statusUnavailable: "Ba a samun AI",
        themeMidnight: "Tsakar dare", themeWarm: "Dumi", themeSystem: "Tsarin na'ura",
        activityCloseWorkspace: "Rufe", interruptAction: "Dakatar da aiki",
        cameraAnalyze: "Bincika hoton yanzu", assistantUnavailable: "Ba a saita sabis ɗin AI ba. Ba a aika komai ba.",
        assistantError: "Buƙatar AI ta gaza: {error}", requestCancelled: "An soke buƙatar.",
        speechPause: "Dakatar da magana", speechResume: "Ci gaba da magana",
        speechReplay: "Sake kunna amsa", speechMute: "Kashe murya",
        speechUnmute: "Kunna murya", speechVoice: "Murya", speechSpeed: "Saurin magana",
        speechUnavailable: "Ba a samun magana a wannan burauzar.",
        speechBlocked: "Burauzar ta toshe sauti. Taɓa Sake kunna amsa don sake gwadawa.",
        speechControls: "Ikon amsa ta murya",
        clearConversation: "Share tattaunawa",
        clearConversationConfirm: "A share wannan tattaunawa daga wannan shafi?",
        copyAction: "Kwafa"
    },
    zh: {
        themeLabel: "选择主题", themeDark: "深色", themeLight: "浅色",
        statusConnecting: "正在连接", statusConnected: "服务在线",
        statusUnavailable: "AI 不可用",
        themeMidnight: "午夜", themeWarm: "暖色", themeSystem: "跟随系统",
        activityCloseWorkspace: "关闭", interruptAction: "停止当前任务",
        cameraAnalyze: "分析当前画面", assistantUnavailable: "AI 服务尚未配置。未发送任何内容。",
        assistantError: "AI 请求失败：{error}", requestCancelled: "请求已取消。",
        speechPause: "暂停语音", speechResume: "继续语音",
        speechReplay: "重播回答", speechMute: "静音",
        speechUnmute: "开启语音", speechVoice: "语音", speechSpeed: "语速",
        speechUnavailable: "此浏览器不支持语音输出。",
        speechBlocked: "浏览器阻止了音频。点击“重播回答”重试。",
        speechControls: "语音回答控制",
        clearConversation: "清除对话",
        clearConversationConfirm: "从此页面清除此对话吗？",
        copyAction: "复制"
    },
    hi: {
        themeLabel: "थीम चुनें", themeDark: "गहरा", themeLight: "हल्का",
        statusConnecting: "कनेक्ट हो रहा है", statusConnected: "सेवा ऑनलाइन",
        statusUnavailable: "AI उपलब्ध नहीं है",
        themeMidnight: "मध्यरात्रि", themeWarm: "गर्म", themeSystem: "सिस्टम",
        activityCloseWorkspace: "बंद करें", interruptAction: "वर्तमान कार्य रोकें",
        cameraAnalyze: "वर्तमान फ़्रेम का विश्लेषण करें", assistantUnavailable: "AI सेवा कॉन्फ़िगर नहीं है। कुछ नहीं भेजा गया।",
        assistantError: "AI अनुरोध विफल: {error}", requestCancelled: "अनुरोध रद्द किया गया।",
        speechPause: "आवाज़ रोकें", speechResume: "आवाज़ फिर शुरू करें",
        speechReplay: "जवाब फिर सुनें", speechMute: "आवाज़ बंद करें",
        speechUnmute: "आवाज़ चालू करें", speechVoice: "आवाज़", speechSpeed: "बोलने की गति",
        speechUnavailable: "इस ब्राउज़र में बोली गई आवाज़ उपलब्ध नहीं है।",
        speechBlocked: "ब्राउज़र ने ऑडियो रोका है। फिर प्रयास करने के लिए जवाब फिर सुनें दबाएँ।",
        speechControls: "बोले गए जवाब के नियंत्रण",
        clearConversation: "बातचीत साफ़ करें",
        clearConversationConfirm: "क्या इस पेज से यह बातचीत साफ़ करें?",
        copyAction: "कॉपी करें"
    }
};

function applyDiveTheme(theme) {
    const selectedTheme = DIVE_THEMES.includes(theme) ? theme : "midnight";
    document.documentElement.dataset.theme = selectedTheme;
    return selectedTheme;
}

function diveText(key, replacements = {}) {
    const language = window.DIVE_LANGUAGE || "en";
    const template = DIVE_TRANSLATIONS[language]?.[key] ||
        DIVE_UI_EXTRA_TRANSLATIONS[language]?.[key] ||
        DIVE_UI_EXTRA_TRANSLATIONS.en[key] ||
        DIVE_TRANSLATIONS.en[key] ||
        key;
    return template.replace(/\{(\w+)\}/g, (match, name) =>
        Object.hasOwn(replacements, name) ? String(replacements[name]) : match
    );
}

function applyDiveTranslations(language) {
    const translations = DIVE_TRANSLATIONS[language] || DIVE_TRANSLATIONS.en;
    window.DIVE_LANGUAGE = DIVE_TRANSLATIONS[language] ? language : "en";
    document.documentElement.lang = window.DIVE_LANGUAGE;
    document.documentElement.dir = window.DIVE_LANGUAGE === "ar" ? "rtl" : "ltr";
    document.title = translations.pageTitle;

    document.querySelectorAll("[data-i18n]").forEach((element) => {
        const key = element.dataset.i18n;
        const text = translations[key] || DIVE_UI_EXTRA_TRANSLATIONS[language]?.[key];
        if (text) element.textContent = text;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
        const text = translations[element.dataset.i18nPlaceholder];
        if (text) element.placeholder = text;
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
        const key = element.dataset.i18nAriaLabel;
        const text = translations[key] || DIVE_UI_EXTRA_TRANSLATIONS[language]?.[key];
        if (text) element.setAttribute("aria-label", text);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((element) => {
        const key = element.dataset.i18nTitle;
        const text = translations[key] || DIVE_UI_EXTRA_TRANSLATIONS[language]?.[key];
        if (text) element.title = text;
    });
    window.dispatchEvent(new CustomEvent("dive:languagechange", {
        detail: { language: window.DIVE_LANGUAGE }
    }));
}

function getDivePermissionPreferences() {
    try {
        const saved = JSON.parse(
            window.localStorage.getItem(DIVE_PERMISSION_STORAGE_KEY) || "{}"
        );
        return Object.fromEntries(
            Object.entries(DIVE_PERMISSION_DEFAULTS).map(([key, defaultValue]) => [
                key,
                typeof saved[key] === "boolean" ? saved[key] : defaultValue
            ])
        );
    } catch (error) {
        console.error("Could not load permission preferences:", error);
        return { ...DIVE_PERMISSION_DEFAULTS };
    }
}

const firebaseConfig = {
    apiKey: "AIzaSyBZeHlyQZ_NsRk0GdO7AcwDEkRSMmoML6g",
    authDomain: "dive-ai-35d51.firebaseapp.com",
    projectId: "dive-ai-35d51",
    appId: "1:347533174710:web:8655476c202573232b0317"
};

let assistantAuthStateReady = null;

function resolveDiveBackendBase() {
    const configuredEndpoint = typeof window.DIVE_CONFIG?.assistantEndpoint === "string"
        ? window.DIVE_CONFIG.assistantEndpoint
        : document.querySelector('meta[name="dive-assistant-endpoint"]')?.content;
    const localHost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const endpointValue = configuredEndpoint?.trim() ||
        (localHost ? "http://localhost:8080/api/assistant" : "");
    if (!endpointValue) return null;

    const endpoint = new URL(endpointValue, window.location.href);
    const endpointLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
    if (endpoint.protocol !== "https:" &&
        !(endpoint.protocol === "http:" && endpointLocalHost)) {
        throw new Error("The DIVE backend endpoint must use HTTPS.");
    }

    let basePath = endpoint.pathname.replace(/\/+$/, "");
    if (basePath === "/api/assistant") {
        basePath = "";
    } else if (basePath.endsWith("/api/assistant")) {
        basePath = basePath.slice(0, -"/api/assistant".length);
    }
    const base = `${endpoint.protocol}//${endpoint.host}${basePath}`;
    return base.replace(/\/+$/, "");
}

window.DIVEBackend = Object.freeze({
    getBase: resolveDiveBackendBase,
    getAssistantUrl() {
        const base = resolveDiveBackendBase();
        return base ? `${base}/api/assistant` : null;
    }
});

function hasFirebaseConfig() {
    return Object.values(firebaseConfig).every(
        (value) => typeof value === "string" && value.trim().length > 0
    );
}

function getAssistantFirebaseAuth() {
    if (!hasFirebaseConfig()) {
        throw new Error(diveText("firebaseAuthNotConfigured"));
    }
    if (!window.firebase?.auth || !Array.isArray(window.firebase.apps)) {
        throw new Error(diveText("firebaseAuthUnavailable"));
    }

    try {
        if (!window.firebase.apps.length) {
            window.firebase.initializeApp(firebaseConfig);
        }
        return window.firebase.auth();
    } catch {
        throw new Error(diveText("firebaseAuthUnavailable"));
    }
}

async function waitForAssistantAuthState(auth) {
    if (typeof auth.authStateReady === "function") {
        await auth.authStateReady();
        return;
    }
    if (auth.currentUser) return;

    if (!assistantAuthStateReady) {
        assistantAuthStateReady = new Promise((resolve, reject) => {
            let unsubscribe = () => {};
            unsubscribe = auth.onAuthStateChanged(
                () => {
                    unsubscribe();
                    resolve();
                },
                (error) => {
                    unsubscribe();
                    reject(error);
                }
            );
        }).finally(() => {
            assistantAuthStateReady = null;
        });
    }
    await assistantAuthStateReady;
}

async function getAssistantIdToken() {
    const auth = getAssistantFirebaseAuth();
    try {
        await waitForAssistantAuthState(auth);
    } catch {
        throw new Error(diveText("firebaseAuthUnavailable"));
    }

    const user = auth.currentUser;
    if (!user) {
        throw new Error(diveText("assistantAuthRequired"));
    }

    try {
        const idToken = await user.getIdToken();
        if (typeof idToken !== "string" || !idToken) {
            throw new Error("Missing Firebase ID token.");
        }
        return idToken;
    } catch {
        throw new Error(diveText("assistantSessionExpired"));
    }
}

// Shared frontend bridge for the authenticated DIVE environmental API.
// The DIVE API key is never sent to the browser; SUS attaches it server-side.
window.DIVEBackend.requestDive = async function(path, { method = "GET", body, signal } = {}) {
    if (typeof path !== "string" || !path.startsWith("/")) {
        throw new Error("A DIVE API path is required.");
    }
    if (!["GET", "POST"].includes(method)) {
        throw new Error("Unsupported DIVE request method.");
    }
    const base = resolveDiveBackendBase();
    if (!base) throw new Error("The SUS backend endpoint is not configured.");
    const idToken = await getAssistantIdToken();
    const response = await fetch(`${base}/api/dive${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${idToken}`,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        ...(signal ? { signal } : {})
    });
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
        ? await response.json()
        : response;
    if (!response.ok) {
        throw new Error(payload?.error?.message || payload?.detail || `DIVE request failed (${response.status}).`);
    }
    return payload;
};

document.addEventListener("DOMContentLoaded", () => {

    // ELEMENTS

    const micButton = document.getElementById("micButton");
    if (!micButton) return;
    const cameraButton = document.getElementById("cameraButton");
    const cameraPreview = document.getElementById("cameraPreview");
    const cameraVideo = document.getElementById("cameraVideo");
    const cameraStatus = document.getElementById("cameraStatus");
    const cameraActiveIndicator = document.getElementById("cameraActiveIndicator");
    const stopCameraButton = document.getElementById("stopCameraButton");
    const cameraAnalyzeButton = document.getElementById("cameraAnalyzeButton");
    const liveVisionButton = document.getElementById("liveVisionButton");
    const liveVisionButtonLabel = document.getElementById("liveVisionButtonLabel");
    const liveVisionDisclosure = document.getElementById("liveVisionDisclosure");

    const voiceStatus = document.getElementById("voiceStatus");
    const voiceHint = document.getElementById("voiceHint");
    const voiceSessionState = document.getElementById("voiceSessionState");
    const voiceStateLabel = document.getElementById("voiceStateLabel");
    const voiceMuteButton = document.getElementById("voiceMuteButton");
    const voiceStopButton = document.getElementById("voiceStopButton");
    const soundWaves = document.querySelector(".sound-waves");
    const soundWaveBars = Array.from(document.querySelectorAll(".sound-waves span"));
    const interruptButton = document.getElementById("interruptButton");

    const voiceInterface = document.getElementById("voiceInterface");
    const chatInterface = document.getElementById("chatInterface");
    const researchInterface = document.getElementById("researchInterface");
    const assistantInterface = document.getElementById("assistantInterface");
    const actionWorkspace = document.getElementById("actionWorkspace");
    const actionViewLabel = document.getElementById("actionViewLabel");
    const actionViewIcon = document.getElementById("actionViewIcon");
    const actionTitle = document.getElementById("actionTitle");
    const actionContent = document.getElementById("actionContent");
    const closeActionWorkspace = document.getElementById("closeActionWorkspace");

    const researchSwitch = document.getElementById("researchSwitch");
    const switchToChat = document.getElementById("switchToChat");
    const backToVoice = document.getElementById("backToVoice");

    const chatForm = document.getElementById("chatForm");
    const chatInput = document.getElementById("chatInput");
    const chatMessages = document.getElementById("chatMessages");
    const clearConversationButton = document.getElementById("clearConversationButton");
    const chatAttachment = document.getElementById("chatAttachment");
    const attachmentName = document.getElementById("attachmentName");
    const backendNotice = document.getElementById("backendNotice");
    const assistantConnectionStatus = document.getElementById("assistantConnectionStatus");
    const assistantConnectionDot = document.querySelector(".online-status .status-dot");
    const speechPauseButton = document.getElementById("speechPauseButton");
    const speechReplayButton = document.getElementById("speechReplayButton");
    const speechMuteButton = document.getElementById("speechMuteButton");
    const speechVoiceSelect = document.getElementById("speechVoiceSelect");
    const speechRate = document.getElementById("speechRate");
    const speechRateValue = document.getElementById("speechRateValue");
    const speechNotice = document.getElementById("speechNotice");

    const researchForm = document.getElementById("researchForm");
    const researchInput = document.getElementById("researchInput");

    const researchResults = document.getElementById("researchResults");
    const researchContent = document.getElementById("researchContent");
    const signInReminder = document.getElementById("signInReminder");
    const dismissSignInReminder = document.getElementById("dismissSignInReminder");

    // APPLICATION STATE

    let isListening = false;
    let recognition = null;
    let cameraStream = null;
    let liveVisionActive = false;
    let liveVisionTimer = null;
    let liveVisionSampleNumber = 0;
    let activeVoiceRequestId = null;
    let voiceTranscriptReceived = false;
    let voiceRecognitionFailed = false;
    let currentMode = "voice";
    let microphoneStream = null;
    let microphoneAudioContext = null;
    let microphoneAnalyser = null;
    let waveformFrame = 0;
    let activeAssistantRequest = null;
    let activeSpeechRequestId = null;
    let lastSpokenText = "";
    let lastSpokenResult = null;
    let lastSpokenRequestId = null;
    let voiceMuted = false;
    let microphoneMuted = false;
    let preferredVoiceURI = "";
    let conversationId = window.crypto?.randomUUID?.() ||
        `conversation-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    if (signInReminder && dismissSignInReminder) {
        let dismissed = false;
        try {
            dismissed = window.localStorage.getItem("diveSignInReminderDismissed") === "true";
        } catch {
            dismissed = false;
        }
        dismissSignInReminder.addEventListener("click", () => {
            signInReminder.classList.add("hidden");
            try {
                window.localStorage.setItem("diveSignInReminderDismissed", "true");
            } catch {
                // The reminder can still be dismissed for the current page.
            }
        });
        try {
            if (hasFirebaseConfig()) {
                const auth = getAssistantFirebaseAuth();
                auth.onAuthStateChanged((user) => {
                    signInReminder.classList.toggle("hidden", Boolean(user) || dismissed);
                });
            }
        } catch {
            signInReminder.classList.add("hidden");
        }
    }
    let conversationHistory = [];
    const temporaryObjectUrls = new Set();
    const initialWelcomeMessage = chatMessages.firstElementChild;

    function setAssistantConnectionStatus(state) {
        const statusKeys = {
            connecting: "statusConnecting",
            connected: "statusConnected",
            unavailable: "statusUnavailable",
            offline: "statusOffline"
        };
        assistantConnectionStatus.dataset.state = state;
        assistantConnectionStatus.textContent = diveText(statusKeys[state] || "statusOffline");
        assistantConnectionDot.classList.remove("connecting", "connected", "unavailable", "offline");
        assistantConnectionDot.classList.add(state);
    }

    try {
        voiceMuted = window.localStorage.getItem("diveVoiceMuted") === "true";
        preferredVoiceURI = window.localStorage.getItem("diveSpeechVoice") || "";
        const savedRate = Number(window.localStorage.getItem("diveSpeechRate"));
        if (Number.isFinite(savedRate) && savedRate >= 0.75 && savedRate <= 1.5) {
            speechRate.value = String(savedRate);
        }
    } catch (error) {
        console.error("Could not load voice output preferences:", error);
    }

    function getSpeechLanguage() {
        const locales = {
            en: "en-US", fr: "fr-FR", ar: "ar-SA", sw: "sw-KE", rw: "rw-RW",
            es: "es-ES", pt: "pt-BR", ha: "ha-NG", zh: "zh-CN", hi: "hi-IN"
        };
        return locales[window.DIVE_LANGUAGE] || "en-US";
    }

    function populateSpeechVoices() {
        if (!window.speechSynthesis || !speechVoiceSelect) return;
        const voices = window.speechSynthesis.getVoices();
        speechVoiceSelect.replaceChildren();

        const systemOption = document.createElement("option");
        systemOption.value = "";
        systemOption.textContent = "System default";
        speechVoiceSelect.appendChild(systemOption);

        voices
            .slice()
            .sort((left, right) => left.name.localeCompare(right.name))
            .forEach((voice) => {
                const option = document.createElement("option");
                option.value = voice.voiceURI;
                option.textContent = `${voice.name} (${voice.lang})`;
                speechVoiceSelect.appendChild(option);
            });

        const languagePrefix = getSpeechLanguage().split("-")[0].toLowerCase();
        const preferredVoice = voices.find((voice) => voice.voiceURI === preferredVoiceURI);
        const matchingVoice = voices.find((voice) =>
            voice.lang.toLowerCase().startsWith(languagePrefix)
        );
        const selectedVoice = preferredVoice?.lang.toLowerCase().startsWith(languagePrefix)
            ? preferredVoice
            : matchingVoice || preferredVoice;
        speechVoiceSelect.value = selectedVoice?.voiceURI || "";
    }

    function updateSpeechControls() {
        const speechAvailable = Boolean(
            window.speechSynthesis && typeof SpeechSynthesisUtterance === "function"
        );
        const speaking = Boolean(activeSpeechRequestId);
        const paused = Boolean(speechAvailable && window.speechSynthesis.paused);

        speechPauseButton.disabled = !speechAvailable || !speaking;
        const pauseIcon = speechPauseButton.querySelector(".button-icon");
        if (pauseIcon) pauseIcon.dataset.lucide = paused ? "play" : "pause";
        const pauseLabel = diveText(paused ? "speechResume" : "speechPause");
        speechPauseButton.querySelector("span").textContent = pauseLabel;
        speechPauseButton.setAttribute("aria-label", pauseLabel);

        speechReplayButton.disabled = !speechAvailable || !lastSpokenText ||
            voiceMuted || !getDivePermissionPreferences().speaker;
        speechMuteButton.setAttribute("aria-pressed", String(voiceMuted));
        speechMuteButton.classList.toggle("active", voiceMuted);
        const muteIcon = speechMuteButton.querySelector(".button-icon");
        if (muteIcon) muteIcon.dataset.lucide = voiceMuted ? "volume-2" : "volume-x";
        const muteLabel = diveText(voiceMuted ? "speechUnmute" : "speechMute");
        speechMuteButton.querySelector("span").textContent = muteLabel;
        speechMuteButton.setAttribute("aria-label", muteLabel);
        if (!speechAvailable) {
            speechPauseButton.disabled = true;
            speechReplayButton.disabled = true;
        }
        renderLucideIcons();
        updateInterruptButton();
    }

    if (window.speechSynthesis?.addEventListener) {
        window.speechSynthesis.addEventListener("voiceschanged", populateSpeechVoices);
    } else if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = populateSpeechVoices;
    }
    populateSpeechVoices();
    speechRateValue.value = `${Number(speechRate.value).toFixed(2)}×`;
    speechMuteButton.setAttribute("aria-pressed", String(voiceMuted));
    if (voiceMuted) speechMuteButton.classList.add("active");
    updateSpeechControls();


    async function startMicrophoneMeter() {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!navigator.mediaDevices?.getUserMedia || !AudioContextConstructor) {
            throw new Error("Live microphone visualization is unavailable in this browser.");
        }

        microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        try {
            microphoneAudioContext = new AudioContextConstructor();
            microphoneAnalyser = microphoneAudioContext.createAnalyser();
            microphoneAnalyser.fftSize = 128;
            microphoneAudioContext.createMediaStreamSource(microphoneStream)
                .connect(microphoneAnalyser);
            await microphoneAudioContext.resume();

            const samples = new Uint8Array(microphoneAnalyser.fftSize);
            soundWaves?.classList.add("is-live");
            const drawWaveform = () => {
                if (!microphoneAnalyser) return;
                microphoneAnalyser.getByteTimeDomainData(samples);
                const bucketSize = Math.max(1, Math.floor(samples.length / soundWaveBars.length));
                let averageAmplitude = 0;

                soundWaveBars.forEach((bar, index) => {
                    let amplitude = 0;
                    const start = index * bucketSize;
                    const end = Math.min(samples.length, start + bucketSize);
                    for (let sampleIndex = start; sampleIndex < end; sampleIndex += 1) {
                        amplitude += Math.abs(samples[sampleIndex] - 128);
                    }
                    amplitude /= Math.max(1, end - start) * 128;
                    averageAmplitude += amplitude;
                    bar.style.height = `${Math.max(4, Math.round(4 + amplitude * 112))}px`;
                });
                soundWaves?.style.setProperty(
                    "--wave-level",
                    `${Math.min(75, 8 + averageAmplitude / soundWaveBars.length * 140)}%`
                );
                waveformFrame = window.requestAnimationFrame(drawWaveform);
            };
            drawWaveform();
        } catch (error) {
            stopMicrophoneMeter();
            throw error;
        }
    }

    function stopMicrophoneMeter() {
        if (waveformFrame) {
            window.cancelAnimationFrame(waveformFrame);
            waveformFrame = 0;
        }
        microphoneAnalyser = null;
        if (microphoneStream) {
            microphoneStream.getTracks().forEach((track) => track.stop());
            microphoneStream = null;
        }
        if (microphoneAudioContext && microphoneAudioContext.state !== "closed") {
            microphoneAudioContext.close().catch((error) => {
                console.error("Could not close the microphone audio context:", error);
            });
        }
        microphoneAudioContext = null;
        soundWaves?.classList.remove("is-live");
        soundWaves?.style.removeProperty("--wave-level");
        soundWaveBars.forEach((bar) => {
            bar.style.height = "4px";
        });
    }


    // VOICE RECOGNITION SUPPORT

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (SpeechRecognition) {

        recognition = new SpeechRecognition();

        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onstart = () => {

            isListening = true;
            voiceTranscriptReceived = false;
            voiceRecognitionFailed = false;
            activeVoiceRequestId = "voice-" + Date.now();

            micButton.classList.add("active");
            micButton.setAttribute("aria-pressed", "true");
            voiceInterface.classList.add("is-listening");
            microphoneMuted = false;
            setVoiceSessionState("listening", diveText("micListeningHint"));
            updateVoiceControls();

            voiceStatus.textContent = diveText("micListening");

            voiceHint.textContent =
                diveText("micListeningHint");

            updateActivity({
                requestId: activeVoiceRequestId,
                phase: "listening",
                message: diveText("micListeningHint")
            });

        };


        recognition.onresult = (event) => {

            const transcript =
                event.results[0][0].transcript;

            voiceStatus.textContent =
                diveText("youSaid", { transcript });

            voiceTranscriptReceived = true;
            handleVoiceInput(transcript);
            updateActivity({
                requestId: activeVoiceRequestId,
                phase: "transcribed",
                message: diveText("youSaid", { transcript })
            });

        };


        recognition.onerror = (event) => {

            console.error("Voice recognition error:", event.error);
            voiceRecognitionFailed = true;
            updateActivity({
                requestId: activeVoiceRequestId || "voice-error-" + Date.now(),
                phase: "error",
                message: diveText("voiceError") + " (" + event.error + ")"
            });

            if (event.error === "not-allowed") {

                voiceStatus.textContent =
                    diveText("micDenied");

            } else if (event.error === "no-speech") {

                voiceStatus.textContent =
                    diveText("noSpeech");

            } else {

                voiceStatus.textContent =
                    diveText("voiceError");

            }

        };


        recognition.onend = () => {

            isListening = false;
            stopMicrophoneMeter();

            micButton.classList.remove("active");
            micButton.setAttribute("aria-pressed", "false");
            voiceInterface.classList.remove("is-listening");
            updateVoiceControls();
            if (activeVoiceRequestId && !voiceTranscriptReceived && !voiceRecognitionFailed) {
                updateActivity({
                    requestId: activeVoiceRequestId,
                    phase: "listening_stopped",
                    message: diveText("activityListeningStopped")
                });
                setVoiceSessionState("idle", diveText("voiceStateReady"));
            }
            activeVoiceRequestId = null;

        };

    } else {

        voiceStatus.textContent =
            diveText("voiceUnsupported");

        voiceHint.textContent =
            diveText("voiceUnsupported");

    }


    // MICROPHONE BUTTON

    micButton.addEventListener("click", async () => {

        if (!getDivePermissionPreferences().microphone) {
            voiceStatus.textContent =
                diveText("micDisabled");
            return;
        }

        if (!recognition) {

            voiceStatus.textContent =
                diveText("voiceUnsupported");

            return;

        }

        if (isListening) {

            recognition.stop();

        } else {

            try {
                const speechLocales = {
                    en: "en-US", fr: "fr-FR", ar: "ar-SA", sw: "sw-KE",
                    rw: "rw-RW", es: "es-ES", pt: "pt-BR", ha: "ha-NG",
                    zh: "zh-CN", hi: "hi-IN"
                };
                recognition.lang = speechLocales[window.DIVE_LANGUAGE] || "en-US";
                microphoneMuted = false;
                await startMicrophoneMeter();
                recognition.start();
                updateVoiceControls();

            } catch (error) {

                stopMicrophoneMeter();
                console.error("Could not start microphone input:", error);
                const message = error.name === "NotAllowedError"
                    ? diveText("micDenied")
                    : diveText("voiceError");
                voiceStatus.textContent = message;
                setVoiceSessionState("error", message);
                updateVoiceControls();

            }

        }

    });

    voiceMuteButton.addEventListener("click", async () => {
        if (!recognition) {
            setVoiceSessionState("error", diveText("voiceUnsupported"));
            return;
        }
        if (microphoneMuted) {
            if (!getDivePermissionPreferences().microphone) {
                voiceStatus.textContent = diveText("micDisabled");
                setVoiceSessionState("error", diveText("micDisabled"));
                return;
            }
            try {
                const speechLocales = {
                    en: "en-US", fr: "fr-FR", ar: "ar-SA", sw: "sw-KE",
                    rw: "rw-RW", es: "es-ES", pt: "pt-BR", ha: "ha-NG",
                    zh: "zh-CN", hi: "hi-IN"
                };
                recognition.lang = speechLocales[window.DIVE_LANGUAGE] || "en-US";
                await startMicrophoneMeter();
                microphoneMuted = false;
                recognition.start();
                setVoiceSessionState("listening", diveText("micListeningHint"));
                updateVoiceControls();
            } catch (error) {
                stopMicrophoneMeter();
                const message = error.name === "NotAllowedError"
                    ? diveText("micDenied")
                    : diveText("voiceError");
                setVoiceSessionState("error", message);
                updateVoiceControls();
            }
            return;
        }

        microphoneMuted = true;
        if (isListening) recognition.stop();
        stopMicrophoneMeter();
        micButton.classList.remove("active");
        micButton.setAttribute("aria-pressed", "false");
        isListening = false;
        setVoiceSessionState("muted", diveText("voiceStateMuted"));
        updateVoiceControls();
    });

    voiceStopButton.addEventListener("click", () => {
        microphoneMuted = false;
        if (isListening && recognition) recognition.stop();
        stopMicrophoneMeter();
        interruptAssistant();
        micButton.classList.remove("active");
        micButton.setAttribute("aria-pressed", "false");
        isListening = false;
        voiceStatus.textContent = diveText("voiceReady");
        setVoiceSessionState("idle", diveText("voiceStateReady"));
        updateVoiceControls();
    });

    window.DIVEVoiceProvider = Object.freeze({
        kind: "browser-speech-recognition",
        start() {
            if (!microphoneMuted && isListening) return;
            micButton.click();
        },
        stop() {
            voiceStopButton.click();
        },
        mute(value) {
            const shouldMute = typeof value === "boolean" ? value : !microphoneMuted;
            if (shouldMute !== microphoneMuted) voiceMuteButton.click();
        },
        getState() {
            return {
                listening: isListening,
                muted: microphoneMuted,
                speaking: Boolean(activeSpeechRequestId),
                working: Boolean(activeAssistantRequest)
            };
        }
    });

    function updateLiveVisionButton() {
        liveVisionButton.setAttribute("aria-pressed", String(liveVisionActive));
        liveVisionButtonLabel.textContent = diveText(
            liveVisionActive ? "liveVisionStop" : "liveVisionStart"
        );
    }

    function stopLiveVision(message) {
        liveVisionActive = false;
        if (liveVisionTimer !== null) {
            window.clearTimeout(liveVisionTimer);
            liveVisionTimer = null;
        }
        if (activeAssistantRequest?.liveVision) {
            activeAssistantRequest.controller.abort();
        }
        updateLiveVisionButton();
        if (message) cameraStatus.textContent = message;
    }

    function stopCamera(message = diveText("cameraOff")) {
        stopLiveVision();
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
            cameraStream = null;
        }

        cameraVideo.srcObject = null;
        cameraVideo.classList.add("hidden");
        cameraActiveIndicator.classList.add("hidden");
        stopCameraButton.classList.add("hidden");
        cameraAnalyzeButton.classList.add("hidden");
        liveVisionButton.classList.add("hidden");
        liveVisionDisclosure.classList.add("hidden");
        cameraPreview.classList.remove("hidden");
        cameraStatus.textContent = message;
    }

    async function captureCameraFrame() {
        const width = cameraVideo.videoWidth;
        const height = cameraVideo.videoHeight;
        if (!width || !height || !cameraStream ||
            cameraStream.getVideoTracks().every((track) => track.readyState !== "live")) {
            throw new Error(diveText("cameraFrameUnavailable"));
        }

        const scale = Math.min(1, 1280 / width, 720 / height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error(diveText("cameraFrameUnavailable"));
        context.drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise((resolve, reject) => {
            canvas.toBlob((frame) => {
                if (frame) resolve(frame);
                else reject(new Error(diveText("cameraFrameUnavailable")));
            }, "image/jpeg", 0.78);
        });
        return blob;
    }

    function scheduleLiveVisionSample() {
        if (!liveVisionActive) return;
        if (liveVisionTimer !== null) window.clearTimeout(liveVisionTimer);
        liveVisionTimer = window.setTimeout(() => {
            liveVisionTimer = null;
            void runLiveVisionSample();
        }, DIVE_LIVE_VISION_INTERVAL_MS);
    }

    async function runLiveVisionSample() {
        if (!liveVisionActive) return;
        if (!cameraStream || !getDivePermissionPreferences().camera) {
            stopCamera(diveText("cameraDisabled"));
            return;
        }
        if (activeAssistantRequest) {
            scheduleLiveVisionSample();
            return;
        }

        try {
            const frame = await captureCameraFrame();
            if (!liveVisionActive || !cameraStream) return;
            liveVisionSampleNumber += 1;
            const sampledAt = new Date().toISOString();
            const prompt = [
                `Live Vision snapshot ${liveVisionSampleNumber} captured at ${sampledAt}.`,
                "Describe only details visible in this still image. You may compare it with prior reported snapshots, but do not infer continuous observation, motion, or changes that the sampled images cannot establish.",
                "Mention uncertainty when an object, activity, or environmental condition is unclear."
            ].join(" ");
            cameraStatus.textContent = diveText("liveVisionSampling");
            const completed = await startAssistantRequest(prompt, {
                capability: "vision",
                source: "camera",
                files: [frame],
                requiresCamera: true,
                liveVision: true,
                speak: false
            });
            if (!liveVisionActive) return;
            if (!completed) {
                stopLiveVision(diveText("liveVisionFailed"));
                return;
            }
            cameraStatus.textContent = diveText("liveVisionStarted");
            scheduleLiveVisionSample();
        } catch (error) {
            if (!liveVisionActive) return;
            console.error("Could not analyze the current live vision frame:", error);
            stopLiveVision(diveText("liveVisionFailed"));
        }
    }

    cameraButton.addEventListener("click", async () => {
        if (!getDivePermissionPreferences().camera) {
            cameraPreview.classList.remove("hidden");
            cameraStatus.textContent =
                diveText("cameraDisabled");
            return;
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            cameraPreview.classList.remove("hidden");
            cameraStatus.textContent =
                diveText("cameraUnavailable");
            return;
        }

        if (cameraStream) return;
        setButtonLoading(cameraButton, true);
        cameraStatus.textContent = diveText("cameraWaiting");
        cameraPreview.classList.remove("hidden");

        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: "environment" } },
                audio: false
            });
            cameraStream.getVideoTracks()[0]?.addEventListener("ended", () => {
                if (cameraStream) {
                    stopCamera(diveText("cameraEnded"));
                }
            });
            cameraVideo.srcObject = cameraStream;
            await cameraVideo.play();
            cameraVideo.classList.remove("hidden");
            cameraActiveIndicator.classList.remove("hidden");
            stopCameraButton.classList.remove("hidden");
            cameraAnalyzeButton.classList.remove("hidden");
            liveVisionButton.classList.remove("hidden");
            liveVisionDisclosure.classList.remove("hidden");
            updateLiveVisionButton();
            cameraStatus.textContent =
                diveText("cameraPreviewOnly");
        } catch (error) {
            if (cameraStream) {
                cameraStream.getTracks().forEach((track) => track.stop());
                cameraStream = null;
            }
            cameraVideo.srcObject = null;
            cameraStatus.textContent = diveText("cameraError", { error: error.name });
        } finally {
            setButtonLoading(cameraButton, false);
        }
    });

    cameraAnalyzeButton.addEventListener("click", async () => {
        if (activeAssistantRequest) {
            reportAssistantNotice(diveText("assistantBusy"), "camera");
            return;
        }
        if (!cameraStream || !getDivePermissionPreferences().camera) {
            cameraStatus.textContent = diveText("cameraDisabled");
            return;
        }

        try {
            const frame = await captureCameraFrame();
            const prompt = "Analyze this camera frame for environmental features, materials, wildlife, waste, pollution, or sustainability opportunities. Describe only what is visible.";
            addMessage(prompt, "user");
            await withButtonLoading(cameraAnalyzeButton, () =>
                startAssistantRequest(prompt, {
                    capability: "vision",
                    source: "camera",
                    files: [frame],
                    requiresCamera: true
                })
            );
        } catch (error) {
            console.error("Could not capture the camera frame:", error);
            cameraStatus.textContent = diveText("cameraError", { error: error.message });
        }
    });

    liveVisionButton.addEventListener("click", () => {
        if (liveVisionActive) {
            stopCamera(diveText("cameraStopped"));
            return;
        }
        if (!cameraStream || !getDivePermissionPreferences().camera) {
            cameraStatus.textContent = diveText("cameraDisabled");
            return;
        }
        liveVisionSampleNumber = 0;
        liveVisionActive = true;
        updateLiveVisionButton();
        cameraStatus.textContent = diveText("liveVisionStarted");
        void runLiveVisionSample();
    });

    window.addEventListener("storage", (event) => {
        if (event.key !== DIVE_PERMISSION_STORAGE_KEY) return;

        const permissions = getDivePermissionPreferences();
        if (!permissions.camera && cameraStream) {
            stopCamera(diveText("cameraDisabledElsewhere"));
        }
        if (!permissions.microphone && isListening && recognition) {
            recognition.stop();
        }
        if (!permissions.speaker && activeSpeechRequestId && window.speechSynthesis) {
            const requestId = activeSpeechRequestId;
            activeSpeechRequestId = null;
            voiceInterface.classList.remove("is-speaking");
            window.speechSynthesis.cancel();
            updateActivity({
                requestId,
                phase: "speech_stopped",
                message: diveText("speechStopped")
            });
        }
        updateSpeechControls();
    });

    stopCameraButton.addEventListener("click", () => {
        stopCamera(diveText("cameraStopped"));
    });

    window.addEventListener("pagehide", () => {
        stopLiveVision();
        activeAssistantRequest?.controller.abort();
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        if (recognition && isListening) recognition.stop();
        isListening = false;
        if (cameraStream) {
            cameraStream.getTracks().forEach((track) => track.stop());
            cameraStream = null;
        }
        stopMicrophoneMeter();
        temporaryObjectUrls.forEach((url) => URL.revokeObjectURL(url));
        temporaryObjectUrls.clear();
    });


    // PROCESS VOICE INPUT

    function handleVoiceInput(transcript) {
        addMessage(transcript, "user");
        startAssistantRequest(transcript, {
            source: "voice",
            requestId: activeVoiceRequestId
        });

    }


    // SWITCH BETWEEN INTERFACES

    function switchMode(mode) {
        currentMode = mode;
        assistantInterface.dataset.mode = mode;
        if (mode !== "voice" && isListening && recognition) {
            recognition.stop();
        }
        if (mode !== "voice" && cameraStream) {
            stopCamera(diveText("cameraStopped"));
        }

        voiceInterface.classList.toggle(
            "hidden",
            mode !== "voice"
        );

        chatInterface.classList.toggle(
            "hidden",
            mode !== "chat" && mode !== "voice"
        );

        researchInterface.classList.toggle(
            "hidden",
            mode !== "research"
        );

        if (mode === "research") {
            actionWorkspace.classList.add("hidden");
            assistantInterface.classList.remove("has-action-view");
        }

        backToVoice.classList.toggle(
            "hidden",
            mode === "voice"
        );

        if (mode === "chat") {
            chatInput.focus();
        }

        if (mode === "research") {
            researchInput.focus();
        }
    }

    switchToChat.addEventListener("click", () => {
        switchMode("chat");
    });

    // RESEARCH SWITCH

    researchSwitch.addEventListener("click", () => {
        if (!getDivePermissionPreferences().internet) {
            backendNotice.textContent =
                diveText("researchDisabled");
            return;
        }

        switchMode("research");

    });


    // RETURN TO VOICE

    backToVoice.addEventListener("click", () => {

        switchMode("voice");
        micButton.focus();

        voiceStatus.textContent =
            diveText("voiceReady");

        voiceHint.textContent =
            diveText("voiceHint");

    });

    closeActionWorkspace.addEventListener("click", () => {
        actionWorkspace.classList.add("hidden");
        assistantInterface.classList.remove("has-action-view");
        assistantInterface.dataset.mode = currentMode;
    });


    // CHAT MESSAGE CREATION

    function addMessage(message, type) {

        const messageElement =
            document.createElement("div");

        messageElement.classList.add(
            "message",
            type === "user" ? "user-message" : "ai-message"
        );

        messageElement.textContent = message;

        chatMessages.appendChild(messageElement);

        chatMessages.scrollTop =
            chatMessages.scrollHeight;

        return messageElement;

    }

    const activityRequests = new Map();
    const activityViews = {
        thinking: "thinking",
        searching: "research",
        analyzing: "analysis",
        vision: "vision",
        document: "document",
        chart: "chart",
        coding: "code",
        learning: "learning",
        sustainability: "sustainability",
        answer: "answer",
        working: "working",
        speaking: "voice",
        listening: "voice",
        transcribed: "voice",
        listening_stopped: "voice",
        speech_stopped: "voice"
    };
    const activityIcons = {
        thinking: "brain",
        searching: "search",
        analyzing: "chart-no-axes-combined",
        vision: "scan-eye",
        document: "file-search",
        chart: "chart-no-axes-combined",
        coding: "code-xml",
        learning: "graduation-cap",
        sustainability: "leaf",
        answer: "message-square-text",
        working: "cog",
        speaking: "volume-2",
        listening: "mic",
        transcribed: "mic",
        listening_stopped: "mic-off",
        speech_stopped: "volume-x",
        completed: "circle-check",
        error: "circle-alert",
        cancelled: "circle-x"
    };
    const activityLabels = {
        thinking: "activityThinking",
        searching: "activitySearching",
        analyzing: "activityAnalyzing",
        vision: "activityVision",
        document: "activityDocumentPhase",
        chart: "activityChartPhase",
        coding: "activityCoding",
        learning: "activityLearning",
        sustainability: "activitySustainability",
        answer: "activityAnswer",
        working: "activityWorking",
        speaking: "activitySpeaking",
        listening: "activityListening",
        transcribed: "activityTranscribed",
        listening_stopped: "activityListeningStopped",
        speech_stopped: "activitySpeechStopped",
        completed: "activityCompleted",
        error: "activityError",
        cancelled: "activityCancelled"
    };
    const capabilityViews = {
        conversation: "voice",
        chat: "voice",
        research: "research",
        vision: "vision",
        document: "document",
        documents: "document",
        analysis: "analysis",
        chart: "chart",
        coding: "code",
        translation: "answer",
        learning: "learning",
        sustainability: "sustainability",
        answer: "answer"
    };
    const capabilityLabels = {
        conversation: "chatTitle",
        chat: "chatTitle",
        research: "activitySearching",
        vision: "activityVision",
        document: "activityDocumentPhase",
        documents: "activityDocumentPhase",
        analysis: "activityAnalyzing",
        chart: "activityChartPhase",
        coding: "activityCoding",
        translation: "activityAnswer",
        learning: "activityLearning",
        sustainability: "activitySustainability",
        answer: "activityAnswer"
    };

    function appendText(parent, tagName, text, className = "") {
        if (typeof text !== "string" || !text.trim()) return null;

        const element = document.createElement(tagName);
        if (className) element.className = className;
        element.textContent = text;
        parent.appendChild(element);
        return element;
    }

    function appendCopyAction(parent, getText) {
        const action = document.createElement("div");
        action.className = "result-action";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "result-action-button";
        button.append(
            createLucideIcon("copy"),
            document.createTextNode(diveText("copyAction"))
        );
        const status = document.createElement("span");
        status.className = "result-action-status";
        status.setAttribute("role", "status");
        button.addEventListener("click", async () => {
            try {
                if (!navigator.clipboard?.writeText) {
                    throw new Error("Clipboard access is unavailable in this browser context.");
                }
                await navigator.clipboard.writeText(getText());
                status.textContent = diveText("copySuccess");
            } catch (error) {
                console.error("Could not copy assistant content:", error);
                status.textContent = diveText("copyFailure", { error: error.message });
            }
        });
        action.append(button, status);
        parent.appendChild(action);
        renderLucideIcons();
    }

    function appendSources(parent, sources) {
        if (!Array.isArray(sources) || sources.length === 0) return;

        const section = document.createElement("section");
        section.className = "activity-sources";
        appendText(section, "h4", diveText("activitySources"));
        const list = document.createElement("ul");

        sources.forEach((source) => {
            if (!source || typeof source.url !== "string") return;

            let url;
            try {
                url = new URL(source.url);
            } catch (error) {
                console.warn("Ignoring an invalid research source URL.", error);
                return;
            }

            if (!["http:", "https:"].includes(url.protocol)) return;

            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = url.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = source.title || url.hostname;
            item.appendChild(link);
            appendText(item, "p", source.snippet || "");
            list.appendChild(item);
        });

        if (list.childElementCount) {
            section.appendChild(list);
            parent.appendChild(section);
        }
    }

    function appendChart(parent, chart) {
        if (!chart || !Array.isArray(chart.labels) || !Array.isArray(chart.values)) return;
        if (chart.labels.length !== chart.values.length || chart.labels.length === 0) return;

        const values = chart.values.map(Number);
        if (values.some((value) => !Number.isFinite(value))) return;

        const section = document.createElement("section");
        section.className = "activity-chart";
        section.setAttribute("aria-label", chart.title || diveText("activityChart"));
        appendText(section, "h4", chart.title || diveText("activityChart"));

        const maxMagnitude = Math.max(...values.map(Math.abs), 1);
        const rowsContainer = document.createElement("div");
        rowsContainer.className = "activity-chart-rows";
        const originalRows = chart.labels.map((label, index) => ({
            label: String(label),
            value: values[index],
            index
        }));
        const renderRows = (rows) => {
            rowsContainer.replaceChildren();
            rows.forEach(({ label, value, index }) => {
            const row = document.createElement("div");
            row.className = "activity-chart-row";
            row.tabIndex = 0;
            row.setAttribute("aria-label", `${label}: ${value}${chart.unit ? " " + chart.unit : ""}`);
            appendText(row, "span", label, "activity-chart-label");

            const track = document.createElement("span");
            track.className = "activity-chart-track";
            const bar = document.createElement("span");
            bar.className = value < 0
                ? "activity-chart-bar negative"
                : "activity-chart-bar";
            bar.style.width = `${Math.abs(value) / maxMagnitude * 50}%`;
            bar.style.left = value < 0
                ? `${50 - Math.abs(value) / maxMagnitude * 50}%`
                : "50%";
            track.appendChild(bar);
            row.appendChild(track);
            appendText(
                row,
                "span",
                `${value}${chart.unit ? " " + chart.unit : ""}`,
                "activity-chart-value"
            );
                rowsContainer.appendChild(row);
            });
        };
        renderRows(originalRows);

        const sortButton = document.createElement("button");
        sortButton.type = "button";
        sortButton.className = "chart-sort-button";
        sortButton.append(
            createLucideIcon("arrow-down-wide-narrow"),
            document.createTextNode(diveText("chartSort"))
        );
        let sorted = false;
        sortButton.addEventListener("click", () => {
            sorted = !sorted;
            const rows = sorted
                ? [...originalRows].sort((a, b) => b.value - a.value)
                : originalRows;
            renderRows(rows);
            sortButton.lastChild.textContent = diveText(
                sorted ? "chartRestore" : "chartSort"
            );
        });
        section.append(sortButton, rowsContainer);

        parent.appendChild(section);
        renderLucideIcons();
    }

    function renderActivityResult(parent, result) {
        parent.replaceChildren();
        parent.dataset.documentLayout = window.DIVEAppearance.get().documentLayout;
        if (typeof result === "string") {
            appendText(parent, "p", result, "activity-summary");
            return;
        }
        if (!result || typeof result !== "object") return;

        if (typeof result.summary === "string") {
            appendText(parent, "p", result.summary, "activity-summary");
        } else {
            appendText(parent, "p", result.text, "activity-summary");
        }

        if (Array.isArray(result.sections)) {
            result.sections.forEach((section) => {
                if (!section || typeof section !== "object") return;
                const block = document.createElement("section");
                block.className = "activity-answer-section";
                appendText(block, "h4", section.title);
                appendText(block, "p", section.text);
                parent.appendChild(block);
            });
        }

        if (Array.isArray(result.findings) && result.findings.length) {
            const findings = document.createElement("ul");
            findings.className = "activity-findings";
            result.findings.forEach((finding) => {
                appendText(findings, "li", String(finding));
            });
            parent.appendChild(findings);
        }

        if (typeof result.extractedText === "string" && result.extractedText.trim()) {
            const details = document.createElement("details");
            details.className = "activity-document-text";
            appendText(details, "summary", result.documentTitle || diveText("activityDocument"));
            const text = appendText(details, "pre", result.extractedText);
            appendCopyAction(details, () => text.textContent);
            parent.appendChild(details);
        }

        if (typeof result.explanation === "string" && result.explanation.trim()) {
            const details = document.createElement("details");
            details.className = "activity-document-text";
            appendText(details, "summary", diveText("activityExplanation"));
            appendText(details, "p", result.explanation);
            parent.appendChild(details);
        }

        if (typeof result.code === "string" && result.code.trim()) {
            const codeWorkspace = document.createElement("section");
            codeWorkspace.className = "activity-code-workspace";
            appendText(codeWorkspace, "h4", result.codeTitle || "Code");
            const editor = document.createElement("textarea");
            editor.className = "activity-code-editor";
            editor.value = result.code;
            editor.rows = Math.min(20, Math.max(6, result.code.split("\n").length));
            editor.spellcheck = false;
            editor.setAttribute("aria-label", result.codeTitle || "Editable code");
            codeWorkspace.appendChild(editor);
            appendCopyAction(codeWorkspace, () => editor.value);
            parent.appendChild(codeWorkspace);
        }

        if (typeof result.imageUrl === "string") {
            try {
                const imageUrl = new URL(result.imageUrl);
                if (imageUrl.protocol === "https:") {
                    const image = document.createElement("img");
                    image.className = "activity-image";
                    image.src = imageUrl.href;
                    image.alt = result.imageAlt || diveText("activityVision");
                    parent.appendChild(image);
                }
            } catch (error) {
                console.warn("Ignoring an invalid activity image URL.", error);
            }
        }

        if (Array.isArray(result.annotations)) {
            const annotations = document.createElement("ul");
            annotations.className = "activity-findings";
            result.annotations.forEach((annotation) => {
                appendText(annotations, "li", String(annotation));
            });
            if (annotations.childElementCount) parent.appendChild(annotations);
        }

        if (result.chart) appendChart(parent, result.chart);
        appendSources(parent, result.sources);

        if (Array.isArray(result.followUps) && result.followUps.length) {
            const followUps = document.createElement("div");
            followUps.className = "activity-follow-ups";
            appendText(followUps, "h4", diveText("activityContinue"));
            result.followUps.forEach((suggestion) => {
                if (typeof suggestion !== "string" || !suggestion.trim()) return;
                const button = document.createElement("button");
                button.type = "button";
                button.className = "follow-up-button";
                button.append(
                    createLucideIcon("arrow-up-right"),
                    document.createTextNode(suggestion)
                );
                button.addEventListener("click", () => {
                    switchMode("voice");
                    chatInput.value = suggestion;
                    chatInput.focus();
                });
                followUps.appendChild(button);
            });
            parent.appendChild(followUps);
            renderLucideIcons();
        }
    }

    function showActivityRecord(record, scrollToView = false) {
        if (!record.viewType) return;
        actionContent.querySelectorAll(".activity-card").forEach((card) => {
            card.classList.toggle("hidden", card !== record.card);
        });
        actionWorkspace.dataset.view = record.viewType;
        if (actionViewIcon) {
            actionViewIcon.replaceChildren(
                createLucideIcon(record.iconName || "sparkles")
            );
            renderLucideIcons();
        }
        actionViewLabel.textContent = record.viewLabel || diveText("activityHeading");
        actionTitle.textContent = record.taskTitle || record.viewLabel || diveText("activityHeading");
        actionWorkspace.classList.remove("hidden");
        assistantInterface.classList.add("has-action-view");
        assistantInterface.dataset.mode = "task";
        if (scrollToView) {
            const appearance = window.DIVEAppearance.get();
            const reduceMotion = appearance.reducedEffects ||
                appearance.motion === "none" ||
                (window.matchMedia &&
                    window.matchMedia("(prefers-reduced-motion: reduce)").matches);
            actionWorkspace.scrollIntoView({
                behavior: reduceMotion ? "auto" : "smooth",
                block: "nearest"
            });
        }
    }

    function createActivityRecord(requestId) {
        const card = document.createElement("article");
        card.className = "activity-card";
        card.dataset.requestId = requestId;

        const header = document.createElement("div");
        header.className = "activity-card-header";
        const titleGroup = document.createElement("div");
        titleGroup.className = "activity-title-group";
        const titleIcon = document.createElement("span");
        titleIcon.className = "icon-slot";
        titleIcon.setAttribute("aria-hidden", "true");
        titleIcon.appendChild(createLucideIcon("sparkles"));
        const title = document.createElement("h3");
        title.textContent = diveText("activityHeading");
        titleGroup.append(titleIcon, title);
        const status = document.createElement("p");
        status.className = "activity-status";
        status.setAttribute("aria-live", "polite");
        header.append(titleGroup, status);

        const steps = document.createElement("ol");
        steps.className = "activity-steps";
        const result = document.createElement("div");
        result.className = "activity-result";
        card.append(header, steps, result);

        const chatSummary = document.createElement("article");
        chatSummary.className = "activity-chat-summary";
        const chatStatus = document.createElement("p");
        chatStatus.className = "activity-chat-status";
        const openButton = document.createElement("button");
        openButton.className = "activity-open-button";
        openButton.type = "button";
        openButton.append(
            createLucideIcon("layout-dashboard"),
            document.createTextNode(diveText("activityHeading"))
        );
        openButton.addEventListener("click", () => {
            showActivityRecord(record, true);
        });
        chatSummary.append(chatStatus, openButton);
        chatMessages.appendChild(chatSummary);
        actionContent.appendChild(card);
        renderLucideIcons();

        const record = {
            card, title, status, steps, result, chatSummary, chatStatus,
            openButton, titleIcon, lastPhase: null, viewType: null, viewLabel: null,
            taskTitle: null, iconName: "sparkles"
        };
        activityRequests.set(requestId, record);
        return record;
    }

    function setVoiceSessionState(state, message) {
        if (!voiceSessionState || !voiceStateLabel) return;
        const labels = {
            idle: "voiceStateReady",
            listening: "voiceStateListening",
            thinking: "voiceStateThinking",
            searching: "voiceStateSearching",
            working: "voiceStateWorking",
            speaking: "voiceStateSpeaking",
            completed: "voiceStateCompleted",
            error: "voiceStateError",
            muted: "voiceStateMuted"
        };
        const normalizedState = Object.hasOwn(labels, state) ? state : "idle";
        voiceSessionState.dataset.state = normalizedState;
        voiceStateLabel.textContent = typeof message === "string" && message.trim()
            ? message
            : diveText(labels[normalizedState]);
        voiceInterface.classList.toggle("is-listening", normalizedState === "listening");
        voiceInterface.classList.toggle("is-thinking", ["thinking", "working", "searching"].includes(normalizedState));
        voiceInterface.classList.toggle("is-speaking", normalizedState === "speaking");
        voiceInterface.classList.toggle("has-error", normalizedState === "error");
    }

    function updateVoiceControls() {
        const sessionActive = isListening || microphoneStream !== null || activeAssistantRequest !== null ||
            activeSpeechRequestId !== null;
        voiceMuteButton.disabled = !sessionActive;
        voiceStopButton.disabled = !sessionActive && !isListening;
        voiceMuteButton.setAttribute("aria-pressed", String(microphoneMuted));
        voiceMuteButton.classList.toggle("active", microphoneMuted);
        const muteIcon = voiceMuteButton.querySelector(".button-icon");
        if (muteIcon) muteIcon.dataset.lucide = microphoneMuted ? "mic-off" : "mic";
        const muteLabel = diveText(microphoneMuted ? "voiceMicUnmute" : "voiceMicMute");
        voiceMuteButton.querySelector("span").textContent = muteLabel;
        voiceMuteButton.setAttribute("aria-label", muteLabel);
    }

    function updateActivity(activity) {
        if (!activity || typeof activity !== "object" ||
            (typeof activity.requestId !== "string" && typeof activity.requestId !== "number") ||
            !Object.hasOwn(activityLabels, activity.phase)) {
            console.error("Ignoring malformed DIVE activity event.", activity);
            return;
        }

        const requestId = String(activity.requestId);
        let record = activityRequests.get(requestId);
        if (!record) record = createActivityRecord(requestId);

        const phase = activity.phase;
        const voiceStateByPhase = {
            listening: "listening",
            transcribed: "thinking",
            thinking: "thinking",
            searching: "searching",
            working: "working",
            analyzing: "working",
            vision: "working",
            document: "working",
            chart: "working",
            coding: "working",
            learning: "working",
            sustainability: "working",
            speaking: "speaking",
            completed: "completed",
            error: "error",
            speech_stopped: "completed"
        };
        if (Object.hasOwn(voiceStateByPhase, phase)) {
            setVoiceSessionState(
                voiceStateByPhase[phase],
                typeof activity.message === "string" ? activity.message : undefined
            );
        }
        record.iconName = activityIcons[phase] || record.iconName;
        if (phase === "completed" || phase === "error") {
            record.iconName = activityIcons[phase];
        }
        record.titleIcon.replaceChildren(createLucideIcon(record.iconName));
        const workspaceKey = activity.workspace || activity.capability;
        if (typeof workspaceKey === "string" && capabilityViews[workspaceKey]) {
            record.viewType = capabilityViews[workspaceKey];
        }
        if (activityViews[phase]) {
            record.viewType = activityViews[phase];
            record.viewLabel = diveText(activityLabels[phase]);
        }
        if (workspaceKey && capabilityViews[workspaceKey]) {
            record.viewLabel = diveText(capabilityLabels[workspaceKey]);
        }
        if (phase === "completed" || phase === "error") {
            record.viewType = record.viewType || "answer";
        }
        if (typeof activity.title === "string" && activity.title.trim()) {
            record.taskTitle = activity.title;
        }
        record.title.textContent = activity.title || diveText(activityLabels[phase]);
        record.status.textContent = typeof activity.message === "string"
            ? activity.message
            : diveText(activityLabels[phase]);
        record.chatStatus.textContent = record.status.textContent;
        record.openButton.setAttribute(
            "aria-label",
            `${diveText(activityLabels[phase])} · ${diveText("activityHeading")}`
        );
        renderLucideIcons();

        if (record.viewType) {
            if (currentMode === "research") switchMode("voice");
            showActivityRecord(record);
        }

        if (phase !== record.lastPhase && !["completed", "error"].includes(phase)) {
            record.steps.querySelectorAll(".current").forEach((step) => {
                step.classList.remove("current");
                step.classList.add("done");
            });

            const step = document.createElement("li");
            step.className = "current";
            step.textContent = diveText(activityLabels[phase]);
            record.steps.appendChild(step);
            record.lastPhase = phase;
        }

        if (phase === "completed") {
            record.steps.querySelectorAll(".current").forEach((step) => {
                step.classList.remove("current");
                step.classList.add("done");
            });
            record.card.classList.add("activity-completed");
            renderActivityResult(record.result, activity.result);
        } else if (phase === "error") {
            record.card.classList.add("activity-error");
        } else if (phase === "cancelled") {
            record.card.classList.add("activity-cancelled");
        } else if (Object.hasOwn(activity, "result")) {
            renderActivityResult(record.result, activity.result);
        }

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    window.DIVEUI = Object.freeze({ updateActivity });
    window.addEventListener("dive:activity", (event) => {
        updateActivity(event.detail);
    });

    function getAssistantEndpoint() {
        return window.DIVEBackend.getAssistantUrl();
    }

    function getRequestId() {
        return window.crypto?.randomUUID?.() ||
            `request-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    function updateInterruptButton() {
        interruptButton.classList.toggle(
            "hidden",
            !activeAssistantRequest && !activeSpeechRequestId
        );
        clearConversationButton.disabled = Boolean(
            activeAssistantRequest || activeSpeechRequestId
        );
        updateVoiceControls();
    }

    function interruptAssistant() {
        if (activeAssistantRequest) {
            activeAssistantRequest.controller.abort();
        }
        if (activeSpeechRequestId && window.speechSynthesis) {
            const requestId = activeSpeechRequestId;
            activeSpeechRequestId = null;
            voiceInterface.classList.remove("is-speaking");
            window.speechSynthesis.cancel();
            updateActivity({
                requestId,
                phase: "speech_stopped",
                message: diveText("speechStopped")
            });
        }
        updateSpeechControls();
    }

    interruptButton.addEventListener("click", interruptAssistant);

    speechPauseButton.addEventListener("click", () => {
        if (!window.speechSynthesis || !activeSpeechRequestId) return;
        if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
        } else {
            window.speechSynthesis.pause();
        }
        updateSpeechControls();
    });

    speechReplayButton.addEventListener("click", () => {
        if (!lastSpokenText || voiceMuted) return;
        speakAssistantResponse(lastSpokenRequestId || getRequestId(), lastSpokenText, lastSpokenResult);
    });

    speechMuteButton.addEventListener("click", () => {
        voiceMuted = !voiceMuted;
        try {
            window.localStorage.setItem("diveVoiceMuted", String(voiceMuted));
        } catch (error) {
            console.error("Could not save voice mute preference:", error);
        }
        if (voiceMuted && activeSpeechRequestId && window.speechSynthesis) {
            const requestId = activeSpeechRequestId;
            activeSpeechRequestId = null;
            window.speechSynthesis.cancel();
            voiceInterface.classList.remove("is-speaking");
            updateActivity({
                requestId,
                phase: "speech_stopped",
                message: diveText("speechStopped")
            });
        }
        updateSpeechControls();
    });

    speechVoiceSelect.addEventListener("change", () => {
        preferredVoiceURI = speechVoiceSelect.value;
        try {
            window.localStorage.setItem("diveSpeechVoice", preferredVoiceURI);
        } catch (error) {
            console.error("Could not save speech voice preference:", error);
        }
    });

    speechRate.addEventListener("input", () => {
        speechRateValue.value = `${Number(speechRate.value).toFixed(2)}×`;
    });
    speechRate.addEventListener("change", () => {
        try {
            window.localStorage.setItem("diveSpeechRate", speechRate.value);
        } catch (error) {
            console.error("Could not save speech speed preference:", error);
        }
    });

    window.addEventListener("dive:languagechange", () => {
        populateSpeechVoices();
        updateSpeechControls();
        updateLiveVisionButton();
    });

    clearConversationButton.addEventListener("click", () => {
        if (clearConversationButton.disabled ||
            !window.confirm(diveText("clearConversationConfirm"))) {
            return;
        }

        if (currentMode !== "voice") switchMode("voice");
        conversationHistory = [];
        conversationId = window.crypto?.randomUUID?.() ||
            `conversation-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        chatMessages.replaceChildren(initialWelcomeMessage);
        actionContent.replaceChildren();
        actionWorkspace.classList.add("hidden");
        assistantInterface.classList.remove("has-action-view");
        activityRequests.clear();
        temporaryObjectUrls.forEach((url) => URL.revokeObjectURL(url));
        temporaryObjectUrls.clear();
        speechNotice.textContent = "";
        microphoneMuted = false;
        setVoiceSessionState("idle", diveText("voiceStateReady"));
        updateVoiceControls();
    });

    function reportAssistantNotice(message, source) {
        if (source === "research") {
            researchResults.classList.remove("hidden");
            researchContent.replaceChildren();
            if (!message) return;
            const notice = document.createElement("p");
            notice.className = "research-result-item";
            notice.textContent = message;
            researchContent.appendChild(notice);
            return;
        }
        backendNotice.textContent = message;
    }

    async function startAssistantRequest(message, options = {}) {
        const requestPermissions = getDivePermissionPreferences();
        const files = Array.isArray(options.files) ? options.files : [];
        const capability = options.capability || "auto";
        const requiredCamera = options.requiresCamera === true;

        if (activeAssistantRequest) {
            reportAssistantNotice(diveText("assistantBusy"), options.source);
            return false;
        }
        if (files.length && !requestPermissions.files && !requiredCamera) {
            reportAssistantNotice(diveText("filesDisabled"), options.source);
            return false;
        }
        if (capability === "research" && !requestPermissions.internet) {
            reportAssistantNotice(diveText("researchDisabled"), options.source);
            return false;
        }
        if (requiredCamera && (!requestPermissions.camera || !cameraStream)) {
            cameraStatus.textContent = diveText("cameraDisabled");
            return false;
        }
        if (capability === "analysis" && !requestPermissions.dataAnalysis) {
            backendNotice.textContent = diveText("analysisDisabled");
            return false;
        }

        let endpoint;
        try {
            endpoint = getAssistantEndpoint();
        } catch (error) {
            console.error("Invalid assistant endpoint configuration:", error);
            reportAssistantNotice(
                diveText("assistantError", { error: error.message }),
                options.source
            );
            return false;
        }
        if (!endpoint) {
            setAssistantConnectionStatus("offline");
            reportAssistantNotice(diveText("assistantUnavailable"), options.source);
            return false;
        }

        const requestId = options.requestId || getRequestId();
        const controller = new AbortController();
        activeAssistantRequest = {
            requestId,
            controller,
            liveVision: options.liveVision === true
        };
        updateInterruptButton();

        let idToken;
        try {
            idToken = await getAssistantIdToken();
        } catch (error) {
            if (activeAssistantRequest?.requestId === requestId) {
                activeAssistantRequest = null;
            }
            updateInterruptButton();
            if (!controller.signal.aborted) {
                reportAssistantNotice(error.message, options.source);
            }
            return false;
        }
        if (controller.signal.aborted) {
            if (activeAssistantRequest?.requestId === requestId) {
                activeAssistantRequest = null;
            }
            updateInterruptButton();
            return false;
        }

        const assistantMessage = addMessage("", "assistant");
        assistantMessage.textContent = diveText("assistantConnecting");
        assistantMessage.setAttribute("aria-busy", "true");
        reportAssistantNotice("", options.source);

        if (!requestPermissions.memory) conversationHistory = [];
        const currentMessage = { role: "user", content: message };
        if (requestPermissions.memory) {
            conversationHistory.push(currentMessage);
            conversationHistory = conversationHistory.slice(-16);
        }
        const contextMessages = requestPermissions.memory
            ? conversationHistory
            : [currentMessage];

        const requestPayload = {
            schemaVersion: 1,
            requestId,
            conversationId,
            message,
            messages: contextMessages,
            capability,
            source: options.source || "chat",
            locale: window.DIVE_LANGUAGE || "en"
        };
        const headers = {
            Accept: "application/x-ndjson, application/json",
            Authorization: `Bearer ${idToken}`
        };
        let body;
        if (files.length) {
            body = new FormData();
            body.append("request", JSON.stringify(requestPayload));
            files.forEach((file, index) => {
                const fileName = file.name || `attachment-${index + 1}`;
                body.append("files", file, fileName);
            });
        } else {
            body = JSON.stringify(requestPayload);
            headers["Content-Type"] = "application/json";
        }

        let streamedText = "";
        let finalResult = null;
        let requestFinished = false;
        const applyEvent = (event) => {
            if (!event || typeof event !== "object") {
                throw new Error("The assistant sent an invalid event.");
            }
            if (event.requestId && event.requestId !== requestId) {
                throw new Error("The assistant sent an event for a different request.");
            }

            if (event.type === "activity") {
                const activity = event.activity && typeof event.activity === "object"
                    ? event.activity
                    : event;
                updateActivity({
                    ...activity,
                    requestId,
                    capability: event.capability || activity.capability || capability,
                    workspace: event.workspace || activity.workspace || capability
                });
                if (!streamedText && typeof activity.message === "string") {
                    assistantMessage.textContent = activity.message;
                }
                return;
            }

            if (event.type === "delta") {
                if (typeof event.text !== "string") {
                    throw new Error("The assistant sent an invalid text delta.");
                }
                setAssistantConnectionStatus("connected");
                streamedText += event.text;
                assistantMessage.textContent = streamedText;
                chatMessages.scrollTop = chatMessages.scrollHeight;
                return;
            }

            if (event.type === "update") {
                updateActivity({
                    requestId,
                    phase: event.phase || "analyzing",
                    title: event.title,
                    message: event.message,
                    capability: event.capability || capability,
                    workspace: event.workspace || capability,
                    result: event.result
                });
                return;
            }

            if (event.type === "result") {
                setAssistantConnectionStatus("connected");
                finalResult = event.result ?? event.response ?? null;
                if (typeof event.conversationId === "string" && event.conversationId) {
                    conversationId = event.conversationId;
                }
                const responseText = getResultText(finalResult);
                if (!streamedText && responseText) {
                    assistantMessage.textContent = responseText;
                    streamedText = responseText;
                } else if (!streamedText) {
                    assistantMessage.textContent = diveText("resultInWorkspace");
                }
                if (requestPermissions.memory && streamedText) {
                    conversationHistory.push({ role: "assistant", content: streamedText });
                    conversationHistory = conversationHistory.slice(-16);
                }
                updateActivity({
                    requestId,
                    phase: "completed",
                    title: event.title,
                    message: event.message || diveText("activityCompleted"),
                    capability: event.capability || capability,
                    workspace: event.workspace || capability,
                    result: finalResult
                });
                const inputImage = files.find((file) =>
                    typeof file.type === "string" && file.type.startsWith("image/")
                );
                const activityRecord = activityRequests.get(requestId);
                if (inputImage && activityRecord) {
                    renderInputImage(inputImage, activityRecord.result);
                } else if (files[0] && activityRecord) {
                    renderInputDocument(files[0], activityRecord.result);
                }
                requestFinished = true;
                if (streamedText && options.speak !== false) {
                    speakAssistantResponse(requestId, streamedText, finalResult);
                }
                return;
            }

            if (event.type === "error") {
                setAssistantConnectionStatus("unavailable");
                const errorMessage = typeof event.message === "string"
                    ? event.message
                    : diveText("assistantError", { error: "Unknown server error" });
                assistantMessage.textContent = errorMessage;
                backendNotice.textContent = errorMessage;
                updateActivity({ requestId, phase: "error", message: errorMessage });
                requestFinished = true;
                return;
            }

            console.warn("Ignoring an unsupported assistant event.", event);
        };

        try {
            setAssistantConnectionStatus("connecting");
            const response = await fetch(endpoint, {
                method: "POST",
                body,
                headers,
                credentials: "same-origin",
                signal: controller.signal
            });
            if (!response.ok) {
                let errorPayload = null;
                let errorMessage = `Assistant endpoint returned HTTP ${response.status}.`;
                try {
                    errorPayload = await response.json();
                    if (typeof errorPayload?.error?.message === "string") {
                        errorMessage = errorPayload.error.message;
                    }
                } catch (error) {
                    console.warn("Assistant returned a non-JSON error response.", {
                        status: response.status,
                        error: error?.name || "ParseError"
                    });
                }
                setAssistantConnectionStatus(
                    response.status >= 500 ? "unavailable" : "connected"
                );
                if (response.status === 401) {
                    throw new Error(diveText("assistantSessionExpired"));
                }
                throw new Error(errorMessage);
            }

            const contentType = response.headers.get("content-type") || "";
            if (contentType.includes("application/json")) {
                const payload = await response.json();
                if (Array.isArray(payload.events)) {
                    payload.events.forEach(applyEvent);
                } else if (payload.type) {
                    applyEvent(payload);
                } else {
                    applyEvent({
                        type: "result",
                        requestId,
                        result: payload.result ?? payload
                    });
                }
            } else if (response.body?.getReader) {
                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = "";
                while (true) {
                    const { value, done } = await reader.read();
                    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
                    const lines = buffer.split("\n");
                    buffer = lines.pop() || "";
                    lines.forEach((line) => {
                        if (line.trim()) applyEvent(JSON.parse(line));
                    });
                    if (done) break;
                }
                if (buffer.trim()) applyEvent(JSON.parse(buffer));
            } else {
                throw new Error("The assistant response is not a supported JSON or NDJSON stream.");
            }

            if (!requestFinished) {
                throw new Error("The assistant stream ended without a final result.");
            }
            return finalResult !== null;
        } catch (error) {
            if (error.name === "AbortError") {
                assistantMessage.textContent = diveText("requestCancelled");
                updateActivity({
                    requestId,
                    phase: "cancelled",
                    message: diveText("requestCancelled")
                });
            } else {
                setAssistantConnectionStatus("unavailable");
                console.error("Assistant request failed:", error);
                const messageText = diveText("assistantError", { error: error.message });
                assistantMessage.textContent = messageText;
                backendNotice.textContent = messageText;
                updateActivity({ requestId, phase: "error", message: messageText });
            }
            return false;
        } finally {
            assistantMessage.removeAttribute("aria-busy");
            if (activeAssistantRequest?.requestId === requestId) {
                activeAssistantRequest = null;
            }
            updateSpeechControls();
        }
    }

    function getResultText(result) {
        if (typeof result === "string") return result;
        if (!result || typeof result !== "object") return "";
        if (typeof result.summary === "string") return result.summary;
        if (typeof result.text === "string") return result.text;
        const sections = Array.isArray(result.sections)
            ? result.sections.map((section) => [section.title, section.text]
                .filter((part) => typeof part === "string" && part.trim())
                .join("\n"))
            : [];
        const findings = Array.isArray(result.findings)
            ? result.findings.filter((finding) => typeof finding === "string")
            : [];
        return [...sections, ...findings].join("\n");
    }

    function renderInputImage(file, resultElement) {
        if (!file.type?.startsWith("image/")) return;
        const imageUrl = URL.createObjectURL(file);
        temporaryObjectUrls.add(imageUrl);
        const image = document.createElement("img");
        image.className = "activity-image";
        image.src = imageUrl;
        image.alt = file.name || diveText("activityVision");
        image.decoding = "async";
        resultElement.prepend(image);
    }

    function renderInputDocument(file, resultElement) {
        const fileUrl = URL.createObjectURL(file);
        temporaryObjectUrls.add(fileUrl);
        const link = document.createElement("a");
        link.className = "activity-document-link";
        link.href = fileUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.append(
            createLucideIcon("file-text"),
            document.createTextNode(file.name || diveText("activityAttachment"))
        );
        resultElement.prepend(link);
        renderLucideIcons();
    }

    function speakAssistantResponse(requestId, text, result) {
        if (!text) {
            return;
        }

        lastSpokenText = text;
        lastSpokenResult = result;
        lastSpokenRequestId = requestId;

        if (!getDivePermissionPreferences().speaker || voiceMuted) {
            updateSpeechControls();
            return;
        }
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") {
            speechNotice.textContent = diveText("speechUnavailable");
            updateSpeechControls();
            return;
        }

        if (activeSpeechRequestId) {
            activeSpeechRequestId = null;
            window.speechSynthesis.cancel();
            voiceInterface.classList.remove("is-speaking");
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = getSpeechLanguage();
        utterance.rate = Number(speechRate.value);
        const voices = window.speechSynthesis.getVoices();
        const languagePrefix = utterance.lang.split("-")[0].toLowerCase();
        const preferredVoice = voices.find((voice) =>
            voice.voiceURI === speechVoiceSelect.value
        );
        const matchingVoice = voices.find((voice) =>
            voice.lang.toLowerCase().startsWith(languagePrefix)
        );
        const selectedVoice = preferredVoice?.lang.toLowerCase().startsWith(languagePrefix)
            ? preferredVoice
            : matchingVoice || preferredVoice;
        if (selectedVoice) utterance.voice = selectedVoice;
        activeSpeechRequestId = requestId;
        speechNotice.textContent = "";
        utterance.onstart = () => {
            if (activeSpeechRequestId !== requestId) return;
            voiceInterface.classList.add("is-speaking");
            updateActivity({
                requestId,
                phase: "speaking",
                message: diveText("activitySpeaking")
            });
            updateSpeechControls();
        };
        utterance.onend = () => {
            if (activeSpeechRequestId !== requestId) return;
            activeSpeechRequestId = null;
            voiceInterface.classList.remove("is-speaking");
            updateActivity({
                requestId,
                phase: "completed",
                message: diveText("activityCompleted"),
                result: result || { text }
            });
            updateSpeechControls();
        };
        utterance.onerror = (event) => {
            if (activeSpeechRequestId !== requestId) return;
            activeSpeechRequestId = null;
            voiceInterface.classList.remove("is-speaking");
            if (event.error === "not-allowed") {
                speechNotice.textContent = diveText("speechBlocked");
            } else {
                speechNotice.textContent = diveText("speechUnavailable");
            }
            updateActivity({
                requestId,
                phase: "speech_stopped",
                message: `${diveText("assistantError", { error: event.error })}`
            });
            updateSpeechControls();
        };
        try {
            window.speechSynthesis.speak(utterance);
        } catch (error) {
            activeSpeechRequestId = null;
            console.error("Could not start spoken response:", error);
            speechNotice.textContent = diveText("speechUnavailable");
        }
        utterance.onpause = updateSpeechControls;
        utterance.onresume = updateSpeechControls;
        updateSpeechControls();
    }

    // FILE SELECTION

    chatAttachment.addEventListener("click", (event) => {
        if (getDivePermissionPreferences().files) return;

        event.preventDefault();
        backendNotice.textContent = diveText("filesDisabled");
    });

    chatAttachment.addEventListener("change", () => {

        const file = chatAttachment.files[0];
        if (file && !getDivePermissionPreferences().files) {
            chatAttachment.value = "";
            backendNotice.textContent = diveText("filesDisabled");
            attachmentName.textContent = "";
            attachmentName.classList.add("hidden");
            return;
        }

        attachmentName.classList.toggle("hidden", !file);
        attachmentName.textContent = file
            ? diveText("attachmentSelected", { name: file.name })
            : "";

    });


    // CHAT FORM

    chatForm.addEventListener("submit", (event) => {

        event.preventDefault();

        const message = chatInput.value.trim();

        if (!message) return;
        if (activeAssistantRequest) {
            reportAssistantNotice(diveText("assistantBusy"), "chat");
            return;
        }

        const file = chatAttachment.files[0];
        addMessage(file ? `${message}\n[Attachment: ${file.name}]` : message, "user");
        startAssistantRequest(message, {
            source: "chat",
            files: file ? [file] : []
        });

        chatInput.value = "";
        chatAttachment.value = "";
        attachmentName.textContent = "";
        attachmentName.classList.add("hidden");
    });

    chatInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            chatForm.requestSubmit();
        }
    });

    chatInput.addEventListener("input", () => {
        chatInput.style.height = "auto";
        chatInput.style.height = `${Math.min(chatInput.scrollHeight, 160)}px`;
    });


    // RESEARCH FORM

    researchForm.addEventListener("submit", (event) => {

        event.preventDefault();

        const query = researchInput.value.trim();

        if (!query) return;
        if (activeAssistantRequest) {
            reportAssistantNotice(diveText("assistantBusy"), "research");
            return;
        }

        addMessage(query, "user");
        startAssistantRequest(query, {
            capability: "research",
            source: "research"
        });

    });


    // INITIAL APPLICATION STATE

    switchMode("voice");

    console.log("DIVE AI homepage initialized successfully.");

});

document.addEventListener("DOMContentLoaded", () => {
    renderLucideIcons();

    const themeSelect = document.getElementById("themeSelect");
    let selectedTheme = "midnight";
    try {
        const savedTheme = window.localStorage.getItem(DIVE_THEME_STORAGE_KEY);
        if (DIVE_THEMES.includes(savedTheme)) selectedTheme = savedTheme;
    } catch (error) {
        console.error("Could not load the saved theme:", error);
    }

    selectedTheme = applyDiveTheme(selectedTheme);
    if (themeSelect) {
        themeSelect.value = selectedTheme;
        themeSelect.addEventListener("change", () => {
            const theme = applyDiveTheme(themeSelect.value);
            themeSelect.value = theme;
            try {
                window.localStorage.setItem(DIVE_THEME_STORAGE_KEY, theme);
            } catch (error) {
                console.error("Could not save the selected theme:", error);
            }
        });
    }

    window.addEventListener("storage", (event) => {
        if (event.key !== DIVE_THEME_STORAGE_KEY ||
            !DIVE_THEMES.includes(event.newValue)) return;
        applyDiveTheme(event.newValue);
        if (themeSelect) themeSelect.value = event.newValue;
    });

    let selectedAppearance = { ...DIVE_APPEARANCE_DEFAULTS };
    try {
        const savedAppearance = window.localStorage.getItem(DIVE_APPEARANCE_STORAGE_KEY);
        if (savedAppearance) selectedAppearance = normalizeDiveAppearance(JSON.parse(savedAppearance));
    } catch (error) {
        console.error("Could not load the saved appearance settings:", error);
    }
    applyDiveAppearance(selectedAppearance);

    const appearanceForm = document.getElementById("appearanceForm");
    const appearanceStatus = document.getElementById("appearanceStatus");
    const appearanceControls = appearanceForm
        ? Array.from(appearanceForm.querySelectorAll("[data-appearance]"))
        : [];
    const chatWidthValue = document.getElementById("chatWidthValue");
    const responseWidthValue = document.getElementById("responseWidthValue");

    function syncAppearanceControls(appearance) {
        if (!appearanceForm) return;
        const settings = normalizeDiveAppearance(appearance);
        appearanceControls.forEach((control) => {
            const value = settings[control.dataset.appearance];
            if (control.type === "checkbox") {
                control.checked = value;
            } else {
                control.value = String(value);
            }
        });
        if (chatWidthValue) chatWidthValue.value = `${settings.chatWidth}%`;
        if (responseWidthValue) responseWidthValue.value = `${settings.responseWidth}%`;
    }

    function readAppearanceControls() {
        const settings = Object.fromEntries(appearanceControls.map((control) => [
            control.dataset.appearance,
            control.type === "checkbox"
                ? control.checked
                : control.type === "range"
                    ? Number(control.value)
                    : control.value
        ]));
        return normalizeDiveAppearance(settings);
    }

    function setAppearanceStatus(message, isError = false) {
        if (!appearanceStatus) return;
        appearanceStatus.textContent = message;
        appearanceStatus.classList.toggle("error", isError);
    }

    function applyAppearanceControls() {
        const appearance = applyDiveAppearance(readAppearanceControls());
        if (chatWidthValue) chatWidthValue.value = `${appearance.chatWidth}%`;
        if (responseWidthValue) responseWidthValue.value = `${appearance.responseWidth}%`;
        try {
            saveDiveAppearance(appearance);
            setAppearanceStatus("Preview updated and saved on this device.");
        } catch (error) {
            console.error("Could not save appearance settings:", error);
            setAppearanceStatus("Preview updated, but the settings could not be saved in this browser.", true);
        }
    }

    syncAppearanceControls(selectedAppearance);
    appearanceControls.forEach((control) => {
        control.addEventListener(control.type === "range" ? "input" : "change", applyAppearanceControls);
    });

    const resetAppearanceButton = document.getElementById("resetAppearanceButton");
    resetAppearanceButton?.addEventListener("click", () => {
        appearanceControls.forEach((control) => {
            const value = DIVE_APPEARANCE_DEFAULTS[control.dataset.appearance];
            if (control.type === "checkbox") {
                control.checked = value;
            } else {
                control.value = String(value);
            }
        });
        applyAppearanceControls();
        appearanceForm?.requestSubmit();
    });

    window.addEventListener("storage", (event) => {
        if (event.key !== DIVE_APPEARANCE_STORAGE_KEY || !event.newValue) return;
        try {
            const appearance = applyDiveAppearance(JSON.parse(event.newValue));
            syncAppearanceControls(appearance);
            setAppearanceStatus("Appearance updated from another DIVE tab.");
        } catch (error) {
            console.error("Could not apply appearance settings from another tab:", error);
            setAppearanceStatus("Could not apply appearance settings from another tab.", true);
        }
    });

    const languageSelect = document.getElementById("languageSelect");
    if (languageSelect) {
        let selectedLanguage = "en";
        try {
            const savedLanguage = window.localStorage.getItem(DIVE_LANGUAGE_STORAGE_KEY);
            if (DIVE_TRANSLATIONS[savedLanguage]) selectedLanguage = savedLanguage;
        } catch (error) {
            console.error("Could not load the saved language:", error);
        }

        languageSelect.value = selectedLanguage;
        applyDiveTranslations(selectedLanguage);

        languageSelect.addEventListener("change", () => {
            const language = DIVE_TRANSLATIONS[languageSelect.value]
                ? languageSelect.value
                : "en";
            applyDiveTranslations(language);

            try {
                window.localStorage.setItem(DIVE_LANGUAGE_STORAGE_KEY, language);
            } catch (error) {
                console.error("Could not save the selected language:", error);
            }

            refreshGreetingName();
        });

        window.addEventListener("storage", (event) => {
            if (event.key !== DIVE_LANGUAGE_STORAGE_KEY ||
                !DIVE_TRANSLATIONS[event.newValue]) return;

            languageSelect.value = event.newValue;
            applyDiveTranslations(event.newValue);
            refreshGreetingName();
        });
    }

    const welcomeName = document.getElementById("welcomeName");
    function refreshGreetingName() {
        if (!welcomeName) return;
        try {
            welcomeName.textContent =
                window.localStorage.getItem("diveAiDisplayName") || diveText("greetingFallback");
        } catch (error) {
            console.error("Could not load the saved greeting name:", error);
            welcomeName.textContent = diveText("greetingFallback");
        }
    }
    refreshGreetingName();

    const profilePage = document.getElementById("profilePage");
    if (!profilePage) return;

    const profileStatus = document.getElementById("profileStatus");
    const authCard = document.getElementById("authCard");
    const accountCard = document.getElementById("accountCard");
    const googleSignInButton = document.getElementById("googleSignInButton");
    const emailAuthForm = document.getElementById("emailAuthForm");
    const resetPasswordButton = document.getElementById("resetPasswordButton");
    const stayLoggedOutButton = document.getElementById("stayLoggedOutButton");
    const signOutButton = document.getElementById("signOutButton");
    const preferencesForm = document.getElementById("preferencesForm");
    const permissionForm = document.getElementById("permissionForm");
    const permissionInputs = Array.from(
        permissionForm.querySelectorAll("[data-permission]")
    );
    const authEmail = document.getElementById("authEmail");
    const authPassword = document.getElementById("authPassword");
    const displayName = document.getElementById("displayName");
    const preferredLanguage = document.getElementById("preferredLanguage");
    const preferredTheme = document.getElementById("preferredTheme");
    const profileAvatar = document.getElementById("profileAvatar");
    const avatarFallback = document.getElementById("avatarFallback");
    const accountName = document.getElementById("accountName");
    const accountEmail = document.getElementById("accountEmail");
    const planCard = document.getElementById("planCard");
    const currentPlanName = document.getElementById("currentPlanName");
    const planStatusText = document.getElementById("planStatusText");
    const trialCountdown = document.getElementById("trialCountdown");
    const trialRemainingDays = document.getElementById("trialRemainingDays");
    const assistantUsageMeter = document.getElementById("assistantUsageMeter");
    const assistantUsageText = document.getElementById("assistantUsageText");
    const taskUsageMeter = document.getElementById("taskUsageMeter");
    const taskUsageText = document.getElementById("taskUsageText");
    const taskCard = document.getElementById("taskCard");
    const taskForm = document.getElementById("taskForm");
    const taskTitle = document.getElementById("taskTitle");
    const taskDescription = document.getElementById("taskDescription");
    const taskKind = document.getElementById("taskKind");
    const taskSchedule = document.getElementById("taskSchedule");
    const taskNextRun = document.getElementById("taskNextRun");
    const taskNextRunLabel = document.getElementById("taskNextRunLabel");
    const taskStatus = document.getElementById("taskStatus");
    const taskList = document.getElementById("taskList");
    const notificationList = document.getElementById("notificationList");

    let auth = null;
    let firestore = null;
    let activeUser = null;

    function setProfileStatus(message, isError = false) {
        profileStatus.textContent = message;
        profileStatus.classList.toggle("error", isError);
    }

    function cacheDisplayName(name) {
        try {
            if (name) {
                window.localStorage.setItem("diveAiDisplayName", name);
            } else {
                window.localStorage.removeItem("diveAiDisplayName");
            }
        } catch (error) {
            console.error("Could not update the saved greeting name:", error);
        }
    }

    function getPermissionSettingsFromForm() {
        return Object.fromEntries(
            permissionInputs.map((input) => [input.dataset.permission, input.checked])
        );
    }

    function setPermissionSettings(settings) {
        const mergedSettings = {
            ...getDivePermissionPreferences(),
            ...settings
        };
        permissionInputs.forEach((input) => {
            input.checked = mergedSettings[input.dataset.permission] === true;
        });
    }

    function cachePermissionSettings(settings) {
        try {
            window.localStorage.setItem(DIVE_PERMISSION_STORAGE_KEY, JSON.stringify(settings));
            return true;
        } catch (error) {
            console.error("Could not save permission preferences:", error);
            return false;
        }
    }

    setPermissionSettings(getDivePermissionPreferences());

    function canUseFirebase() {
        if (!hasFirebaseConfig()) {
            setProfileStatus(
                "Firebase is not configured. Add your Firebase web app settings in script.js, enable Google and email/password sign-in, and load this page from an authorized domain.",
                true
            );
            return false;
        }

        if (!window.firebase?.auth || !window.firebase?.firestore) {
            setProfileStatus(
                "Firebase could not load. Check your connection and the Firebase SDK scripts in profile.html.",
                true
            );
            return false;
        }

        return true;
    }

    function profileReference(user) {
        return firestore.collection("users").doc(user.uid);
    }

    function getDiveApiBase() {
        return resolveDiveBackendBase() || "";
    }

    async function getAuthenticatedApi(path, options = {}) {
        if (!activeUser) throw new Error("Sign in to access DIVE account features.");
        const idToken = await activeUser.getIdToken();
        const base = getDiveApiBase();
        if (!base) throw new Error("The DIVE backend endpoint is not configured.");
        const response = await fetch(`${base}${path}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${idToken}`,
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...(options.headers || {})
            }
        });
        let payload = null;
        try {
            payload = await response.json();
        } catch {
            payload = null;
        }
        if (!response.ok) {
            throw new Error(payload?.error?.message || `DIVE request failed (${response.status}).`);
        }
        return payload;
    }

    function showAccount(user) {
        authCard.classList.add("hidden");
        accountCard.classList.remove("hidden");
        accountEmail.textContent = user.email || "";
        profileAvatar.classList.toggle("hidden", !user.photoURL);
        avatarFallback.classList.toggle("hidden", Boolean(user.photoURL));

        if (user.photoURL) {
            profileAvatar.src = user.photoURL;
        }
    }

    function renderPlan(account) {
        if (!planCard) return;
        planCard.classList.remove("hidden");
        const plan = account.plan || "free";
        const status = account.status || "free";
        currentPlanName.textContent = plan === "education" ? "Education/Community" : plan;
        planStatusText.textContent = status === "trialing"
            ? "Premium introductory trial active"
            : status === "expired"
                ? "Premium trial ended; automatically using Free"
                : status === "paid"
                    ? "Paid subscription active"
                    : "Free plan";
        trialCountdown.classList.toggle("hidden", status !== "trialing");
        trialRemainingDays.textContent = String(account.remainingDays || 0);

        const entitlements = account.entitlements || {};
        const usage = account.usage || {};
        const assistantLimit = entitlements.dailyAssistantRequests || 20;
        const taskLimit = entitlements.maxActiveTasks || 3;
        assistantUsageMeter.max = assistantLimit;
        assistantUsageMeter.value = usage.dailyAssistantRequests || 0;
        assistantUsageText.textContent =
            `${usage.dailyAssistantRequests || 0} of ${assistantLimit} assistant requests used today.`;
        taskUsageMeter.max = taskLimit;
        taskUsageMeter.value = usage.activeTasks || 0;
        taskUsageText.textContent =
            `${usage.activeTasks || 0} of ${taskLimit} active tasks.`;
    }

    function formatTaskStatus(task) {
        const labels = {
            pending: "Pending",
            running: "Running",
            completed: "Completed",
            failed: "Failed",
            paused: "Paused",
            cancelled: "Cancelled"
        };
        return labels[task.status] || task.status;
    }

    function renderTasks(tasks) {
        if (!taskList) return;
        taskList.replaceChildren();
        if (!tasks.length) {
            const empty = document.createElement("p");
            empty.textContent = "No scheduled tasks yet.";
            taskList.appendChild(empty);
            return;
        }

        tasks.forEach((task) => {
            const article = document.createElement("article");
            article.className = "task-item";

            const heading = document.createElement("div");
            heading.className = "task-item-heading";
            const title = document.createElement("strong");
            title.textContent = task.title;
            const status = document.createElement("span");
            status.className = `task-status-badge task-status-${task.status}`;
            status.textContent = formatTaskStatus(task);
            heading.append(title, status);

            const description = document.createElement("p");
            description.textContent = task.description;
            const meta = document.createElement("p");
            meta.className = "task-meta";
            meta.textContent = task.nextRunAt
                ? `Next run: ${new Date(task.nextRunAt).toLocaleString()}`
                : task.lastRunAt
                    ? `Last run: ${new Date(task.lastRunAt).toLocaleString()}`
                    : "No run time";

            const actions = document.createElement("div");
            actions.className = "task-actions";
            const actionButtons = [
                ["pause", "Pause"],
                ["resume", "Resume"],
                ["cancel", "Cancel"]
            ];
            actionButtons.forEach(([action, label]) => {
                const allowed = action === "pause"
                    ? ["pending", "running"].includes(task.status)
                    : action === "resume"
                        ? task.status === "paused"
                        : ["pending", "paused", "running", "failed"].includes(task.status);
                if (!allowed) return;
                const button = document.createElement("button");
                button.type = "button";
                button.className = "profile-secondary-button";
                button.textContent = label;
                button.addEventListener("click", () => {
                    void runTaskAction(task.id, action);
                });
                actions.appendChild(button);
            });
            if (["pending", "paused"].includes(task.status)) {
                const edit = document.createElement("button");
                edit.type = "button";
                edit.className = "profile-secondary-button";
                edit.textContent = "Edit";
                edit.addEventListener("click", () => {
                    void editTask(task);
                });
                actions.appendChild(edit);
            }

            article.append(heading, description, meta, actions);
            taskList.appendChild(article);
        });
        renderLucideIcons();
    }

    function renderNotifications(notifications) {
        if (!notificationList) return;
        notificationList.replaceChildren();
        if (!notifications.length) {
            const empty = document.createElement("p");
            empty.textContent = "No notifications yet.";
            notificationList.appendChild(empty);
            return;
        }
        notifications.forEach((notification) => {
            const article = document.createElement("article");
            article.className = "notification-item";
            const title = document.createElement("strong");
            title.textContent = notification.title || "DIVE update";
            const message = document.createElement("p");
            message.textContent = notification.message || "";
            article.append(title, message);
            if (notification.read !== true) {
                const markRead = document.createElement("button");
                markRead.type = "button";
                markRead.className = "profile-secondary-button";
                markRead.textContent = "Mark read";
                markRead.addEventListener("click", () => {
                    void markNotificationRead(notification.id);
                });
                article.appendChild(markRead);
            }
            notificationList.appendChild(article);
        });
    }

    async function markNotificationRead(notificationId) {
        try {
            await getAuthenticatedApi(
                `/api/account/notifications/${encodeURIComponent(notificationId)}/read`,
                { method: "PATCH", body: JSON.stringify({}) }
            );
            await loadAccountState();
        } catch (error) {
            setProfileStatus("Could not update notification: " + error.message, true);
        }
    }

    async function loadAccountState() {
        const accountPayload = await getAuthenticatedApi("/api/account");
        renderPlan(accountPayload.account);
        const notificationPayload = await getAuthenticatedApi("/api/account/notifications");
        renderNotifications(notificationPayload.notifications || []);
        const taskPayload = await getAuthenticatedApi("/api/tasks");
        renderTasks(taskPayload.tasks || []);
        if (taskCard) taskCard.classList.remove("hidden");
    }

    async function runTaskAction(taskId, action) {
        try {
            taskStatus.textContent = `Updating task…`;
            await getAuthenticatedApi(`/api/tasks/${encodeURIComponent(taskId)}/action`, {
                method: "POST",
                body: JSON.stringify({ action })
            });
            taskStatus.textContent = `Task ${action}d successfully.`;
            await loadAccountState();
        } catch (error) {
            taskStatus.textContent = error.message;
            taskStatus.classList.add("error");
        }
    }

    async function editTask(task) {
        const title = window.prompt("Task title", task.title);
        if (title === null) return;
        const description = window.prompt("Task instructions", task.description);
        if (description === null) return;
        try {
            taskStatus.textContent = "Saving task…";
            await getAuthenticatedApi(`/api/tasks/${encodeURIComponent(task.id)}`, {
                method: "PATCH",
                body: JSON.stringify({
                    title,
                    description,
                    kind: task.kind,
                    schedule: task.schedule
                })
            });
            taskStatus.textContent = "Task updated.";
            await loadAccountState();
        } catch (error) {
            taskStatus.textContent = error.message;
            taskStatus.classList.add("error");
        }
    }

    async function loadOrCreateProfile(user) {
        const reference = profileReference(user);
        const snapshot = await reference.get();
        const defaults = {
            displayName: user.displayName || (user.email ? user.email.split("@")[0] : "DIVE user"),
            language: "en",
            theme: selectedTheme,
            appearanceSettings: window.DIVEAppearance.get(),
            permissionSettings: getDivePermissionPreferences(),
            email: user.email || "",
            photoURL: user.photoURL || ""
        };

        if (!snapshot.exists) {
            await reference.set({
                ...defaults,
                createdAt: window.firebase.firestore.FieldValue.serverTimestamp()
            });
        }

        const profile = snapshot.exists ? snapshot.data() : defaults;
        const savedPermissions = profile.permissionSettings || {};
        displayName.value = profile.displayName || defaults.displayName;
        preferredLanguage.value = profile.language || "en";
        const profileTheme = DIVE_THEMES.includes(profile.theme) ? profile.theme : selectedTheme;
        if (preferredTheme) preferredTheme.value = profileTheme;
        applyDiveTheme(profileTheme);
        try {
            window.localStorage.setItem(DIVE_THEME_STORAGE_KEY, profileTheme);
        } catch (error) {
            console.error("Could not cache the profile theme:", error);
        }
        const appearanceSettings = profile.appearanceSettings
            ? normalizeDiveAppearance(profile.appearanceSettings)
            : window.DIVEAppearance.get();
        applyDiveAppearance(appearanceSettings);
        syncAppearanceControls(appearanceSettings);
        try {
            window.localStorage.setItem(DIVE_APPEARANCE_STORAGE_KEY, JSON.stringify(appearanceSettings));
        } catch (error) {
            console.error("Could not cache the profile appearance settings:", error);
        }
        setPermissionSettings({
            ...savedPermissions,
            memory: savedPermissions.memory ??
                profile.saveConversationContext ??
                DIVE_PERMISSION_DEFAULTS.memory,
            speaker: savedPermissions.speaker ??
                profile.voiceResponses ??
                DIVE_PERMISSION_DEFAULTS.speaker
        });
        cachePermissionSettings(getPermissionSettingsFromForm());
        accountName.textContent = displayName.value;
        cacheDisplayName(displayName.value);
        showAccount(user);
        setProfileStatus("Signed in. Your profile is saved to your private account.");
        try {
            await loadAccountState();
        } catch (error) {
            setProfileStatus(
                "Signed in, but account plan and task services could not be loaded: " + error.message,
                true
            );
        }
    }

    if (hasFirebaseConfig() && window.firebase?.auth && window.firebase?.firestore) {
        try {
            if (!window.firebase.apps.length) {
                window.firebase.initializeApp(firebaseConfig);
            }
            auth = window.firebase.auth();
            firestore = window.firebase.firestore();

            auth.onAuthStateChanged(
                async (user) => {
                    activeUser = user;
                    if (!user) {
                        cacheDisplayName("");
                        setPermissionSettings(getDivePermissionPreferences());
                        authCard.classList.remove("hidden");
                        accountCard.classList.add("hidden");
                        planCard?.classList.add("hidden");
                        taskCard?.classList.add("hidden");
                        setProfileStatus("Sign in to save your profile and preferences.");
                        return;
                    }

                    showAccount(user);
                    try {
                        await loadOrCreateProfile(user);
                    } catch (error) {
                        setProfileStatus(
                            "Signed in, but your profile could not be loaded: " + error.message,
                            true
                        );
                    }
                },
                (error) => {
                    setProfileStatus("Could not check your sign-in state: " + error.message, true);
                }
            );
        } catch (error) {
            setProfileStatus("Firebase initialization failed: " + error.message, true);
        }
    } else {
        canUseFirebase();
    }

    function syncTaskScheduleFields() {
        const needsTime = ["once", "daily", "weekly"].includes(taskSchedule?.value);
        taskNextRun?.classList.toggle("hidden", !needsTime);
        taskNextRunLabel?.classList.toggle("hidden", !needsTime);
        if (needsTime && taskNextRun && !taskNextRun.value) {
            const next = new Date(Date.now() + 15 * 60_000);
            const local = new Date(next.getTime() - next.getTimezoneOffset() * 60_000);
            taskNextRun.value = local.toISOString().slice(0, 16);
        }
    }
    taskSchedule?.addEventListener("change", syncTaskScheduleFields);
    syncTaskScheduleFields();

    taskForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!activeUser) return;
        try {
            taskStatus.classList.remove("error");
            taskStatus.textContent = "Creating task…";
            const scheduleType = taskSchedule.value;
            const schedule = { type: scheduleType };
            if (["once", "daily", "weekly"].includes(scheduleType)) {
                if (!taskNextRun.value) throw new Error("Choose a next run time.");
                schedule.nextRunAt = new Date(taskNextRun.value).toISOString();
            }
            await getAuthenticatedApi("/api/tasks", {
                method: "POST",
                body: JSON.stringify({
                    title: taskTitle.value,
                    description: taskDescription.value,
                    kind: taskKind.value,
                    schedule
                })
            });
            taskStatus.textContent = "Task created and scheduled.";
            taskForm.reset();
            syncTaskScheduleFields();
            await loadAccountState();
        } catch (error) {
            taskStatus.textContent = error.message;
            taskStatus.classList.add("error");
        }
    });

    googleSignInButton.addEventListener("click", async () => {
        if (!canUseFirebase()) return;

        await withButtonLoading(googleSignInButton, async () => {
            try {
                const provider = new window.firebase.auth.GoogleAuthProvider();
                provider.setCustomParameters({ prompt: "select_account" });
                await auth.signInWithPopup(provider);
            } catch (error) {
                setProfileStatus("Google sign-in failed: " + error.message, true);
            }
        });
    });

    emailAuthForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!canUseFirebase()) return;

        const email = authEmail.value.trim();
        const password = authPassword.value;
        const action = event.submitter?.value;
        const submitButton = event.submitter || emailAuthForm.querySelector('button[type="submit"]');

        await withButtonLoading(submitButton, async () => {
            try {
                if (action === "signup") {
                    await auth.createUserWithEmailAndPassword(email, password);
                } else {
                    await auth.signInWithEmailAndPassword(email, password);
                }
            } catch (error) {
                setProfileStatus("Email sign-in failed: " + error.message, true);
            }
        });
    });

    resetPasswordButton.addEventListener("click", async () => {
        if (!canUseFirebase()) return;
        if (!authEmail.reportValidity()) return;

        await withButtonLoading(resetPasswordButton, async () => {
            try {
                await auth.sendPasswordResetEmail(authEmail.value.trim());
                setProfileStatus("Password reset email sent. Check your inbox.");
            } catch (error) {
                setProfileStatus("Password reset failed: " + error.message, true);
            }
        });
    });

    stayLoggedOutButton.addEventListener("click", async () => {
        await withButtonLoading(stayLoggedOutButton, async () => {
            try {
                if (auth) {
                    await auth.signOut();
                }
                cacheDisplayName("");
                window.location.assign("home.html");
            } catch (error) {
                setProfileStatus("Could not sign out: " + error.message, true);
            }
        });
    });

    signOutButton.addEventListener("click", async () => {
        if (!auth) return;

        await withButtonLoading(signOutButton, async () => {
            try {
                await auth.signOut();
                setProfileStatus("You have signed out.");
            } catch (error) {
                setProfileStatus("Sign out failed: " + error.message, true);
            }
        });
    });

    preferencesForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!activeUser) {
            setProfileStatus("Sign in before saving profile preferences.", true);
            return;
        }

        const submitButton = event.submitter || preferencesForm.querySelector('button[type="submit"]');
        await withButtonLoading(submitButton, async () => {
            try {
                const name = displayName.value.trim();
                const permissionSettings = getPermissionSettingsFromForm();
                const theme = DIVE_THEMES.includes(preferredTheme?.value)
                    ? preferredTheme.value
                    : "midnight";
                const appearanceSettings = window.DIVEAppearance.get();
                if (!cachePermissionSettings(permissionSettings)) {
                    setProfileStatus(
                        "Your profile was saved, but permission preferences could not be cached in this browser.",
                        true
                    );
                    return;
                }
                await activeUser.updateProfile({ displayName: name });
                await profileReference(activeUser).set({
                    displayName: name,
                    language: preferredLanguage.value,
                    theme,
                    appearanceSettings,
                    permissionSettings,
                    email: activeUser.email || "",
                    photoURL: activeUser.photoURL || "",
                    updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });

                accountName.textContent = name;
                cacheDisplayName(name);
                applyDiveTheme(theme);
                let localPreferencesSaved = true;
                try {
                    window.localStorage.setItem(DIVE_THEME_STORAGE_KEY, theme);
                } catch (error) {
                    console.error("Could not cache the saved profile theme:", error);
                    localPreferencesSaved = false;
                }
                try {
                    window.localStorage.setItem(
                        DIVE_APPEARANCE_STORAGE_KEY,
                        JSON.stringify(appearanceSettings)
                    );
                } catch (error) {
                    console.error("Could not cache the saved profile appearance settings:", error);
                    localPreferencesSaved = false;
                }
                setProfileStatus(localPreferencesSaved
                    ? "Your profile preferences have been saved."
                    : "Profile preferences saved to your account, but could not be cached in this browser.",
                !localPreferencesSaved);
            } catch (error) {
                setProfileStatus("Could not save your profile preferences: " + error.message, true);
            }
        });
    });

    appearanceForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const submitButton = event.submitter || appearanceForm.querySelector('button[type="submit"]');
        await withButtonLoading(submitButton, async () => {
            let appearanceSettings;
            try {
                appearanceSettings = saveDiveAppearance(readAppearanceControls());
            } catch (error) {
                console.error("Could not save appearance settings:", error);
                setAppearanceStatus("Appearance is previewed, but could not be saved in this browser.", true);
                return;
            }

            if (!activeUser) {
                setAppearanceStatus("Appearance saved on this device. Sign in to sync it to your profile.");
                return;
            }

            try {
                await profileReference(activeUser).set({
                    appearanceSettings,
                    updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
                setAppearanceStatus("Appearance saved on this device and synced to your profile.");
            } catch (error) {
                console.error("Could not sync appearance settings to the account:", error);
                setAppearanceStatus(
                    "Appearance saved on this device, but could not sync to your profile: " + error.message,
                    true
                );
            }
        });
    });

    permissionForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const submitButton = event.submitter || permissionForm.querySelector('button[type="submit"]');
        await withButtonLoading(submitButton, async () => {
            const permissionSettings = getPermissionSettingsFromForm();

            if (!cachePermissionSettings(permissionSettings)) {
                setProfileStatus(
                    "Could not save permission preferences in this browser. Check your browser storage settings.",
                    true
                );
                return;
            }

            if (activeUser) {
                try {
                    await profileReference(activeUser).set({
                        permissionSettings,
                        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true });
                    setProfileStatus("Permission preferences saved to this browser and your account.");
                } catch (error) {
                    setProfileStatus(
                        "Saved in this browser, but could not sync permissions to your account: " +
                        error.message,
                        true
                    );
                }
                return;
            }

            setProfileStatus("Permission preferences saved in this browser.");
        });
    });
});
