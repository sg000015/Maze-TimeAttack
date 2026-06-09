import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PlayerDocument = HydratedDocument<Player>;

@Schema({ _id: false, versionKey: false })
export class ProblemProgress {
    @Prop({ required: true, trim: true })
    problemId: string;

    @Prop({ type: Date, default: null })
    lastOpenedAt: Date | null;

    @Prop({ type: Date, default: null })
    activeAttemptStartedAt: Date | null;

    @Prop({ default: false })
    solved: boolean;

    @Prop({ type: Date, default: null })
    solvedAt: Date | null;

    @Prop({ type: Number, default: null })
    successElapsedMs: number | null;

    @Prop({ default: 0 })
    openedCount: number;

    @Prop({ default: 0 })
    wrongCount: number;

    @Prop({ default: 0 })
    timeoutCount: number;
}

export const ProblemProgressSchema = SchemaFactory.createForClass(ProblemProgress);

@Schema({ collection: 'players', timestamps: true, versionKey: false })
export class Player {
    @Prop({ required: true, trim: true })
    _id: string;

    @Prop({ required: true })
    password: string;

    @Prop({ default: null, index: true })
    sessionToken: string | null;

    @Prop({ type: [ProblemProgressSchema], default: [] })
    progress: ProblemProgress[];

    createdAt?: Date;
    updatedAt?: Date;
}

export const PlayerSchema = SchemaFactory.createForClass(Player);