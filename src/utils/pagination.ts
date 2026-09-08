import { PaginationMeta } from "./response";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

export function parsePagination(query: Record<string, unknown>): ParsedPagination {
  let page = parseInt(String(query.page ?? DEFAULT_PAGE), 10);
  let limit = parseInt(String(query.limit ?? DEFAULT_LIMIT), 10);

  if (!Number.isFinite(page) || page < 1) page = DEFAULT_PAGE;
  if (!Number.isFinite(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  };
}

export function parseSort(
  query: Record<string, unknown>,
  allowedFields: string[],
  defaultField: string
): { sortBy: string; sortOrder: "asc" | "desc" } {
  const requestedField = typeof query.sortBy === "string" ? query.sortBy : defaultField;
  const sortBy = allowedFields.includes(requestedField) ? requestedField : defaultField;
  const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";
  return { sortBy, sortOrder };
}
