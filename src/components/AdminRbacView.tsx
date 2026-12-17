import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Blocks,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { cmsApi } from '../lib/cmsApi';
import type {
  AdminRbacOverview,
  ModuleDefinition,
  ModulePermission,
  UserRole,
} from '../types/auth';

interface AdminRbacViewProps {
  onBackToStage: () => void;
  onRbacChanged: () => Promise<void>;
}

const CMS_ADMIN_URL = '/admin';

export function AdminRbacView({ onBackToStage, onRbacChanged }: AdminRbacViewProps) {
  const [tab, setTab] = useState<'roles' | 'modules' | 'users'>('roles');
  const [data, setData] = useState<AdminRbacOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Selected role editor
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [editingPerms, setEditingPerms] = useState<Record<string, ModulePermission>>({});
  const [editingAdminPanel, setEditingAdminPanel] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  // Create Role form
  const [showNewRole, setShowNewRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleSlug, setNewRoleSlug] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newRoleAdminPanel, setNewRoleAdminPanel] = useState(false);

  // Create Custom Module form
  const [newModSlug, setNewModSlug] = useState('');
  const [newModLabel, setNewModLabel] = useState('');
  const [newModCategory, setNewModCategory] =
    useState<ModuleDefinition['category']>('custom');
  const [newModDesc, setNewModDesc] = useState('');
  const [creatingMod, setCreatingMod] = useState(false);

  const loadRbac = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await cmsApi.getAdminRbac();
      setData(res);
      if (res.roles.length > 0) {
        setSelectedRoleId((prev) =>
          res.roles.some((r) => String(r.id) === prev) ? prev : String(res.roles[0].id)
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load RBAC configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRbac();
  }, [loadRbac]);

  const selectedRole: UserRole | undefined = data?.roles.find(
    (r) => String(r.id) === selectedRoleId
  );

  useEffect(() => {
    if (!selectedRole || !data) return;
    const map: Record<string, ModulePermission> = {};
    for (const mod of data.modules) {
      const existing = selectedRole.modulePermissions?.find(
        (p) => p.moduleSlug === mod.slug
      );
      map[mod.slug] = existing
        ? {
            moduleSlug: mod.slug,
            canRead: Boolean(existing.canRead),
            canCreate: Boolean(existing.canCreate),
            canUpdate: Boolean(existing.canUpdate),
            canDelete: Boolean(existing.canDelete),
            canManageAll: Boolean(existing.canManageAll),
          }
        : {
            moduleSlug: mod.slug,
            canRead: false,
            canCreate: false,
            canUpdate: false,
            canDelete: false,
            canManageAll: false,
          };
    }
    setEditingPerms(map);
    setEditingAdminPanel(Boolean(selectedRole.canAccessAdminPanel));
  }, [selectedRole, data]);

  const togglePerm = (
    moduleSlug: string,
    field: keyof Omit<ModulePermission, 'id' | 'moduleSlug'>
  ) => {
    setEditingPerms((prev) => ({
      ...prev,
      [moduleSlug]: {
        ...(prev[moduleSlug] || {
          moduleSlug,
          canRead: false,
          canCreate: false,
          canUpdate: false,
          canDelete: false,
          canManageAll: false,
        }),
        [field]: !prev[moduleSlug]?.[field],
      },
    }));
  };

  const handleSaveRole = async () => {
    if (!selectedRole) return;
    setSavingRole(true);
    setError(null);
    setNotice(null);
    try {
      const modulePermissions = Object.values(editingPerms).filter(
        (p) => p.canRead || p.canCreate || p.canUpdate || p.canDelete || p.canManageAll
      );
      await cmsApi.updateRole(selectedRole.id, {
        canAccessAdminPanel: editingAdminPanel,
        modulePermissions,
      });
      setNotice(`Saved permissions for "${selectedRole.name}".`);
      await loadRbac();
      await onRbacChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save role.');
    } finally {
      setSavingRole(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await cmsApi.createRole({
        name: newRoleName.trim(),
        slug: newRoleSlug.trim().toLowerCase(),
        description: newRoleDesc.trim(),
        canAccessAdminPanel: newRoleAdminPanel,
        modulePermissions: [
          {
            moduleSlug: 'playback',
            canRead: true,
            canCreate: true,
            canUpdate: true,
            canDelete: false,
            canManageAll: false,
          },
        ],
      });
      setNewRoleName('');
      setNewRoleSlug('');
      setNewRoleDesc('');
      setNewRoleAdminPanel(false);
      setShowNewRole(false);
      setNotice(`Created role "${res.role.name}".`);
      await loadRbac();
      setSelectedRoleId(String(res.role.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create role.');
    }
  };

  const handleDeleteRole = async (role: UserRole) => {
    setError(null);
    setNotice(null);
    try {
      await cmsApi.deleteRole(role.id);
      setNotice(`Deleted role "${role.name}".`);
      await loadRbac();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete role.');
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingMod(true);
    setError(null);
    setNotice(null);
    try {
      const res = await cmsApi.createModule({
        slug: newModSlug.trim().toLowerCase(),
        label: newModLabel.trim(),
        description: newModDesc.trim(),
        category: newModCategory,
      });
      setNewModSlug('');
      setNewModLabel('');
      setNewModDesc('');
      setNewModCategory('custom');
      setNotice(`Registered custom module "${res.module.slug}".`);
      await loadRbac();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create module.');
    } finally {
      setCreatingMod(false);
    }
  };

  const handleDeleteModule = async (mod: ModuleDefinition) => {
    setError(null);
    setNotice(null);
    try {
      await cmsApi.deleteModule(mod.id);
      setNotice(`Removed module "${mod.slug}".`);
      await loadRbac();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete module.');
    }
  };

  const handleAssignRole = async (userId: string | number, roleId: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await cmsApi.assignUserRole(userId, roleId);
      setNotice(`Assigned role "${res.user.roleName}" to user.`);
      await loadRbac();
      await onRbacChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign role.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-6 pt-28">
        <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--p-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" />
          <span>Loading RBAC console…</span>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-5 pb-28 pt-28 sm:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToStage}
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)] hover:text-[var(--p-fg)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Z Music / Backend RBAC</span>
          </button>
          <h1 className="text-[28px] font-semibold tracking-tight text-[var(--p-fg)] sm:text-[32px]">
            Role & Module Access Control
          </h1>
          <p className="mt-1 text-[14px] text-[var(--p-muted)]">
            Manage roles, register custom modules, and assign role access backed by Payload CMS.
          </p>
        </div>

        <a
          href={CMS_ADMIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-[var(--p-border)] bg-[var(--p-card)] px-4 font-mono text-[11px] text-[var(--p-fg)] transition-colors hover:border-[var(--brand-text)]/60"
        >
          <span>Open Payload CMS Admin</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-text)]" />
        </a>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[13px] text-red-500 dark:text-red-400">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--brand-text)]/40 bg-[var(--brand)]/10 px-4 py-3 font-mono text-[11.5px] text-[var(--brand-text)]">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-[var(--p-border)] pb-3">
        {(
          [
            { key: 'roles', label: `Roles (${data?.roles.length ?? 0})`, icon: Shield },
            { key: 'modules', label: `Custom Modules (${data?.modules.length ?? 0})`, icon: Blocks },
            { key: 'users', label: `Assign Roles (${data?.users.length ?? 0})`, icon: Users },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 font-mono text-[11px] transition-colors ${
                active
                  ? 'border-[var(--brand-text)]/50 bg-[var(--p-fg)] text-[var(--p-bg)]'
                  : 'border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-muted)] hover:text-[var(--p-fg)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Roles & Module Permission Matrix */}
      {tab === 'roles' && data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--p-muted)]">
                Defined Roles
              </span>
              <button
                type="button"
                onClick={() => setShowNewRole((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--p-border)] px-3 py-1 font-mono text-[10.5px] text-[var(--brand-text)] hover:border-[var(--brand-text)]"
              >
                <Plus className="h-3 w-3" />
                <span>New role</span>
              </button>
            </div>

            {showNewRole && (
              <form
                onSubmit={handleCreateRole}
                className="space-y-2.5 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4"
              >
                <input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => {
                    setNewRoleName(e.target.value);
                    if (!newRoleSlug) {
                      setNewRoleSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/(^-|-$)/g, '')
                      );
                    }
                  }}
                  placeholder="Role name (e.g. Moderator)"
                  className="h-9 w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={newRoleSlug}
                  onChange={(e) => setNewRoleSlug(e.target.value)}
                  placeholder="slug (e.g. moderator)"
                  className="h-9 w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 font-mono text-[12px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
                <input
                  type="text"
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Description"
                  className="h-9 w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[12.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                />
                <label className="flex items-center gap-2 font-mono text-[11px] text-[var(--p-muted)]">
                  <input
                    type="checkbox"
                    checked={newRoleAdminPanel}
                    onChange={(e) => setNewRoleAdminPanel(e.target.checked)}
                  />
                  <span>Allow Payload /admin login</span>
                </label>
                <button
                  type="submit"
                  className="h-9 w-full rounded-full bg-[var(--p-fg)] font-mono text-[11px] font-medium text-[var(--p-bg)]"
                >
                  Create role
                </button>
              </form>
            )}

            <div className="space-y-2">
              {data.roles.map((r) => {
                const active = String(r.id) === selectedRoleId;
                return (
                  <div
                    key={String(r.id)}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 transition-colors ${
                      active
                        ? 'border-[var(--brand-text)]/60 bg-[var(--p-surface)]'
                        : 'border-[var(--p-border)] bg-[var(--p-card)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRoleId(String(r.id))}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-[14px] font-semibold text-[var(--p-fg)]">{r.name}</p>
                      <p className="font-mono text-[10.5px] text-[var(--p-muted)]">
                        {r.slug} · {r.modulePermissions?.length ?? 0} modules
                      </p>
                    </button>
                    {!r.isSystem && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteRole(r)}
                        aria-label={`Delete role ${r.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Module Matrix for selected role */}
          <div className="lg:col-span-8">
            {selectedRole && (
              <div className="rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--p-border)] pb-4">
                  <div>
                    <h2 className="text-[18px] font-semibold text-[var(--p-fg)]">
                      {selectedRole.name}{' '}
                      <span className="font-mono text-[11px] font-normal text-[var(--p-muted)]">
                        ({selectedRole.slug})
                      </span>
                    </h2>
                    {selectedRole.description && (
                      <p className="mt-0.5 text-[13px] text-[var(--p-muted)]">
                        {selectedRole.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={savingRole || selectedRole.slug === 'super-admin'}
                    onClick={() => void handleSaveRole()}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-[var(--p-fg)] px-4 font-mono text-[11px] font-medium text-[var(--p-bg)] disabled:opacity-40"
                  >
                    {savingRole && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save permissions</span>
                  </button>
                </div>

                <label className="mt-4 flex items-center gap-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 py-2.5 font-mono text-[11px] text-[var(--p-fg)]">
                  <input
                    type="checkbox"
                    disabled={selectedRole.slug === 'super-admin'}
                    checked={editingAdminPanel}
                    onChange={(e) => setEditingAdminPanel(e.target.checked)}
                  />
                  <span>Can access Payload CMS Admin Panel (/admin)</span>
                </label>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-[var(--p-border)] font-mono text-[10px] uppercase tracking-wider text-[var(--p-muted)]">
                        <th className="py-2.5 pr-3">Module</th>
                        <th className="px-2 py-2.5 text-center">Read</th>
                        <th className="px-2 py-2.5 text-center">Create</th>
                        <th className="px-2 py-2.5 text-center">Update</th>
                        <th className="px-2 py-2.5 text-center">Delete</th>
                        <th className="px-2 py-2.5 text-center">Manage All</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--p-border)]">
                      {data.modules.map((mod) => {
                        const row = editingPerms[mod.slug];
                        const locked = selectedRole.slug === 'super-admin';
                        return (
                          <tr key={String(mod.id)} className="text-[13px]">
                            <td className="py-3 pr-3">
                              <p className="font-medium text-[var(--p-fg)]">{mod.label}</p>
                              <p className="font-mono text-[10.5px] text-[var(--p-muted)]">
                                {mod.slug} · {mod.category}
                              </p>
                            </td>
                            {(
                              ['canRead', 'canCreate', 'canUpdate', 'canDelete', 'canManageAll'] as const
                            ).map((field) => (
                              <td key={field} className="px-2 py-3 text-center">
                                <input
                                  type="checkbox"
                                  disabled={locked}
                                  checked={locked ? true : Boolean(row?.[field])}
                                  onChange={() => togglePerm(mod.slug, field)}
                                  className="h-4 w-4 accent-[#adfa1d]"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Custom Modules Registry */}
      {tab === 'modules' && data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateModule}
            className="space-y-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-5 lg:col-span-4"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--brand-text)]">
              Register Custom Module
            </p>
            <input
              type="text"
              required
              value={newModLabel}
              onChange={(e) => {
                setNewModLabel(e.target.value);
                if (!newModSlug) {
                  setNewModSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '_')
                      .replace(/(^_|_$)/g, '')
                  );
                }
              }}
              placeholder="Module label (e.g. Live Lyrics Editor)"
              className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
            />
            <input
              type="text"
              required
              value={newModSlug}
              onChange={(e) => setNewModSlug(e.target.value)}
              placeholder="module_slug"
              className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 font-mono text-[12px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
            />
            <select
              value={newModCategory}
              onChange={(e) =>
                setNewModCategory(e.target.value as ModuleDefinition['category'])
              }
              className="h-10 w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 text-[13px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
            >
              <option value="custom">Custom</option>
              <option value="core">Core</option>
              <option value="playback">Playback</option>
              <option value="social">Social</option>
              <option value="administration">Administration</option>
            </select>
            <textarea
              rows={2}
              value={newModDesc}
              onChange={(e) => setNewModDesc(e.target.value)}
              placeholder="What does this module control?"
              className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] p-3 text-[13px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingMod}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[var(--p-fg)] font-mono text-[11px] font-medium text-[var(--p-bg)]"
            >
              {creatingMod && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Add module</span>
            </button>
          </form>

          <div className="space-y-2.5 lg:col-span-8">
            {data.modules.map((mod) => (
              <div
                key={String(mod.id)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)] p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[14.5px] font-semibold text-[var(--p-fg)]">
                      {mod.label}
                    </p>
                    <span className="rounded-full bg-[var(--p-surface)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--p-muted)]">
                      {mod.category}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--brand-text)]">{mod.slug}</p>
                  {mod.description && (
                    <p className="mt-0.5 text-[12.5px] text-[var(--p-muted)]">
                      {mod.description}
                    </p>
                  )}
                </div>

                {!mod.isSystem && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteModule(mod)}
                    aria-label={`Delete module ${mod.slug}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--p-muted)] hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Assign Roles to Users */}
      {tab === 'users' && data && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--p-border)] bg-[var(--p-card)]">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[var(--p-border)] font-mono text-[10.5px] uppercase tracking-wider text-[var(--p-muted)]">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--p-border)]">
              {data.users.map((u) => (
                <tr key={String(u.id)} className="text-[13.5px]">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[var(--p-fg)]">{u.fullName}</p>
                    <p className="font-mono text-[11px] text-[var(--p-muted)]">@{u.username}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[11.5px] text-[var(--p-muted)]">
                    <p>{u.email}</p>
                    <p>{u.phone}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    {u.roleSlug === 'super-admin' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-text)]/50 bg-[var(--brand)]/15 px-3 py-1 font-mono text-[11px] text-[var(--brand-text)]">
                        <Shield className="h-3 w-3" />
                        Super Admin (Sole Owner)
                      </span>
                    ) : (
                      <select
                        value={String(u.roleId ?? '')}
                        onChange={(e) => void handleAssignRole(u.id, e.target.value)}
                        aria-label={`Assign role for ${u.username}`}
                        className="h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3 font-mono text-[11.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none"
                      >
                        {data.roles
                          .filter((r) => r.slug !== 'super-admin')
                          .map((r) => (
                            <option key={String(r.id)} value={String(r.id)}>
                              {r.name}
                            </option>
                          ))}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
