"use client";

import { createContext, useContext, useCallback, type ReactNode } from "react";
import type { PermissionMatrix } from "./types";

export interface ClientPermissionContextValue {
  bypassAll: boolean;
  useRoleFallback: boolean;
  master?: PermissionMatrix;
  effective: PermissionMatrix;
}

interface PermissionContextHookValue {
  permissionContext: ClientPermissionContextValue | null;
  can: (predicate: (effective: PermissionMatrix) => boolean) => boolean;
}

const PermissionContext = createContext<ClientPermissionContextValue | null>(
  null
);

export function PermissionProvider({
  value,
  children,
}: {
  value: ClientPermissionContextValue | null;
  children: ReactNode;
}) {
  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}

/**
 * Returns `can(predicate)` for UI visibility checks.
 * Preserves full visibility when `permissionContext` is null, `bypassAll` is true (ADMIN),
 * or `useRoleFallback` is true (profile has no custom permissions allotted yet).
 */
export function usePermission(): PermissionContextHookValue {
  const ctx = useContext(PermissionContext);

  const can = useCallback(
    (predicate: (effective: PermissionMatrix) => boolean): boolean => {
      if (!ctx || ctx.bypassAll) {
        return true;
      }
      return Boolean(predicate(ctx.effective));
    },
    [ctx]
  );

  return { permissionContext: ctx, can };
}
