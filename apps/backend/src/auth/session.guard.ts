import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import { Player, PlayerDocument } from '../players/schemas/player.schema';

type AuthenticatedRequest = Request & {
    player?: PlayerDocument;
};

@Injectable()
export class SessionGuard implements CanActivate {
    constructor(
        @InjectModel(Player.name)
        private readonly playerModel: Model<Player>,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const authorization = request.headers.authorization;

        if (!authorization?.startsWith('Bearer ')) {
            throw new UnauthorizedException('세션 토큰이 없습니다.');
        }

        const sessionToken = authorization.slice(7).trim();
        if (!sessionToken) {
            throw new UnauthorizedException('세션 토큰이 비어 있습니다.');
        }

        const player = await this.playerModel
            .findOne({ sessionToken })
            .exec();

        if (!player) {
            throw new UnauthorizedException('세션이 만료되었거나 유효하지 않습니다.');
        }

        request.player = player;
        return true;
    }
}