import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class AuthenticateDto {
    @IsString()
    @Length(2, 30)
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    nickname: string;

    @IsString()
    @Length(2, 50)
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    password: string;
}