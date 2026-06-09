import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    UseGuards,
} from '@nestjs/common';
import { CurrentPlayer } from '../auth/current-player.decorator';
import { SessionGuard } from '../auth/session.guard';
import type { PlayerDocument } from '../players/schemas/player.schema';
import { SubmitAnswerDto } from './dto/submit-answer.dto';
import { ProblemsService } from './problems.service';

@UseGuards(SessionGuard)
@Controller('problems')
export class ProblemsController {
    constructor(private readonly problemsService: ProblemsService) { }

    @Get()
    list(@CurrentPlayer() player: PlayerDocument) {
        return this.problemsService.listForPlayer(player);
    }

    @Post(':problemId/open')
    open(
        @CurrentPlayer() player: PlayerDocument,
        @Param('problemId') problemId: string,
    ) {
        return this.problemsService.openProblem(player, problemId);
    }

    @Post(':problemId/submit')
    submit(
        @CurrentPlayer() player: PlayerDocument,
        @Param('problemId') problemId: string,
        @Body() dto: SubmitAnswerDto,
    ) {
        return this.problemsService.submitAnswer(player, problemId, dto.answer);
    }

    @Post(':problemId/timeout')
    timeout(
        @CurrentPlayer() player: PlayerDocument,
        @Param('problemId') problemId: string,
    ) {
        return this.problemsService.markTimeout(player, problemId);
    }
}