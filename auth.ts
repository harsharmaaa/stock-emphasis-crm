import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "./src/lib/prisma";
import type { Role } from "@prisma/client";

export const { handlers, auth, signIn, signOut } = NextAuth({
    trustHost: true,
    session: {
        strategy: "jwt",
    },
    pages: {
        signIn: "/login",
    },
    providers: [
        Credentials({
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                if (
                    typeof credentials?.email !== "string" ||
                    typeof credentials?.password !== "string"
                ) {
                    return null;
                }

                const identifier = credentials.email.trim();
                const user = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { email: { equals: identifier, mode: "insensitive" } },
                            { username: { equals: identifier, mode: "insensitive" } },
                        ],
                        deletedAt: null,
                    },
                });

                if (user) {
                    if (!user.isActive || user.deletedAt) {
                        return null;
                    }

                    const isHashedMatch = await compare(
                        credentials.password,
                        user.passwordHash
                    ).catch(() => false);
                    const isPlainTextMatch = credentials.password === user.passwordHash;

                    if (!isHashedMatch && !isPlainTextMatch) {
                        return null;
                    }

                    return {
                        id: user.id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                    };
                }

                const testAccounts: Array<{
                    id: string;
                    email?: string;
                    password?: string;
                    name: string;
                    role: Role;
                }> = [
                    {
                        id: "1",
                        email: process.env.TEST_ADMIN_EMAIL,
                        password: process.env.TEST_ADMIN_PASSWORD,
                        name: process.env.TEST_ADMIN_NAME || "Super Admin",
                        role: "ADMIN",
                    },
                    {
                        id: "2",
                        email: process.env.TEST_MANAGER_EMAIL,
                        password: process.env.TEST_MANAGER_PASSWORD,
                        name: process.env.TEST_MANAGER_NAME || "Operations Manager",
                        role: "MANAGER",
                    },
                    {
                        id: "3",
                        email: process.env.TEST_EMPLOYEE_EMAIL,
                        password: process.env.TEST_EMPLOYEE_PASSWORD,
                        name: process.env.TEST_EMPLOYEE_NAME || "Warehouse Employee",
                        role: "EMPLOYEE",
                    },
                ];

                const matchedTestAccount = testAccounts.find(
                    (account) =>
                        account.email &&
                        account.password &&
                        identifier.toLowerCase() === account.email.trim().toLowerCase() &&
                        credentials.password === account.password
                );

                if (matchedTestAccount) {
                    return {
                        id: matchedTestAccount.id,
                        name: matchedTestAccount.name,
                        email: matchedTestAccount.email!,
                        role: matchedTestAccount.role,
                    };
                }

                return null;
            },
        }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.role = user.role;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as Role;
            }
            return session;
        },
    },
});
