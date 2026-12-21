import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare, hash } from "bcryptjs";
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
                    if (!user.isActive || user.deletedAt || !credentials.password) {
                        return null;
                    }

                    let isHashedMatch = await compare(
                        credentials.password,
                        user.passwordHash
                    ).catch(() => false);

                    if (!isHashedMatch) {
                        const trimmedPassword = credentials.password.trim();
                        if (trimmedPassword && trimmedPassword !== credentials.password) {
                            isHashedMatch = await compare(
                                trimmedPassword,
                                user.passwordHash
                            ).catch(() => false);
                        }
                    }

                    if (!isHashedMatch) {
                        return null;
                    }

                    return {
                        id: user.id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                    };
                }

                if (process.env.NODE_ENV !== "production") {
                    const testAccounts: Array<{
                        email?: string;
                        password?: string;
                        name: string;
                        role: Role;
                    }> = [
                        {
                            email: process.env.TEST_ADMIN_EMAIL,
                            password: process.env.TEST_ADMIN_PASSWORD,
                            name: process.env.TEST_ADMIN_NAME || "Super Admin",
                            role: "ADMIN",
                        },
                        {
                            email: process.env.TEST_MANAGER_EMAIL,
                            password: process.env.TEST_MANAGER_PASSWORD,
                            name: process.env.TEST_MANAGER_NAME || "Operations Manager",
                            role: "MANAGER",
                        },
                        {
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
                        const normalizedEmail = matchedTestAccount.email!.trim().toLowerCase();
                        const hashedPassword = await hash(matchedTestAccount.password!, 10);
                        const upsertedUser = await prisma.user.upsert({
                            where: { email: normalizedEmail },
                            update: {},
                            create: {
                                name: matchedTestAccount.name,
                                email: normalizedEmail,
                                passwordHash: hashedPassword,
                                role: matchedTestAccount.role,
                                isActive: true,
                            },
                        });

                        return {
                            id: upsertedUser.id,
                            name: upsertedUser.name,
                            email: upsertedUser.email,
                            role: upsertedUser.role,
                        };
                    }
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
