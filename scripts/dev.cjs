const { spawn } = require("node:child_process");

const spawnOptions = {
    stdio: "inherit",
    shell: process.platform === "win32",
};

const processes = [
    spawn("npm", ["--prefix", "apps/backend", "run", "start:dev"], spawnOptions),
    spawn("npm", ["--prefix", "apps/frontend", "run", "dev"], spawnOptions),
];

let isShuttingDown = false;

const stopAll = (signal) => {
    if (isShuttingDown) {
        return;
    }

    isShuttingDown = true;

    for (const child of processes) {
        if (!child.killed) {
            child.kill(signal);
        }
    }
};

for (const child of processes) {
    child.on("exit", (code) => {
        if (!isShuttingDown) {
            stopAll("SIGTERM");
            process.exit(code ?? 0);
        }
    });
}

process.on("SIGINT", () => {
    stopAll("SIGINT");
    process.exit(0);
});

process.on("SIGTERM", () => {
    stopAll("SIGTERM");
    process.exit(0);
});