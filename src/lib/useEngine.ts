import { useSyncExternalStore } from "react";
import { engine } from "./engine";

/**
 * Bind the imperative orchestrator to React via an external-store subscription.
 * The engine mutates in place and bumps a version counter, so a single
 * subscription re-renders every consumer without prop drilling or context.
 */
export function useEngine() {
  useSyncExternalStore(engine.subscribe, engine.getVersion, engine.getVersion);
  return engine;
}
