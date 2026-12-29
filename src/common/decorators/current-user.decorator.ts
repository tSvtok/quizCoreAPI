import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Parameter decorator that injects the authenticated user (AuthUser)
 * set on the request by JwtStrategy.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest().user,
);
