import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AccessibilityInfo, Platform } from "react-native";

interface ReducedTransparencyContextValue {
  isReducedTransparency: boolean;
}
const ReducedTransparencyContext =
  createContext<ReducedTransparencyContextValue>({
    isReducedTransparency: false,
  });
export function ReducedTransparencyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [systemReducedTransparency, setSystemReducedTransparency] =
    useState(false);
  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((enabled) => {
        if (mounted) {
          setSystemReducedTransparency(Boolean(enabled));
        }
      })
      .catch(() => {
        // Gracefully ignore when unsupported on older OS builds.
      });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (enabled) => {
        setSystemReducedTransparency(Boolean(enabled));
      },
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  const value = useMemo(
    () => ({ isReducedTransparency: systemReducedTransparency }),
    [systemReducedTransparency],
  );
  return (
    <ReducedTransparencyContext.Provider value={value}>
      {children}
    </ReducedTransparencyContext.Provider>
  );
}

export function useReducedTransparency(): ReducedTransparencyContextValue {
  return useContext(ReducedTransparencyContext);
}
