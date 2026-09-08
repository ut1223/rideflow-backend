import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { hashPassword, comparePassword } from "../utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { RegisterInput, LoginInput } from "../validators/auth.validator";
import { ROLES } from "../constants/roles";

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

function buildTokens(userId: string, role: string) {
  const accessToken = signAccessToken({ userId, role: role as never });
  const refreshToken = signRefreshToken({ userId });
  return { accessToken, refreshToken };
}

export async function register(input: RegisterInput) {
  const existingEmail = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingEmail) {
    throw new AppError("Email is already registered", 409, "EMAIL_TAKEN");
  }

  const existingPhone = await prisma.user.findUnique({ where: { phone: input.phone } });
  if (existingPhone) {
    throw new AppError("Phone number is already registered", 409, "PHONE_TAKEN");
  }

  const role = input.role ?? ROLES.RIDER;
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role,
    },
    select: PUBLIC_USER_SELECT,
  });

  const tokens = buildTokens(user.id, user.role);
  return { user, ...tokens };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const isPasswordValid = await comparePassword(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  if (user.status !== "ACTIVE") {
    throw new AppError("Account is not active", 403, "ACCOUNT_INACTIVE");
  }

  const tokens = buildTokens(user.id, user.role);
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return { user: publicUser, ...tokens };
}

export async function refresh(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError("Invalid or expired refresh token", 401, "INVALID_REFRESH_TOKEN");
  }

  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user) {
    throw new AppError("User no longer exists", 401, "USER_NOT_FOUND");
  }

  if (user.status !== "ACTIVE") {
    throw new AppError("Account is not active", 403, "ACCOUNT_INACTIVE");
  }

  return buildTokens(user.id, user.role);
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new AppError("User not found", 404, "USER_NOT_FOUND");
  }

  return user;
}
