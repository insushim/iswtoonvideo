import { DefaultSession, DefaultUser } from 'next-auth';
import { JWT, DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      plan: string;
      credits: number;
    } & DefaultSession['user'];
    accessToken?: string;
    refreshToken?: string;
  }

  interface User extends DefaultUser {
    plan?: string;
    credits?: number;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id?: string;
    plan?: string;
    credits?: number;
    accessToken?: string;
    refreshToken?: string;
    provider?: string;
  }
}
