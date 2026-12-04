import type { BusinessUserRole } from "../models/BusinessUser.js";

export interface AuthenticatedBusinessUser {
  id: string;
  name: string;
  email: string;
  role: BusinessUserRole;
}

declare global {
  namespace Express {
    interface Locals {
      authUser?: AuthenticatedBusinessUser;
    }
  }
}

export {};
