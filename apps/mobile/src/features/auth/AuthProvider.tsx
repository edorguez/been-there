import React, {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  ClerkProvider,
  useAuth,
  type TokenCache,
} from "@clerk/clerk-expo";

import { isClerkKeyConfigured } from "./clerkConfig";

export { isClerkKeyConfigured };

export interface AppAuthContextValue {
  isConfigured: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
}

const defaultAuthValue: AppAuthContextValue = {
  isConfigured: false,
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  getToken: async () => null,
  signOut: async () => undefined,
};

const AppAuthContext = createContext<AppAuthContextValue>(defaultAuthValue);

const CLERK_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";

const tokenCache: TokenCache = {
  async getToken(key: string): Promise<string | null> {
    if (Platform.OS === "web") {
      return null;
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async saveToken(key: string, token: string): Promise<void> {
    if (Platform.OS === "web") {
      return;
    }
    try {
      await SecureStore.setItemAsync(key, token);
    } catch {
      // Gracefully ignore token persistence failures in unsupported runtimes.
    }
  },
  async clearToken(key: string): Promise<void> {
    if (Platform.OS === "web") {
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Gracefully ignore token clearing failures in unsupported runtimes.
    }
  },
};

function ClerkAuthBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken, signOut } = useAuth();

  const value = useMemo<AppAuthContextValue>(
    () => ({
      isConfigured: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      getToken: async () => {
        try {
          return await getToken();
        } catch {
          return null;
        }
      },
      signOut: async () => {
        await signOut();
      },
    }),
    [isLoaded, isSignedIn, userId, getToken, signOut]
  );

  return (
    <AppAuthContext.Provider value={value}>{children}</AppAuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isClerkKeyConfigured(CLERK_PUBLISHABLE_KEY);

  if (!configured) {
    return (
      <AppAuthContext.Provider value={defaultAuthValue}>
        {children}
      </AppAuthContext.Provider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      tokenCache={tokenCache}
    >
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
}

export function useAppAuth(): AppAuthContextValue {
  return useContext(AppAuthContext);
}
