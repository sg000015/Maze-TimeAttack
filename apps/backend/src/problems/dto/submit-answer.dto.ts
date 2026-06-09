import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class SubmitAnswerDto {
    @IsString()
    @Length(1, 200)
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    answer: string;
}