import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route as publicly accessible, bypassing the globally-registered
 * `JwtAuthGuard`. Use sparingly — only for endpoints that must work without a
 * token, such as login and signup.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
