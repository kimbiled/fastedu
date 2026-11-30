"use client";
import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";

/** Клиент ходит на /api/auth того же хоста — корневого домена или поддомена школы. */
export const authClient = createAuthClient({
  plugins: [phoneNumberClient()],
});
