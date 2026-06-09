export function formatDuration(value: number | null | undefined) {
    if (value === null || value === undefined) {
        return "-";
    }

    const totalSeconds = Math.max(0, Math.ceil(value / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (minutes === 0) {
        return `${seconds}s`;
    }

    return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

export function formatElapsed(value: number | null | undefined) {
    if (value === null || value === undefined) {
        return "미기록";
    }

    const seconds = value / 1000;
    const formatted = seconds >= 60 ? seconds.toFixed(0) : seconds.toFixed(1);
    return `${formatted}s`;
}

export function formatTimestamp(value: string | null | undefined) {
    if (!value) {
        return "기록 없음";
    }

    return new Intl.DateTimeFormat("ko-KR", {
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        month: "2-digit",
    }).format(new Date(value));
}