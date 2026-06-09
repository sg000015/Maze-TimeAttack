import { Suspense } from "react";
import { PlayClient } from "@/components/play-client";

function PlayFallback() {
    return (
        <main className="flex min-h-screen items-center justify-center px-4 py-10">
            <div className="surface-panel w-full max-w-xl rounded-[28px] p-10 text-center shadow-[0_24px_60px_rgba(34,31,26,0.12)]">
                <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
                    Maze Time Attack
                </p>
                <h1 className="headline mt-4 text-4xl text-[var(--foreground)]">
                    문제를 불러오는 중입니다.
                </h1>
            </div>
        </main>
    );
}

export default function PlayPage() {
    return (
        <Suspense fallback={<PlayFallback />}>
            <PlayClient />
        </Suspense>
    );
}