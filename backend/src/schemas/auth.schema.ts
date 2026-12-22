import type { Request } from "express";

export interface LoginData {
  email: string;
  password: string;
}

export interface Payload {
  userId: number;
  email: string;
  username: string;
}

export interface AuthRequest extends Request {
  user?: Payload;
  rawBody?: string;
}
