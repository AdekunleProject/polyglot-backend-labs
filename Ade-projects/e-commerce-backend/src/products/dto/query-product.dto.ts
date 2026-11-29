import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsMongoId,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';

import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';

export class QueryProductDto extends PaginationQueryDto {
  @IsOptional()
  @IsMongoId()
  category?: string;

  @IsOptional()
  @IsMongoId()
  brand?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => (obj[key] === undefined ? undefined : obj[key] === true || obj[key] === 'true'))
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => (obj[key] === undefined ? undefined : obj[key] === true || obj[key] === 'true'))
  @IsBoolean()
  blackFriday?: boolean;
}
