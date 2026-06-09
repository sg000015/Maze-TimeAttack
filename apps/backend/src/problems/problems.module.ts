import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { PlayersModule } from '../players/players.module';
import { Player, PlayerSchema } from '../players/schemas/player.schema';
import { Problem, ProblemSchema } from './schemas/problem.schema';
import { ProblemsController } from './problems.controller';
import { ProblemsService } from './problems.service';

@Module({
    imports: [
        AuthModule,
        PlayersModule,
        MongooseModule.forFeature([
            { name: Problem.name, schema: ProblemSchema },
            { name: Player.name, schema: PlayerSchema },
        ]),
    ],
    controllers: [ProblemsController],
    providers: [ProblemsService],
    exports: [ProblemsService],
})
export class ProblemsModule { }