# Express TypeScript Server

A modular Express.js server built with TypeScript featuring a clean architecture and best practices.

## Features

- ✅ TypeScript for type safety
- ✅ Modular folder structure
- ✅ Environment-based configuration
- ✅ CORS, Helmet, and security middleware
- ✅ Structured logging with Winston
- ✅ Error handling middleware
- ✅ Health check endpoints
- ✅ Request logging
- ✅ Database service placeholder

## Project Structure

```
express-server/
├── src/
│   ├── controllers/     # Route controllers
│   ├── middleware/      # Express middleware
│   ├── models/          # Data models
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── utils/           # Utility functions
│   ├── app.ts          # Express app setup
│   └── index.ts        # Entry point
├── .env.example        # Environment variables template
├── tsconfig.json       # TypeScript configuration
└── package.json        # Dependencies and scripts
```

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file based on `.env.example`:
   ```bash
   cp .env.example .env
   ```

4. Update the environment variables in `.env`

### Development

Run the development server with hot reload:

```bash
npm run dev
```

### Production

Build the TypeScript code:

```bash
npm run build
```

Run the production server:

```bash
npm start
```

## API Endpoints

### Health Check

- `GET /api/health` - Basic health check
- `GET /api/health/detailed` - Detailed health check with system metrics

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 3000 |
| NODE_ENV | Environment | development |
| DATABASE_URL | Database connection string | - |
| LOG_LEVEL | Logging level | info |
| CORS_ORIGIN | Allowed CORS origins | * |

## Adding New Features

### Adding a New Route

1. Create a new route file in `src/routes/`
2. Create a corresponding controller in `src/controllers/`
3. Create any necessary services in `src/services/`
4. Import and use the route in `src/app.ts`

### Adding Middleware

1. Create a new middleware file in `src/middleware/`
2. Import and use it in `src/app.ts`

## Error Handling

The server includes centralized error handling:

- Custom `AppError` class for operational errors
- Global error handler middleware
- Proper error logging
- Environment-specific error responses

## Logging

Winston logger is configured with:

- Console output with colors in development
- File output in production
- Structured JSON logging
- Request/response logging middleware

## Testing

Run tests:

```bash
npm test
```

## License

MIT