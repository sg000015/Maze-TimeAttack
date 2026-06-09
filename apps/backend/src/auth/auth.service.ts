import {
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { AuthenticateDto } from './dto/authenticate.dto';
import { Player, PlayerDocument } from '../players/schemas/player.schema';

@Injectable()
export class AuthService {
    constructor(
        @InjectModel(Player.name)
        private readonly playerModel: Model<Player>,
    ) { }

    async authenticate({ nickname, password }: AuthenticateDto) {
        const sanitizedNickname = nickname.trim();
        const sanitizedPassword = password.trim();
        let player = await this.playerModel.findById(sanitizedNickname).exec();
        const isNew = !player;

        if (!player) {
            player = new this.playerModel({
                _id: sanitizedNickname,
                password: sanitizedPassword,
                progress: [],
                sessionToken: randomUUID(),
            });
        } else if (player.password !== sanitizedPassword) {
            throw new UnauthorizedException('비밀번호가 일치하지 않습니다.');
        } else {
            player.sessionToken = randomUUID();
        }

        await player.save();

        return {
            isNew,
            token: player.sessionToken,
            player: this.toProfile(player),
        };
    }

    getSessionProfile(player: PlayerDocument) {
        return this.toProfile(player);
    }

    async logout(player: PlayerDocument) {
        player.sessionToken = null;
        await player.save();

        return { success: true };
    }

    private toProfile(player: PlayerDocument) {
        const solvedCount = player.progress.filter((entry) => entry.solved).length;

        return {
            nickname: player._id,
            createdAt: player.createdAt?.toISOString() ?? null,
            solvedCount,
        };
    }
}