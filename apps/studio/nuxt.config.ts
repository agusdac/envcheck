import { defineNuxtConfig } from "nuxt/config";

/** Workspace deps are often inlined; force core to load from node_modules at runtime. */
function externalEnvCheckCore() {
  return {
    name: "external-@agusdac/envcheck-core",
    resolveId(id: string) {
      if (id === "@agusdac/envcheck-core" || id.startsWith("@agusdac/envcheck-core/")) {
        return { id, external: true };
      }
    },
  };
}

export default defineNuxtConfig({
  compatibilityDate: "2025-03-01",
  typescript: {
    tsConfig: {
      exclude: ["tests"],
    },
  },
  css: ["~/assets/studio.css"],
  ssr: false,
  devServer: {
    host: "127.0.0.1",
  },
  nitro: {
    routeRules: {
      "/**": { cors: false },
    },
    /**
     * Do not bundle @agusdac/envcheck-core: it pulls @vue/compiler-sfc, whose CJS build
     * lists many optional template engines. Rollup turns those into static imports
     * and the production server then fails with "Cannot find package '…'".
     */
    externals: {
      external: ["@agusdac/envcheck-core"],
    },
    rollupConfig: {
      plugins: [externalEnvCheckCore()],
    },
  },
  app: {
    head: {
      title: "envcheck studio",
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
      ],
    },
  },
});
