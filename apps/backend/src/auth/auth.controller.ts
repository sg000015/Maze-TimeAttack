import {
    Body,
    Controller,
    Get,
    Post,
    UseGuards,
} from '@nestjs/common';
import { CurrentPlayer } from './current-player.decorator';
import { AuthenticateDto } from './dto/authenticate.dto';
import { SessionGuard } from './session.guard';
import { AuthService } from './auth.service';
import type { PlayerDocument } from '../players/schemas/player.schema';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @Post('session')
    createSession(@Body() dto: AuthenticateDto) {
        return this.authService.authenticate(dto);
    }

    @UseGuards(SessionGuard)
    @Get('me')
    getMe(@CurrentPlayer() player: PlayerDocument) {
        return this.authService.getSessionProfile(player);
    }

    @UseGuards(SessionGuard)
    @Post('logout')
    logout(@CurrentPlayer() player: PlayerDocument) {
        return this.authService.logout(player);
    }
}