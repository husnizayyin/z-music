import type { Payload, PayloadRequest } from 'payload';

export interface ModulePermissionRow {
  moduleSlug: string;
  canRead?: boolean | null;
  canCreate?: boolean | null;
  canUpdate?: boolean | null;
  canDelete?: boolean | null;
  canManageAll?: boolean | null;
}

export interface PopulatedRole {
  id: string | number;
  name: string;
  slug: string;
  description?: string | null;
  isSystem?: boolean | null;
  canAccessAdminPanel?: boolean | null;
  modulePermissions?: ModulePermissionRow[] | null;
}

export type PermissionAction = 'read' | 'create' | 'update' | 'delete' | 'manageAll';

export const SUPER_ADMIN_SLUG = 'super-admin';
export const CUSTOMER_SLUG = 'customer';

export function extractId(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  if (typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id;
    if (typeof id === 'number' && Number.isFinite(id)) return id;
    if (typeof id === 'string' && /^\d+$/.test(id)) return Number(id);
  }
  return null;
}

export async function resolveUserRole(
  payload: Payload,
  user: Record<string, unknown> | null | undefined
): Promise<PopulatedRole | null> {
  if (!user) return null;
  const rawRole = user.role;
  if (rawRole && typeof rawRole === 'object' && 'slug' in rawRole) {
    return rawRole as PopulatedRole;
  }
  const roleId = extractId(rawRole);
  if (!roleId) return null;
  try {
    const role = await payload.findByID({
      collection: 'roles',
      id: roleId,
      depth: 0,
      overrideAccess: true,
    });
    return role as unknown as PopulatedRole;
  } catch {
    return null;
  }
}

export function roleHasPermission(
  role: PopulatedRole | null,
  moduleSlug: string,
  action: PermissionAction
): boolean {
  if (!role) return false;
  if (role.slug === SUPER_ADMIN_SLUG) return true;

  const perms = role.modulePermissions || [];
  const entry = perms.find((p) => p.moduleSlug === moduleSlug);
  if (!entry) return false;

  switch (action) {
    case 'read':
      return Boolean(entry.canRead || entry.canManageAll);
    case 'create':
      return Boolean(entry.canCreate || entry.canManageAll);
    case 'update':
      return Boolean(entry.canUpdate || entry.canManageAll);
    case 'delete':
      return Boolean(entry.canDelete || entry.canManageAll);
    case 'manageAll':
      return Boolean(entry.canManageAll);
    default:
      return false;
  }
}

export async function reqHasPermission(
  req: PayloadRequest,
  moduleSlug: string,
  action: PermissionAction
): Promise<boolean> {
  if (!req.user) return false;
  const role = await resolveUserRole(req.payload, req.user as unknown as Record<string, unknown>);
  return roleHasPermission(role, moduleSlug, action);
}

export async function isSuperAdminReq(req: PayloadRequest): Promise<boolean> {
  if (!req.user) return false;
  const role = await resolveUserRole(req.payload, req.user as unknown as Record<string, unknown>);
  return role?.slug === SUPER_ADMIN_SLUG;
}
