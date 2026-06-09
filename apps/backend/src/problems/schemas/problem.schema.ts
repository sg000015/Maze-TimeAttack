import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProblemDocument = HydratedDocument<Problem>;

@Schema({ collection: 'problems', timestamps: true, versionKey: false })
export class Problem {
    @Prop({ required: true, trim: true })
    _id: string;

    @Prop({ required: true, trim: true })
    title: string;

    @Prop({ required: true, trim: true })
    imagePath: string;

    @Prop({ type: [String], required: true })
    answers: string[];

    @Prop({ required: true, min: 1 })
    timeLimitSeconds: number;

    @Prop({ default: null })
    hint: string | null;

    @Prop({ default: true })
    isActive: boolean;

    @Prop({ type: Date, default: null })
    releaseAt: Date | null;

    createdAt?: Date;
    updatedAt?: Date;
}

export const ProblemSchema = SchemaFactory.createForClass(Problem);