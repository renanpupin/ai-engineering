/**
 * Architecture rules (ADR-0003, ADR-0012).
 * Dependencies point inward: apps → infrastructure → application → domain.
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-is-pure",
      comment:
        "The domain depends on nothing: no frameworks, no other packages, no Node built-ins.",
      severity: "error",
      from: { path: "^packages/domain/src" },
      to: { pathNot: "^packages/domain/src" },
    },
    {
      name: "contracts-only-zod",
      comment: "Contracts are schemas only. They may depend on zod and nothing else.",
      severity: "error",
      from: { path: "^packages/contracts/src" },
      to: { pathNot: ["^packages/contracts/src", "node_modules/zod/"] },
    },
    {
      name: "application-depends-inward",
      comment:
        "Application may depend on domain and contracts only. Infrastructure is reached through ports.",
      severity: "error",
      from: { path: "^packages/application/src" },
      to: {
        pathNot: ["^packages/application/src", "^packages/domain/src", "^packages/contracts/src"],
      },
    },
    {
      name: "packages-never-import-apps",
      comment: "Apps are composition roots; libraries must not depend on them.",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)test/|\\.test\\.ts$" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
  },
};
