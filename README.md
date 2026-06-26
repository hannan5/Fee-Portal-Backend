# School Dashboard Backend

Backend API for a school management portal, built with [NestJS](https://nestjs.com/) and TypeScript.

The service uses PostgreSQL via TypeORM, JWT-based authentication, environment-driven
configuration through `@nestjs/config`, request validation with `class-validator`, and
scheduled jobs via `@nestjs/schedule`.

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file based on `.env.example` and fill in your values.

3. Run the development server:

   ```bash
   npm run start:dev
   ```

The API is served under the `api/v1` global prefix.
