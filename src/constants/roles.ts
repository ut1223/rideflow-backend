export const ROLES = {
  RIDER: "RIDER",
  DRIVER: "DRIVER",
  ADMIN: "ADMIN",
} as const;

export type RoleType = (typeof ROLES)[keyof typeof ROLES];
