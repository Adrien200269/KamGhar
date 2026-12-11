"use client";

import { useEffect, useId, useRef, useCallback } from "react";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type PostgresChangeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

export interface PostgresChangesBinding {
  event: PostgresChangeEvent;
  schema?: string;
  table: string;
  filter?: string;
  onEvent: (
    payload: RealtimePostgresChangesPayload<Record<string, unknown>>
  ) => void;
}

export interface UsePostgresChangesOptions {
  channelName: string;
  bindings: PostgresChangesBinding[];
  enabled?: boolean;
  onStatusChange?: (status: string) => void;
}

/**
 * Subscribes to Supabase Realtime `postgres_changes` with automatic auth JWT
 * synchronization, unique per-mount channel naming, and clean teardown.
 */
export function usePostgresChanges({
  channelName,
  bindings,
  enabled = true,
  onStatusChange,
}: UsePostgresChangesOptions) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bindingsRef = useRef(bindings);
  const onStatusChangeRef = useRef(onStatusChange);

  useEffect(() => {
    bindingsRef.current = bindings;
  }, [bindings]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  const subscriptionKey = bindings
    .map(
      (b) => `${b.event}|${b.schema ?? "public"}|${b.table}|${b.filter ?? ""}`
    )
    .join(";");

  useEffect(() => {
    if (!enabled || !subscriptionKey) return;

    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    const supabase = createClient();

    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void supabase.realtime.setAuth(session?.access_token ?? null);
    });

    const setup = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;

        if (session?.access_token) {
          await supabase.realtime.setAuth(session.access_token);
        }
        if (cancelled) return;

        const uniqueTopic = `${channelName}:${instanceId}`;
        let nextChannel = supabase.channel(uniqueTopic);

        const activeBindings = bindingsRef.current;
        activeBindings.forEach((binding, idx) => {
          const filterConfig: {
            event: PostgresChangeEvent;
            schema: string;
            table: string;
            filter?: string;
          } = {
            event: binding.event,
            schema: binding.schema ?? "public",
            table: binding.table,
          };
          if (binding.filter) {
            filterConfig.filter = binding.filter;
          }

          nextChannel = nextChannel.on(
            "postgres_changes",
            filterConfig as unknown as {
              event: "*";
              schema: string;
              table: string;
              filter?: string;
            },
            (payload) => {
              bindingsRef.current[idx]?.onEvent(
                payload as RealtimePostgresChangesPayload<Record<string, unknown>>
              );
            }
          );
        });

        channel = nextChannel.subscribe((status) => {
          if (!cancelled) {
            onStatusChangeRef.current?.(status);
          }
        });
      } catch (err) {
        if (!cancelled) {
          console.error("Supabase Realtime subscription error:", err);
          onStatusChangeRef.current?.("CHANNEL_ERROR");
        }
      }
    };

    void setup();

    return () => {
      cancelled = true;
      authSubscription.unsubscribe();
      if (channel) {
        void supabase.removeChannel(channel);
      }
      onStatusChangeRef.current?.("CLOSED");
    };
  }, [channelName, instanceId, enabled, subscriptionKey]);
}

/**
 * Coalesces rapid Realtime events into a single callback invocation.
 */
export function useDebouncedRealtimeCallback(
  callback: () => void,
  delayMs = 250
) {
  const callbackRef = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      callbackRef.current();
    }, delayMs);
  }, [delayMs]);
}
