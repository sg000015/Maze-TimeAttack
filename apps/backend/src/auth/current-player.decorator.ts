import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { PlayerDocument } from '../players/schemas/player.schema';

type AuthenticatedRequest = Request & {
    player?: PlayerDocument;
};

export const CurrentPlayer = createParamDecorator(
    (_data: unknown, context: ExecutionContext) => {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        return request.player;
    },
);