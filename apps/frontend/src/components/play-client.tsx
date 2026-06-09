"use client";

import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    useTransition,
    type FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    ApiError,
    markProblemTimeout,
    openProblem,
    submitAnswer,
} from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { clearStoredSession, readStoredSession } from "@/lib/session";
import type { ActiveProblemPayload } from "@/lib/types";

function getErrorMessage(error: unknown) {
    if (error instanceof ApiError) {
        return error.message;
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "알 수 없는 오류가 발생했습니다.";
}

export function PlayClient() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const problemId = searchParams.get("problemId");
    const [booting, setBooting] = useState(true);
    const [token, setToken] = useState<string | null>(null);
    const [problem, setProblem] = useState<ActiveProblemPayload["problem"] | null>(
        null,
    );
    const [answer, setAnswer] = useState("");
    const [remainingMs, setRemainingMs] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();
    const timeoutHandledRef = useRef(false);

    const sendTimeout = useEffectEvent(async () => {
        if (!token || !problemId || timeoutHandledRef.current) {
            return;
        }

        timeoutHandledRef.current = true;

        try {
            const response = await markProblemTimeout(token, problemId);

            if (response.result === "still_open" && response.remainingMs) {
                timeoutHandledRef.current = false;
                setRemainingMs(response.remainingMs);
                return;
            }

            setNotice("제한 시간이 끝나 문제 목록으로 돌아갑니다.");
        } catch (caughtError) {
            setError(getErrorMessage(caughtError));
        }

        window.setTimeout(() => {
            router.replace("/");
        }, 900);
    });

    useEffect(() => {
        const storedSession = readStoredSession();

        if (!storedSession?.token || !problemId) {
            router.replace("/");
            return;
        }

        setToken(storedSession.token);

        let cancelled = false;

        void (async () => {
            try {
                const response = await openProblem(storedSession.token, problemId);

                if (cancelled) {
                    return;
                }

                setProblem(response.problem);
                setRemainingMs(
                    Math.max(
                        0,
                        new Date(response.problem.attempt.expiresAt).getTime() - Date.now(),
                    ),
                );
                setNotice(
                    response.resumed
                        ? "진행 중인 시도를 그대로 이어서 불러왔습니다."
                        : response.expiredPreviousAttempt
                            ? "이전 시도는 시간 초과 처리되었고 새 시도를 시작했습니다."
                            : null,
                );
                setError(null);
            } catch (caughtError) {
                if (caughtError instanceof ApiError && caughtError.status === 401) {
                    clearStoredSession();
                }

                if (!cancelled) {
                    setError(getErrorMessage(caughtError));
                    window.setTimeout(() => {
                        router.replace("/");
                    }, 1200);
                }
            } finally {
                if (!cancelled) {
                    setBooting(false);
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [problemId, router]);

    useEffect(() => {
        if (!problem) {
            return;
        }

        timeoutHandledRef.current = false;

        const timer = window.setInterval(() => {
            const nextRemainingMs =
                new Date(problem.attempt.expiresAt).getTime() - Date.now();
            setRemainingMs(nextRemainingMs);

            if (nextRemainingMs <= 0) {
                window.clearInterval(timer);
                void sendTimeout();
            }
        }, 200);

        return () => {
            window.clearInterval(timer);
        };
    }, [problem, sendTimeout]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!token || !problemId || !answer.trim()) {
            return;
        }

        startTransition(() => {
            void (async () => {
                try {
                    const response = await submitAnswer(token, problemId, answer);
                    setNotice(response.message);
                    setError(null);

                    if (
                        response.result === "correct" ||
                        response.result === "incorrect" ||
                        response.result === "timed_out"
                    ) {
                        window.setTimeout(() => {
                            router.replace("/");
                        }, 900);
                    }
                } catch (caughtError) {
                    if (caughtError instanceof ApiError && caughtError.status === 401) {
                        clearStoredSession();
                    }

                    setError(getErrorMessage(caughtError));
                }
            })();
        });
    };

    return (
        <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <section className="surface-panel rounded-[32px] p-6 shadow-[0_28px_80px_rgba(34,31,26,0.12)] sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                            Active Problem
                        </p>
                        <h1 className="headline mt-3 text-4xl text-[var(--foreground)] sm:text-5xl">
                            {problem?.title ?? "문제를 불러오는 중입니다."}
                        </h1>
                    </div>

                    <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.62)] px-5 py-4 text-right">
                        <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                            Time Left
                        </p>
                        <p
                            className="stat-value mt-3 text-4xl"
                            style={{
                                color:
                                    remainingMs <= 15000 ? "var(--danger)" : "var(--foreground)",
                            }}
                        >
                            {formatDuration(remainingMs)}
                        </p>
                    </div>
                </div>

                {error ? (
                    <div className="mt-6 rounded-[20px] border border-[rgba(171,52,52,0.2)] bg-[rgba(171,52,52,0.08)] px-4 py-3 text-sm text-[var(--danger)]">
                        {error}
                    </div>
                ) : null}

                {notice ? (
                    <div className="mt-4 rounded-[20px] border border-[rgba(33,61,72,0.14)] bg-[rgba(33,61,72,0.08)] px-4 py-3 text-sm text-[var(--teal)]">
                        {notice}
                    </div>
                ) : null}

                <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
                    <div className="rounded-[28px] border border-[var(--line)] bg-[linear-gradient(145deg,#10212a,#183442)] p-4">
                        {problem ? (
                            <img
                                alt={problem.title}
                                className="h-[420px] w-full rounded-[20px] border border-white/10 object-cover"
                                src={problem.imagePath}
                            />
                        ) : (
                            <div className="flex h-[420px] items-center justify-center rounded-[20px] border border-white/10 bg-black/10 text-white/70">
                                {booting ? "이미지 로딩 중" : "문제를 표시할 수 없습니다."}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-4">
                        <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5">
                            <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                Attempt
                            </p>
                            <p className="headline mt-3 text-3xl text-[var(--foreground)]">
                                {problem?.attempt.attemptNumber ?? 0}
                            </p>
                            <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                                {problem?.hint ?? "힌트는 준비되지 않았습니다."}
                            </p>
                        </div>

                        <form
                            className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5"
                            onSubmit={handleSubmit}
                        >
                            <label className="block space-y-2">
                                <span className="text-sm text-[var(--muted)]">정답 입력</span>
                                <input
                                    autoFocus
                                    className="w-full rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.72)] px-4 py-3 text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
                                    onChange={(event) => setAnswer(event.target.value)}
                                    placeholder="정답을 입력하고 Enter"
                                    value={answer}
                                />
                            </label>

                            <button
                                className="mt-4 w-full rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white transition hover:bg-[var(--accent-deep)] disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={isPending || !problem || !answer.trim()}
                                type="submit"
                            >
                                {isPending ? "서버에서 검증 중..." : "정답 제출"}
                            </button>
                        </form>

                        <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5 text-sm leading-6 text-[var(--muted)]">
                            제한 시간이 끝나면 백엔드에서 자동으로 오답 처리됩니다. 목록으로
                            돌아가면 같은 문제를 다시 열어 새 시도를 시작할 수 있습니다.
                        </div>

                        <button
                            className="rounded-full border border-[var(--line)] bg-[rgba(255,255,255,0.72)] px-5 py-3 text-sm font-medium text-[var(--foreground)] transition hover:bg-white"
                            onClick={() => router.replace("/")}
                            type="button"
                        >
                            목록으로 돌아가기
                        </button>
                    </div>
                </div>
            </section>
        </main>
    );
}