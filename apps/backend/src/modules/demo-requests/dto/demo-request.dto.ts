import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DemoRequestStatus } from '@prisma/client';

const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);
const normalizeEmail = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class CreateDemoRequestDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter your name' })
  @MaxLength(100)
  name: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter your company' })
  @MaxLength(150)
  company: string;

  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  projectCount?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  /** Honeypot: hidden from people, so only bots fill it in. Requests with it set are accepted but dropped. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;
}

export class UpdateDemoRequestStatusDto {
  @IsEnum(DemoRequestStatus)
  status: DemoRequestStatus;
}
