declare module 'express-session' {
  interface SessionData {
    userId?: string;
  }
}

// Only for routes protected by AuthGuard or AdminGuard.
export type AuthenticatedRequest = { session: { userId: string } };
