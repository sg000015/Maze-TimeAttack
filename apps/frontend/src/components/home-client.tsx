"use client";

import {
    useEffect,
    useEffectEvent,
    useState,
    useTransition,
    type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
    ApiError,
    createSession,
    fetchPlayerProfile,
    fetchProblems,
    fetchRankings,
    logoutSession,
} from "@/lib/api";
import { formatDuration, formatElapsed, formatTimestamp } from "@/lib/format";
import {
    clearStoredSession,
    readStoredSession,
    writeStoredSession,
} from "@/lib/session";
import type {
    PlayerProfile,
    ProblemSummary,
    RankingsResponse,
} from "@/lib/types";

const EMPTY_FORM = {
    nickname: "",
    password: "",
};

function getErrorMessage(error: unknown) {
    if (error instanceof ApiError) {
        return error.message;
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "예상하지 못한 오류가 발생했습니다.";
}

function getStatusLabel(problem: ProblemSummary) {
    if (problem.solved) {
        return { label: "SOLVED", tone: "bg-[rgba(31,122,89,0.14)] text-[var(--success)]" };
    }

    if (problem.status === "locked") {
        return { label: "LOCKED", tone: "bg-[rgba(34,31,26,0.1)] text-[var(--muted)]" };
    }

    if (problem.status === "in_progress") {
        return { label: "LIVE", tone: "bg-[rgba(198,122,33,0.16)] text-[var(--warning)]" };
    }

    return { label: "READY", tone: "bg-[rgba(33,61,72,0.12)] text-[var(--teal)]" };
}

export function HomeClient() {
    const router = useRouter();
    const [authForm, setAuthForm] = useState(EMPTY_FORM);
    const [booting, setBooting] = useState(true);
    const [player, setPlayer] = useState<PlayerProfile | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [problems, setProblems] = useState<ProblemSummary[]>([]);
    const [rankings, setRankings] = useState<RankingsResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const loadPublicRanking = useEffectEvent(async () => {
        try {
            const nextRankings = await fetchRankings();
            setRankings(nextRankings);
            setError(null);
        } catch (caughtError) {
            setError(getErrorMessage(caughtError));
        } finally {
            setBooting(false);
        }
    });

    const hydrateSession = useEffectEvent(async (sessionToken: string) => {
        try {
            const [nextPlayer, nextProblems, nextRankings] = await Promise.all([
                fetchPlayerProfile(sessionToken),
                fetchProblems(sessionToken),
                fetchRankings(),
            ]);

            setToken(sessionToken);
            setPlayer(nextPlayer);
            setProblems(nextProblems.problems);
            setRankings(nextRankings);
            setError(null);
        } catch (caughtError) {
            clearStoredSession();
            setToken(null);
            setPlayer(null);
            setProblems([]);

            if (caughtError instanceof ApiError && caughtError.status === 401) {
                setNotice("세션이 만료되어 다시 로그인해야 합니다.");
            }

            setError(getErrorMessage(caughtError));
            await loadPublicRanking();
            return;
        }

        setBooting(false);
    });

    useEffect(() => {
        const stored = readStoredSession();

        if (stored?.token) {
            void hydrateSession(stored.token);
            return;
        }

        void loadPublicRanking();
    }, [hydrateSession, loadPublicRanking]);

    const solvedCount = problems.filter((problem) => problem.solved).length;
    const bestRecordMs = problems
        .filter((problem) => problem.successElapsedMs !== null)
        .reduce<number | null>((best, problem) => {
            if (problem.successElapsedMs === null) {
                return best;
            }

            if (best === null || problem.successElapsedMs < best) {
                return problem.successElapsedMs;
            }

            return best;
        }, null);

    const handleAuthSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setNotice(null);

        startTransition(() => {
            void (async () => {
                try {
                    const session = await createSession(authForm);
                    writeStoredSession({ token: session.token });
                    setAuthForm((current) => ({ ...current, password: "" }));
                    setNotice(
                        session.isNew
                            ? "새 닉네임이 등록되었습니다. 바로 게임을 시작할 수 있습니다."
                            : "기존 닉네임으로 세션을 복구했습니다.",
                    );
                    setBooting(true);
                    await hydrateSession(session.token);
                } catch (caughtError) {
                    setError(getErrorMessage(caughtError));
                }
            })();
        });
    };

    const handleLogout = () => {
        if (!token) {
            return;
        }

        startTransition(() => {
            void (async () => {
                try {
                    await logoutSession(token);
                } catch {
                    // Ignore network errors and clear the local session anyway.
                }

                clearStoredSession();
                setToken(null);
                setPlayer(null);
                setProblems([]);
                setNotice("세션을 종료했습니다.");
                setBooting(true);
                await loadPublicRanking();
            })();
        });
    };

    const handleRefresh = () => {
        if (!token) {
            setBooting(true);
            void loadPublicRanking();
            return;
        }

        setBooting(true);
        void hydrateSession(token);
    };

    const handleOpenProblem = (problemId: string) => {
        router.push(`/play?problemId=${problemId}`);
    };

    return (
        <main className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <section className="grid gap-6 lg:grid-cols-[1.35fr_0.95fr]">
                <div className="surface-panel overflow-hidden rounded-[32px] p-6 shadow-[0_28px_80px_rgba(34,31,26,0.12)] sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                                Maze Time Attack
                            </p>
                            <h1 className="headline mt-4 max-w-3xl text-4xl leading-[0.95] text-[var(--foreground)] sm:text-6xl">
                                문제를 열고, 시간을 깨고, 랭킹에 이름을 남기는 구조입니다.
                            </h1>
                        </div>
                        <div className="rounded-full border border-[var(--line)] bg-[rgba(255,255,255,0.54)] px-4 py-2 text-sm text-[var(--muted)]">
                            정답 검증과 타이머 판정은 모두 Nest API에서 처리됩니다.
                        </div>
                    </div>

                    <p className="mt-6 max-w-2xl text-base leading-7 text-[var(--muted)] sm:text-lg">
                        S3 정적 프론트와 Docker 백엔드 분리를 전제로 설계했습니다.
                        닉네임을 최초 등록하거나 재입장 로그인한 뒤, 각 문제를 열고 제한
                        시간 안에 정답을 제출하면 풀이 기록과 랭킹이 누적됩니다.
                    </p>

                    <div className="mt-8 grid gap-4 sm:grid-cols-3">
                        <div className="rounded-[26px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5">
                            <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                Player
                            </p>
                            <p className="stat-value mt-3 text-4xl text-[var(--foreground)]">
                                {player?.nickname ?? "Guest"}
                            </p>
                        </div>
                        <div className="rounded-[26px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5">
                            <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                Solved
                            </p>
                            <p className="stat-value mt-3 text-4xl text-[var(--foreground)]">
                                {solvedCount}/{problems.length || 3}
                            </p>
                        </div>
                        <div className="rounded-[26px] border border-[var(--line)] bg-[rgba(255,255,255,0.58)] p-5">
                            <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                Best Record
                            </p>
                            <p className="stat-value mt-3 text-4xl text-[var(--foreground)]">
                                {bestRecordMs === null ? "-" : formatElapsed(bestRecordMs)}
                            </p>
                        </div>
                    </div>

                    <div className="mt-8 grid gap-4 md:grid-cols-3">
                        <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.5)] p-5 text-sm leading-6 text-[var(--muted)]">
                            <p className="headline text-lg text-[var(--foreground)]">01. 등록/재입장</p>
                            <p className="mt-2">
                                닉네임이 처음이면 즉시 등록되고, 이미 존재하면 같은 비밀번호가
                                맞아야 세션이 다시 열립니다.
                            </p>
                        </div>
                        <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.5)] p-5 text-sm leading-6 text-[var(--muted)]">
                            <p className="headline text-lg text-[var(--foreground)]">02. 문제 풀이</p>
                            <p className="mt-2">
                                문제를 열면 서버 기준 타이머가 시작됩니다. 새로고침하거나 다시
                                입장해도 진행 중인 시도는 이어서 복구됩니다.
                            </p>
                        </div>
                        <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.5)] p-5 text-sm leading-6 text-[var(--muted)]">
                            <p className="headline text-lg text-[var(--foreground)]">03. 랭킹 집계</p>
                            <p className="mt-2">
                                문제별 성공 기록은 소요 시간 오름차순, 전체 랭킹은 해결 수와 총
                                시간 기준으로 정렬됩니다.
                            </p>
                        </div>
                    </div>
                </div>

                <aside className="surface-panel rounded-[32px] p-6 shadow-[0_28px_80px_rgba(34,31,26,0.12)] sm:p-8">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                                Session Gate
                            </p>
                            <h2 className="headline mt-3 text-3xl text-[var(--foreground)]">
                                {player ? "세션이 연결되었습니다." : "플레이어를 등록하세요."}
                            </h2>
                        </div>
                        <button
                            className="rounded-full border border-[var(--line)] bg-[rgba(255,255,255,0.66)] px-4 py-2 text-sm text-[var(--foreground)] transition hover:bg-white"
                            onClick={handleRefresh}
                            type="button"
                        >
                            새로고침
                        </button>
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

                    {player ? (
                        <div className="mt-8 space-y-4">
                            <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.56)] p-5">
                                <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                    Active Player
                                </p>
                                <p className="headline mt-3 text-3xl text-[var(--foreground)]">
                                    {player.nickname}
                                </p>
                                <p className="mt-2 text-sm text-[var(--muted)]">
                                    생성 시각 {formatTimestamp(player.createdAt)}
                                </p>
                            </div>

                            <button
                                className="w-full rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white transition hover:bg-[var(--accent-deep)] disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={isPending}
                                onClick={handleLogout}
                                type="button"
                            >
                                {isPending ? "처리 중..." : "로그아웃"}
                            </button>
                        </div>
                    ) : (
                        <form className="mt-8 space-y-4" onSubmit={handleAuthSubmit}>
                            <label className="block space-y-2">
                                <span className="text-sm text-[var(--muted)]">닉네임</span>
                                <input
                                    autoComplete="nickname"
                                    className="w-full rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.72)] px-4 py-3 text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
                                    onChange={(event) =>
                                        setAuthForm((current) => ({
                                            ...current,
                                            nickname: event.target.value,
                                        }))
                                    }
                                    placeholder="예: maze-master"
                                    required
                                    value={authForm.nickname}
                                />
                            </label>

                            <label className="block space-y-2">
                                <span className="text-sm text-[var(--muted)]">비밀번호</span>
                                <input
                                    autoComplete="current-password"
                                    className="w-full rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.72)] px-4 py-3 text-[var(--foreground)] outline-none transition focus:border-[var(--accent)]"
                                    onChange={(event) =>
                                        setAuthForm((current) => ({
                                            ...current,
                                            password: event.target.value,
                                        }))
                                    }
                                    placeholder="친구들과 공유할 간단한 비밀번호"
                                    required
                                    type="password"
                                    value={authForm.password}
                                />
                            </label>

                            <button
                                className="w-full rounded-full bg-[var(--teal)] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#132830] disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={isPending}
                                type="submit"
                            >
                                {isPending ? "접속 중..." : "등록 또는 로그인"}
                            </button>
                        </form>
                    )}

                    <div className="mt-8 rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.5)] p-5 text-sm leading-6 text-[var(--muted)]">
                        <p className="headline text-lg text-[var(--foreground)]">현재 구현 범위</p>
                        <p className="mt-2">
                            문제 선택, 정답 제출, 제한 시간 초과 처리, 문제별 기록, 전체 랭킹,
                            재입장 세션 복구까지 포함되어 있습니다.
                        </p>
                    </div>
                </aside>
            </section>

            <section className="surface-panel rounded-[32px] p-6 shadow-[0_24px_70px_rgba(34,31,26,0.1)] sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                            Problem Board
                        </p>
                        <h2 className="headline mt-3 text-3xl text-[var(--foreground)]">
                            서버 기준으로 관리되는 문제 목록
                        </h2>
                    </div>
                    <p className="text-sm text-[var(--muted)]">
                        {booting ? "데이터를 불러오는 중입니다." : "버튼을 누르면 플레이 화면으로 이동합니다."}
                    </p>
                </div>

                <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {problems.length
                        ? problems.map((problem, index) => {
                            const status = getStatusLabel(problem);
                            const buttonDisabled = !player || !problem.canOpen;

                            return (
                                <article
                                    key={problem.id}
                                    className="rounded-[28px] border border-[var(--line)] bg-[rgba(255,255,255,0.52)] p-5 shadow-[0_18px_45px_rgba(34,31,26,0.06)]"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                                                Stage {String(index + 1).padStart(2, "0")}
                                            </p>
                                            <h3 className="headline mt-3 text-2xl text-[var(--foreground)]">
                                                {problem.title}
                                            </h3>
                                        </div>
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold tracking-[0.25em] ${status.tone}`}
                                        >
                                            {status.label}
                                        </span>
                                    </div>

                                    <div className="mt-5 rounded-[24px] border border-[rgba(33,61,72,0.12)] bg-[linear-gradient(135deg,#10212a,#193645)] p-4">
                                        <img
                                            alt={`${problem.title} preview`}
                                            className="h-44 w-full rounded-[18px] border border-white/10 object-cover"
                                            src={problem.imagePath}
                                        />
                                    </div>

                                    <p className="mt-4 min-h-12 text-sm leading-6 text-[var(--muted)]">
                                        {problem.hint ?? "힌트가 준비되지 않았습니다."}
                                    </p>

                                    {problem.status === "locked" ? (
                                        <p className="mt-3 text-sm text-[var(--muted)]">
                                            오픈 예정 시각 {formatTimestamp(problem.releaseAt ?? null)}
                                        </p>
                                    ) : null}

                                    <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                                        <div className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.54)] px-4 py-3">
                                            <p className="text-[var(--muted)]">제한 시간</p>
                                            <p className="mt-2 font-medium text-[var(--foreground)]">
                                                {problem.timeLimitSeconds}s
                                            </p>
                                        </div>
                                        <div className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.54)] px-4 py-3">
                                            <p className="text-[var(--muted)]">최고 기록</p>
                                            <p className="mt-2 font-medium text-[var(--foreground)]">
                                                {formatElapsed(problem.successElapsedMs)}
                                            </p>
                                        </div>
                                        <div className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.54)] px-4 py-3">
                                            <p className="text-[var(--muted)]">오답/시간초과</p>
                                            <p className="mt-2 font-medium text-[var(--foreground)]">
                                                {problem.wrongCount}/{problem.timeoutCount}
                                            </p>
                                        </div>
                                        <div className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.54)] px-4 py-3">
                                            <p className="text-[var(--muted)]">최근 오픈</p>
                                            <p className="mt-2 font-medium text-[var(--foreground)]">
                                                {formatTimestamp(problem.lastOpenedAt)}
                                            </p>
                                        </div>
                                    </div>

                                    {problem.remainingMs !== null ? (
                                        <p className="mt-4 text-sm text-[var(--warning)]">
                                            진행 중인 시도 남은 시간 {formatDuration(problem.remainingMs)}
                                        </p>
                                    ) : null}

                                    <button
                                        className="mt-5 w-full rounded-full px-5 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-55"
                                        disabled={buttonDisabled}
                                        onClick={() => handleOpenProblem(problem.id)}
                                        style={{
                                            backgroundColor: buttonDisabled ? "rgba(34,31,26,0.1)" : "var(--accent)",
                                            color: buttonDisabled ? "var(--muted)" : "white",
                                        }}
                                        type="button"
                                    >
                                        {!player
                                            ? "로그인 후 도전 가능"
                                            : problem.status === "locked"
                                                ? "오픈 대기"
                                                : problem.solved
                                                    ? "해결 완료"
                                                    : problem.status === "in_progress"
                                                        ? "이어서 풀기"
                                                        : "문제 열기"}
                                    </button>
                                </article>
                            );
                        })
                        : Array.from({ length: 3 }).map((_, index) => (
                            <div
                                key={`placeholder-${index}`}
                                className="animate-pulse rounded-[28px] border border-[var(--line)] bg-[rgba(255,255,255,0.42)] p-5"
                            >
                                <div className="h-4 w-20 rounded-full bg-[rgba(34,31,26,0.08)]" />
                                <div className="mt-4 h-8 w-40 rounded-full bg-[rgba(34,31,26,0.08)]" />
                                <div className="mt-5 h-40 rounded-[22px] bg-[rgba(34,31,26,0.08)]" />
                                <div className="mt-5 h-4 w-full rounded-full bg-[rgba(34,31,26,0.08)]" />
                                <div className="mt-2 h-4 w-3/4 rounded-full bg-[rgba(34,31,26,0.08)]" />
                            </div>
                        ))}
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                <div className="surface-panel rounded-[32px] p-6 shadow-[0_24px_70px_rgba(34,31,26,0.1)] sm:p-8">
                    <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                        Overall Ranking
                    </p>
                    <h2 className="headline mt-3 text-3xl text-[var(--foreground)]">
                        전체 누적 순위
                    </h2>

                    <div className="mt-8 space-y-3">
                        {rankings?.overall.length ? (
                            rankings.overall.slice(0, 8).map((entry, index) => (
                                <div
                                    key={`${entry.nickname}-${index}`}
                                    className="flex items-center justify-between rounded-[22px] border border-[var(--line)] bg-[rgba(255,255,255,0.56)] px-4 py-4"
                                >
                                    <div>
                                        <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
                                            #{index + 1}
                                        </p>
                                        <p className="headline mt-2 text-2xl text-[var(--foreground)]">
                                            {entry.nickname}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm text-[var(--muted)]">해결 수</p>
                                        <p className="mt-2 text-lg font-semibold text-[var(--foreground)]">
                                            {entry.solvedCount}
                                        </p>
                                        <p className="mt-1 text-sm text-[var(--muted)]">
                                            총 {formatElapsed(entry.totalElapsedMs)}
                                        </p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="rounded-[22px] border border-[var(--line)] bg-[rgba(255,255,255,0.56)] px-4 py-6 text-sm text-[var(--muted)]">
                                아직 집계된 랭킹이 없습니다.
                            </div>
                        )}
                    </div>
                </div>

                <div className="surface-panel rounded-[32px] p-6 shadow-[0_24px_70px_rgba(34,31,26,0.1)] sm:p-8">
                    <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                        Problem Records
                    </p>
                    <h2 className="headline mt-3 text-3xl text-[var(--foreground)]">
                        문제별 성공 시간
                    </h2>

                    <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {rankings?.byProblem.length ? (
                            rankings.byProblem.map((problemRanking) => (
                                <div
                                    key={problemRanking.problemId}
                                    className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.56)] p-5"
                                >
                                    <p className="headline text-xl text-[var(--foreground)]">
                                        {problemRanking.title}
                                    </p>
                                    <div className="mt-4 space-y-3 text-sm">
                                        {problemRanking.rankings.length ? (
                                            problemRanking.rankings.slice(0, 5).map((entry, index) => (
                                                <div
                                                    key={`${problemRanking.problemId}-${entry.nickname}-${index}`}
                                                    className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.68)] px-3 py-3"
                                                >
                                                    <div className="flex items-center justify-between gap-3">
                                                        <span className="font-medium text-[var(--foreground)]">
                                                            #{index + 1} {entry.nickname}
                                                        </span>
                                                        <span className="text-[var(--accent-deep)]">
                                                            {formatElapsed(entry.elapsedMs)}
                                                        </span>
                                                    </div>
                                                    <p className="mt-2 text-xs text-[var(--muted)]">
                                                        {formatTimestamp(entry.solvedAt)}
                                                    </p>
                                                </div>
                                            ))
                                        ) : (
                                            <p className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.68)] px-3 py-4 text-[var(--muted)]">
                                                아직 성공 기록이 없습니다.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.56)] p-5 text-sm text-[var(--muted)] md:col-span-2 xl:col-span-3">
                                문제별 랭킹 데이터를 불러오지 못했습니다.
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </main>
    );
}