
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
    },
    // Authenticated bridge to SUS's server-side DIVE proxy. The DIVE API key
    // remains exclusively in the SUS backend environment.
    async requestDive(path, { method = "GET", body, signal } = {}) {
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
            throw new Error(payload?.error?.message || payload?.detail ||
                `DIVE request failed (${response.status}).`);
        }
        return payload;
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

