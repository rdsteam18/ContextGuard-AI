import fs from "node:fs";
import path from "node:path";

if (fs.existsSync(".env")) {
    process.loadEnvFile(".env");
}

const root = path.resolve("dist");
const failures = [];

if (!fs.existsSync(root)) {
    console.error("dist directory missing.");
    process.exit(1);
}

function walk(directory) {
    const files = [];

    for (const item of fs.readdirSync(directory, {
        withFileTypes: true
    })) {
        const full = path.join(
            directory,
            item.name
        );

        if (item.isDirectory()) {
            files.push(...walk(full));
        } else {
            files.push(full);
        }
    }

    return files;
}

const files = walk(root);

const forbidden = [
    /^\.env(?:\.|$)/i,
    /^adversarial-cases\.json$/i,
    /^adversarial-report\.json$/i,
    /^gemini-verification\.json$/i,
    /^package-lock\.json$/i
];

const secrets = [
    process.env.GEMINI_API_KEY
].filter(
    value => value && value.length >= 12
);

let totalBytes = 0;

for (const file of files) {
    const name = path.basename(file);

    totalBytes += fs.statSync(file).size;

    if (
        forbidden.some(
            pattern => pattern.test(name)
        )
    ) {
        failures.push(
            `Forbidden production file: ${name}`
        );
    }

    const content = fs.readFileSync(file);

    for (const secret of secrets) {
        if (content.includes(Buffer.from(secret))) {
            failures.push(
                `Secret detected in: ${name}`
            );
        }
    }
}

const required = [
    "index.html",
    "assets/js/dashboard.mjs",
    "assets/js/api-client.mjs",
    "assets/css/dashboard.css"
];

for (const file of required) {
    if (!fs.existsSync(path.join(root, file))) {
        failures.push(
            `Missing required file: ${file}`
        );
    }
}

console.table({
    files: files.length,

    totalBytes,

    sizeMB: (
        totalBytes / 1024 / 1024
    ).toFixed(2),

    failures: failures.length
});

if (failures.length > 0) {
    for (const failure of failures) {
        console.error(failure);
    }

    process.exitCode = 1;
} else {
    console.log("Production build audit passed.");
}
