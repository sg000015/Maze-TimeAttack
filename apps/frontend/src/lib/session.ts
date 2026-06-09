const STORAGE_KEY = "maze-timeattack/session";

type StoredSession = {
    token: string;
};

export function readStoredSession(): StoredSession | null {
    if (typeof window === "undefined") {
        return null;
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        return null;
    }

    try {
        return JSON.parse(raw) as StoredSession;
    } catch {
        window.localStorage.removeItem(STORAGE_KEY);
        return null;
    }
}

export function writeStoredSession(value: StoredSession) {
    if (typeof window === "undefined") {
        return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

export function clearStoredSession() {
    if (typeof window === "undefined") {
        return;
    }

    window.localStorage.removeItem(STORAGE_KEY);
}