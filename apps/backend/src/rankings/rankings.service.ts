import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Player } from '../players/schemas/player.schema';
import { Problem } from '../problems/schemas/problem.schema';

@Injectable()
export class RankingsService {
    constructor(
        @InjectModel(Player.name)
        private readonly playerModel: Model<Player>,
        @InjectModel(Problem.name)
        private readonly problemModel: Model<Problem>,
    ) { }

    async getRankings() {
        const [players, problems] = await Promise.all([
            this.playerModel.find().lean().exec(),
            this.problemModel.find({ isActive: true }).sort({ _id: 1 }).lean().exec(),
        ]);

        const overall = players
            .map((player) => {
                const solvedEntries = player.progress.filter(
                    (entry) => entry.solved && typeof entry.successElapsedMs === 'number',
                );
                const totalElapsedMs = solvedEntries.reduce(
                    (sum, entry) => sum + (entry.successElapsedMs ?? 0),
                    0,
                );

                return {
                    nickname: player._id,
                    solvedCount: solvedEntries.length,
                    totalElapsedMs,
                };
            })
            .sort(
                (left, right) =>
                    right.solvedCount - left.solvedCount ||
                    left.totalElapsedMs - right.totalElapsedMs ||
                    left.nickname.localeCompare(right.nickname, 'ko'),
            );

        const byProblem = problems.map((problem) => ({
            problemId: problem._id,
            rankings: players
                .flatMap((player) => {
                    const entry = player.progress.find(
                        (progress) =>
                            progress.problemId === problem._id &&
                            progress.solved &&
                            typeof progress.successElapsedMs === 'number',
                    );

                    if (!entry || entry.successElapsedMs === null) {
                        return [];
                    }

                    return [
                        {
                            elapsedMs: entry.successElapsedMs,
                            nickname: player._id,
                            solvedAt: entry.solvedAt
                                ? new Date(entry.solvedAt).toISOString()
                                : null,
                        },
                    ];
                })
                .sort(
                    (left, right) =>
                        left.elapsedMs - right.elapsedMs ||
                        (left.solvedAt ?? '').localeCompare(right.solvedAt ?? '') ||
                        left.nickname.localeCompare(right.nickname, 'ko'),
                ),
            title: problem.title,
        }));

        return {
            byProblem,
            overall,
        };
    }
}