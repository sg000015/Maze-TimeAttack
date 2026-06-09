import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PlayersModule } from '../players/players.module';
import { Player, PlayerSchema } from '../players/schemas/player.schema';
import { Problem, ProblemSchema } from '../problems/schemas/problem.schema';
import { RankingsController } from './rankings.controller';
import { RankingsService } from './rankings.service';

@Module({
    imports: [
        PlayersModule,
        MongooseModule.forFeature([
            { name: Player.name, schema: PlayerSchema },
            { name: Problem.name, schema: ProblemSchema },
        ]),
    ],
    controllers: [RankingsController],
    providers: [RankingsService],
})
export class RankingsModule { }