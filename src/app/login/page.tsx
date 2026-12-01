import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "./login-form";
import { Card } from "@/src/components/ui/Card";

export const instant = false;

export const metadata = {
  title: "Sign In | Stock Emphasis CRM",
  description: "Sign in to Stock Emphasis CRM.",
};

export default async function LoginPage() {
  await connection();
  const session = await auth();

  // If user is already authenticated, redirect to their role-specific dashboard
  if (session?.user) {
    const role = session.user.role;
    if (role === "ADMIN") {
      redirect("/admin");
    } else if (role === "MANAGER") {
      redirect("/manager");
    } else {
      redirect("/employee");
    }
  }

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] space-y-5">
        <Card strong className="p-6 sm:p-9 shadow-xl">
          <LoginForm />
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Stock Emphasis. All rights reserved.
        </p>
      </div>
    </main>
  );
}
