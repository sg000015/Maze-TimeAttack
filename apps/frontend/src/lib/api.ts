import type {
    ActiveProblemPayload,
    PlayerProfile,
    ProblemsResponse,
    RankingsResponse,
    SessionResponse,
    SubmitAnswerResponse,
} from "@/lib/types";

const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001/api";

type RequestOptions = {
    body?: unknown;
    method?: "DELETE" | "GET" | "POST";
    token?: string;
};

export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = "ApiError";
    }
}

async function request<T>(path: string, options: RequestOptions = {}) {
    const headers: HeadersInit = {
        Accept: "application/json",
    };

    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (options.token) {
        headers.Authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        cache: "no-store",
        headers,
        method: options.method ?? "GET",
    });

    if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const message = Array.isArray(payload?.message)
            ? payload.message.join(" ")
            : payload?.message ?? payload?.error ?? "요청에 실패했습니다.";
        throw new ApiError(message, response.status);
    }

    return (await response.json()) as T;
}

export function createSession(input: {
    nickname: string;
    password: string;
}) {
    return request<SessionResponse>("/auth/session", {
        body: input,
        method: "POST",
    });
}

export function fetchPlayerProfile(token: string) {
    return request<PlayerProfile>("/auth/me", { token });
}

export function logoutSession(token: string) {
    return request<{ success: boolean }>("/auth/logout", {
        method: "POST",
        token,
    });
}

export function fetchProblems(token: string) {
    return request<ProblemsResponse>("/problems", { token });
}

export function openProblem(token: string, problemId: string) {
    return request<ActiveProblemPayload>(`/problems/${problemId}/open`, {
        method: "POST",
        token,
    });
}

export function submitAnswer(token: string, problemId: string, answer: string) {
    return request<SubmitAnswerResponse>(`/problems/${problemId}/submit`, {
        body: { answer },
        method: "POST",
        token,
    });
}

export function markProblemTimeout(token: string, problemId: string) {
    return request<SubmitAnswerResponse>(`/problems/${problemId}/timeout`, {
        method: "POST",
        token,
    });
}

export function fetchRankings() {
    return request<RankingsResponse>("/rankings");
}