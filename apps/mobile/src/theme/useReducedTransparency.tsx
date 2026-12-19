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
  /** Whether the user enabled system Reduce Transparency OR the app preview override. */
  isReducedTransparency: boolean;
  /** Raw OS-level accessibility setting. */
  systemReducedTransparency: boolean;
  /** Optional in-app override for testing/previewing the opaque fallback. */
  override: boolean | null;
  setOverride: (next: boolean | null) => void;
}

const ReducedTransparencyContext =
  createContext<ReducedTransparencyContextValue>({
    isReducedTransparency: false,
    systemReducedTransparency: false,
    override: null,
    setOverride: () => undefined,
  });

export function resolveReducedTransparency(
  systemValue: boolean,
  override: boolean | null
): boolean {
  return override !== null ? override : systemValue;
}

export function ReducedTransparencyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [systemReducedTransparency, setSystemReducedTransparency] =
    useState(false);
  const [override, setOverride] = useState<boolean | null>(null);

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
      }
    );

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  const value = useMemo<ReducedTransparencyContextValue>(
    () => ({
      isReducedTransparency: resolveReducedTransparency(
        systemReducedTransparency,
        override
      ),
      systemReducedTransparency,
      override,
      setOverride,
    }),
    [systemReducedTransparency, override]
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
