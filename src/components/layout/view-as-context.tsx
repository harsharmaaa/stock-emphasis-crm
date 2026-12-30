"use client";

import { createContext, useContext, type ReactNode } from "react";

const ViewAsReadOnlyContext = createContext<boolean>(false);

export function ViewAsReadOnlyProvider({
  isImpersonating,
  children,
}: {
  isImpersonating: boolean;
  children: ReactNode;
}) {
  return (
    <ViewAsReadOnlyContext.Provider value={isImpersonating}>
      {children}
    </ViewAsReadOnlyContext.Provider>
  );
}

export function useViewAsReadOnly(): boolean {
  return useContext(ViewAsReadOnlyContext);
}
