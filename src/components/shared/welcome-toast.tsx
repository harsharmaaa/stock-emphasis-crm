"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/src/components/ui/Toast";

export const WELCOME_TOAST_STORAGE_KEY = "se_welcome_toast";

interface WelcomeToastProps {
  name?: string | null;
}

/**
 * Displays a one-time "Welcome back, {name}!" glass toast after a fresh login redirect.
 * Clears the sessionStorage flag immediately so page refreshes or navigation never repeat it.
 */
export function WelcomeToast({ name }: WelcomeToastProps) {
  const { toast } = useToast();
  const hasShownRef = useRef(false);

  useEffect(() => {
    if (hasShownRef.current) return;

    try {
      const shouldShow = sessionStorage.getItem(WELCOME_TOAST_STORAGE_KEY);
      if (shouldShow !== "1") return;

      hasShownRef.current = true;
      sessionStorage.removeItem(WELCOME_TOAST_STORAGE_KEY);

      const displayName = name?.trim();
      toast({
        title: displayName ? `Welcome back, ${displayName}!` : "Welcome back!",
        description: "Signed in to Stock Emphasis CRM",
        tone: "info",
        duration: 4500,
      });
    } catch {
      // Ignore sessionStorage errors in restricted browser contexts
    }
  }, [name, toast]);

  return null;
}
