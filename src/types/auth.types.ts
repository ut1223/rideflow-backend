import { RoleType } from "../constants/roles";

export interface AccessTokenPayload {
  userId: string;
  role: RoleType;
}

export interface RefreshTokenPayload {
  userId: string;
}

export interface AuthenticatedUser {
  userId: string;
  role: RoleType;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
