export type QuantumFixturesModule = typeof import("../../../dev/quantum-fixtures");

/**
 * Dynamically loads development fixtures only in Vite development mode.
 * Production builds evaluate `import.meta.env.DEV` to `false` and strip this branch.
 */
export async function loadQuantumFixtures(): Promise<QuantumFixturesModule | null> {
  if (!import.meta.env.DEV) {
    return null;
  }

  return import("../../../dev/quantum-fixtures");
}
