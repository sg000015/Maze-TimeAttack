import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
    Player,
    PlayerDocument,
    ProblemProgress,
} from '../players/schemas/player.schema';
import { Problem } from './schemas/problem.schema';
import { seededProblems } from './problem.seed';
import { normalizeAnswer } from './problem.utils';

@Injectable()
export class ProblemsService implements OnModuleInit {
    constructor(
        @InjectModel(Problem.name)
        private readonly problemModel: Model<Problem>,
        @InjectModel(Player.name)
        private readonly playerModel: Model<Player>,
    ) { }

    async onModuleInit() {
        await Promise.all(
            seededProblems.map((problem) =>
                this.problemModel
                    .updateOne({ _id: problem._id }, { $set: problem }, { upsert: true })
                    .exec(),
            ),
        );
    }

    async listForPlayer(player: PlayerDocument) {
        const problems = await this.problemModel.find({ isActive: true }).sort({ _id: 1 }).exec();
        const now = new Date();
        let didMutate = false;
        const problemMap = new Map(problems.map((problem) => [problem._id, problem]));

        for (const progress of player.progress) {
            const problem = problemMap.get(progress.problemId);
            if (problem && this.applyExpiredAttempt(problem, progress, now)) {
                didMutate = true;
            }
        }

        if (didMutate) {
            player.markModified('progress');
            await player.save();
        }

        return {
            problems: problems.map((problem) =>
                this.toProblemSummary(problem, this.findProgress(player, problem._id), now),
            ),
        };
    }

    async openProblem(player: PlayerDocument, problemId: string) {
        const now = new Date();
        const problem = await this.requireAvailableProblem(problemId, now);
        const progress = this.ensureProgress(player, problemId);
        const expiredPreviousAttempt = this.applyExpiredAttempt(problem, progress, now);

        if (progress.solved) {
            throw new ConflictException('이미 해결한 문제입니다.');
        }

        if (progress.activeAttemptStartedAt) {
            return {
                expiredPreviousAttempt,
                resumed: true,
                problem: this.toActiveProblem(
                    problem,
                    progress,
                    progress.activeAttemptStartedAt,
                ),
            };
        }

        progress.lastOpenedAt = now;
        progress.activeAttemptStartedAt = now;
        progress.openedCount += 1;
        player.markModified('progress');
        await player.save();

        return {
            expiredPreviousAttempt,
            resumed: false,
            problem: this.toActiveProblem(problem, progress, now),
        };
    }

    async submitAnswer(
        player: PlayerDocument,
        problemId: string,
        answer: string,
    ) {
        const now = new Date();
        const problem = await this.requireAvailableProblem(problemId, now);
        const progress = this.findProgress(player, problemId);

        if (!progress) {
            throw new BadRequestException('먼저 문제를 오픈해야 합니다.');
        }

        if (progress.solved) {
            throw new ConflictException('이미 해결한 문제입니다.');
        }

        if (this.applyExpiredAttempt(problem, progress, now)) {
            player.markModified('progress');
            await player.save();

            return {
                correct: false,
                elapsedMs: problem.timeLimitSeconds * 1000,
                message: '시간이 초과되었습니다.',
                result: 'timed_out',
            };
        }

        if (!progress.activeAttemptStartedAt) {
            throw new BadRequestException('현재 진행 중인 풀이가 없습니다.');
        }

        const elapsedMs = Math.max(
            0,
            now.getTime() - progress.activeAttemptStartedAt.getTime(),
        );
        const isCorrect = problem.answers.some(
            (candidate) => normalizeAnswer(candidate) === normalizeAnswer(answer),
        );

        progress.activeAttemptStartedAt = null;

        if (isCorrect) {
            progress.solved = true;
            progress.solvedAt = now;
            progress.successElapsedMs = elapsedMs;
        } else {
            progress.wrongCount += 1;
        }

        player.markModified('progress');
        await player.save();

        return {
            correct: isCorrect,
            elapsedMs,
            message: isCorrect ? '정답입니다.' : '오답입니다.',
            result: isCorrect ? 'correct' : 'incorrect',
        };
    }

    async markTimeout(player: PlayerDocument, problemId: string) {
        const now = new Date();
        const problem = await this.requireAvailableProblem(problemId, now);
        const progress = this.findProgress(player, problemId);

        if (!progress?.activeAttemptStartedAt) {
            return {
                correct: false,
                message: '진행 중인 풀이가 없습니다.',
                result: 'already_closed',
            };
        }

        if (this.applyExpiredAttempt(problem, progress, now)) {
            player.markModified('progress');
            await player.save();

            return {
                correct: false,
                elapsedMs: problem.timeLimitSeconds * 1000,
                message: '시간이 초과되었습니다.',
                result: 'timed_out',
            };
        }

        return {
            correct: false,
            message: '아직 시간이 남아 있습니다.',
            remainingMs:
                problem.timeLimitSeconds * 1000 -
                (now.getTime() - progress.activeAttemptStartedAt.getTime()),
            result: 'still_open',
        };
    }

    private async requireAvailableProblem(problemId: string, now: Date) {
        const problem = await this.problemModel
            .findOne({ _id: problemId, isActive: true })
            .exec();

        if (!problem) {
            throw new NotFoundException('문제를 찾을 수 없습니다.');
        }

        if (problem.releaseAt && problem.releaseAt.getTime() > now.getTime()) {
            throw new ForbiddenException('아직 오픈되지 않은 문제입니다.');
        }

        return problem;
    }

    private ensureProgress(player: PlayerDocument, problemId: string) {
        const existing = this.findProgress(player, problemId);
        if (existing) {
            return existing;
        }

        const progress: ProblemProgress = {
            activeAttemptStartedAt: null,
            lastOpenedAt: null,
            openedCount: 0,
            problemId,
            solved: false,
            solvedAt: null,
            successElapsedMs: null,
            timeoutCount: 0,
            wrongCount: 0,
        };

        player.progress.push(progress);
        player.markModified('progress');
        return player.progress[player.progress.length - 1] as ProblemProgress;
    }

    private findProgress(player: PlayerDocument, problemId: string) {
        return player.progress.find((entry) => entry.problemId === problemId);
    }

    private applyExpiredAttempt(
        problem: Problem,
        progress: ProblemProgress,
        now: Date,
    ) {
        if (!progress.activeAttemptStartedAt || progress.solved) {
            return false;
        }

        const elapsedMs =
            now.getTime() - new Date(progress.activeAttemptStartedAt).getTime();
        if (elapsedMs < problem.timeLimitSeconds * 1000) {
            return false;
        }

        progress.activeAttemptStartedAt = null;
        progress.timeoutCount += 1;
        return true;
    }

    private toProblemSummary(
        problem: Problem,
        progress: ProblemProgress | undefined,
        now: Date,
    ) {
        const isLocked =
            problem.releaseAt !== null && problem.releaseAt.getTime() > now.getTime();
        const remainingMs = progress?.activeAttemptStartedAt
            ? Math.max(
                0,
                problem.timeLimitSeconds * 1000 -
                (now.getTime() - progress.activeAttemptStartedAt.getTime()),
            )
            : null;

        return {
            canOpen: !progress?.solved && !isLocked,
            hint: problem.hint,
            id: problem._id,
            imagePath: problem.imagePath,
            lastOpenedAt: progress?.lastOpenedAt?.toISOString() ?? null,
            openedCount: progress?.openedCount ?? 0,
            remainingMs,
            releaseAt: problem.releaseAt?.toISOString() ?? null,
            solved: progress?.solved ?? false,
            solvedAt: progress?.solvedAt?.toISOString() ?? null,
            status: isLocked
                ? 'locked'
                : progress?.solved
                    ? 'solved'
                    : progress?.activeAttemptStartedAt
                        ? 'in_progress'
                        : 'idle',
            successElapsedMs: progress?.successElapsedMs ?? null,
            timeLimitSeconds: problem.timeLimitSeconds,
            timeoutCount: progress?.timeoutCount ?? 0,
            title: problem.title,
            wrongCount: progress?.wrongCount ?? 0,
        };
    }

    private toActiveProblem(problem: Problem, progress: ProblemProgress, now: Date) {
        const expiresAt = new Date(now.getTime() + problem.timeLimitSeconds * 1000);

        return {
            attempt: {
                attemptNumber: progress.openedCount,
                expiresAt: expiresAt.toISOString(),
                startedAt: now.toISOString(),
            },
            hint: problem.hint,
            id: problem._id,
            imagePath: problem.imagePath,
            title: problem.title,
            timeLimitSeconds: problem.timeLimitSeconds,
        };
    }
}