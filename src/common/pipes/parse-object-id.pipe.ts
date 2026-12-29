import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/**
 * Validate that a route parameter is a MongoDB ObjectId (24 hex chars).
 * @throws BadRequestException (400) when the id is malformed
 */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[a-f\d]{24}$/i.test(value)) {
      throw new BadRequestException('Invalid id');
    }
    return value;
  }
}
