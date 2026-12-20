export const PLATFORM_CONFIG = Object.freeze({
    appName: "ContextGuard AI",
    edition: "Advanced Document Intelligence Platform",
    version: "2.1.0-dev",
    branch: "v2-document-intelligence",
    deploymentUrl: "https://contextguardai.netlify.app",
    localPort: 8889,
    localUrl: "http://localhost:8889",
    apiEndpoint: "/api/context-war",
    nodeRuntime: "22",

    supportedFormats: Object.freeze([
        "pdf",
        "docx",
        "xlsx",
        "csv",
        "txt",
        "json",
        "jpg",
        "jpeg",
        "png",
        "webp"
    ]),

    limits: Object.freeze({
        maxDocuments: 30,
        maxFileBytes: 10 * 1024 * 1024, // 10 MB per file (proposed)
        maxTotalInputBytes: 50 * 1024 * 1024, // 50 MB total input (proposed)
        maxConcurrentExtractions: 2,
        maxOcrPagesPerDocument: 20, // proposed OCR limit
        backendBodyBytes: 1024 * 1024, // matches current V1 Netlify Function limit (1 MB)
        maxEvidenceCitations: 5
    }),

    // All unimplemented V2 capabilities remain disabled until implemented and verified.
    features: Object.freeze({
        deterministicReasoning: true,
        apiContractV1: true,
        documentUploadUI: false,
        pdfExtraction: false,
        docxExtraction: false,
        spreadsheetExtraction: false,
        ocrProcessing: false,
        ocrHindi: false,
        documentViewer: false,
        sha256Fingerprinting: false,
        indexedDbPersistence: false,
        webWorkers: false,
        reportExports: false,
        i18nHindi: false,
        pwaOffline: false,
        geminiAssistant: false
    })
});
