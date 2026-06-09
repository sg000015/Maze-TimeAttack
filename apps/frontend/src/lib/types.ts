export type PlayerProfile = {
    createdAt: string | null;
    nickname: string;
    solvedCount?: number;
};

export type SessionResponse = {
    isNew: boolean;
    player: PlayerProfile;
    token: string;
};

export type ProblemSummary = {
    canOpen: boolean;
    hint: string | null;
    id: string;
    imagePath: string;
    lastOpenedAt: string | null;
    openedCount: number;
    remainingMs: number | null;
    releaseAt?: string | null;
    solved: boolean;
    solvedAt: string | null;
    status: "idle" | "in_progress" | "locked" | "solved";
    successElapsedMs: number | null;
    timeLimitSeconds: number;
    timeoutCount: number;
    title: string;
    wrongCount: number;
};

export type ProblemsResponse = {
    problems: ProblemSummary[];
};

export type ActiveProblemPayload = {
    expiredPreviousAttempt: boolean;
    problem: {
        attempt: {
            attemptNumber: number;
            expiresAt: string;
            startedAt: string;
        };
        hint: string | null;
        id: string;
        imagePath: string;
        timeLimitSeconds: number;
        title: string;
    };
    resumed: boolean;
};

export type SubmitAnswerResponse = {
    correct: boolean;
    elapsedMs?: number;
    message: string;
    remainingMs?: number;
    result: "already_closed" | "correct" | "incorrect" | "still_open" | "timed_out";
};

export type RankingsResponse = {
    byProblem: Array<{
        problemId: string;
        rankings: Array<{
            elapsedMs: number;
            nickname: string;
            solvedAt: string | null;
        }>;
        title: string;
    }>;
    overall: Array<{
        nickname: string;
        solvedCount: number;
        totalElapsedMs: number;
    }>;
};