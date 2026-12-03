"use client";

import { useState } from "react";
import { signIn, getSession } from "next-auth/react";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { BrandLogo } from "@/src/components/shared/brand-logo";
import { WELCOME_TOAST_STORAGE_KEY } from "@/src/components/shared/welcome-toast";
import { Button } from "@/src/components/ui/Button";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    if (!password) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await signIn("credentials", {
        email: trimmedEmail,
        password,
        redirect: false,
      });

      if (!res || res.error || !res.ok) {
        if (res?.error === "CredentialsSignin") {
          setErrorMessage(
            "Invalid email or password. Please verify your credentials and try again."
          );
        } else {
          setErrorMessage(
            "Authentication failed. Please verify your account is active and try again."
          );
        }
        setIsLoading(false);
        return;
      }

      // Successful authentication
      setIsRedirecting(true);

      // Fetch active session to retrieve user's database role
      let userRole: string | undefined;

      try {
        const sessionRes = await fetch("/api/auth/session", {
          headers: { "Cache-Control": "no-cache" },
        });
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          userRole = sessionData?.user?.role;
        }
      } catch {
        // Fallback to getSession
        const session = await getSession();
        userRole = (session?.user as { role?: string })?.role;
      }

      if (!userRole) {
        // Brief retry if session endpoint took a moment to register cookie
        await new Promise((resolve) => setTimeout(resolve, 250));
        const retrySession = await getSession();
        userRole = (retrySession?.user as { role?: string })?.role;
      }

      // Determine redirect destination strictly by database role
      let targetPath = "/employee";
      if (userRole === "ADMIN") {
        targetPath = "/admin";
      } else if (userRole === "MANAGER") {
        targetPath = "/manager";
      } else if (userRole === "EMPLOYEE") {
        targetPath = "/employee";
      }

      // Flag one-time welcome toast for the destination portal shell
      try {
        sessionStorage.setItem(WELCOME_TOAST_STORAGE_KEY, "1");
      } catch {
        // Ignore sessionStorage errors in restricted contexts
      }

      // Perform clean navigation to destination with authenticated session cookie
      window.location.assign(targetPath);
    } catch (err) {
      console.error("Sign in exception:", err);
      setErrorMessage(
        "An unexpected network error occurred. Please check your connection and try again."
      );
      setIsLoading(false);
      setIsRedirecting(false);
    }
  };

  const isSubmitting = isLoading || isRedirecting;

  return (
    <div className="w-full space-y-6">
      {/* Official Brand Logo & Minimal Heading */}
      <div className="text-center space-y-4">
        <BrandLogo variant="login" />

        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sign In
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your credentials to access your workspace.
          </p>
        </div>
      </div>

      {/* Error Alert Box */}
      {errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-3 p-3.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs sm:text-sm animate-in fade-in duration-200"
        >
          <AlertCircle className="size-4.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">
            <p className="font-semibold text-rose-900 dark:text-rose-200">
              Authentication Error
            </p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Email Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Email Address
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground">
              <Mail className="size-4" />
            </div>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@stockemphasis.com"
              className="inp pl-10 pr-4 py-2.5 text-sm transition-all focus:outline-none focus:border-[#4F6DF5] focus:ring-2 focus:ring-[#4F6DF5]/20 disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        {/* Password Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Password
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted-foreground">
              <Lock className="size-4" />
            </div>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="inp pl-10 pr-11 py-2.5 text-sm transition-all focus:outline-none focus:border-[#4F6DF5] focus:ring-2 focus:ring-[#4F6DF5]/20 disabled:opacity-60 disabled:cursor-not-allowed"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:text-[#4F6DF5] transition-colors disabled:opacity-40 cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        {/* Sign In Button */}
        <div className="pt-2">
          <Button
            type="submit"
            variant="grad"
            size="lg"
            fullWidth
            disabled={isSubmitting}
          >
            {isRedirecting ? (
              <>
                <CheckCircle2 className="size-4.5 animate-pulse" />
                <span>Redirecting to workspace...</span>
              </>
            ) : isLoading ? (
              <>
                <Loader2 className="size-4.5 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Role Routing Notice */}
      <div className="pt-4 border-t border-border/80 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] shrink-0" />
        <span>Role-based access for Admin, Manager &amp; Employee portals</span>
      </div>
    </div>
  );
}
