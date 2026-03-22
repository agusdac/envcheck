declare function defineNuxtConfig<T>(c: T): T;

export default defineNuxtConfig({
  runtimeConfig: {
    apiSecret: "",
    public: {
      siteUrl: "",
    },
  },
});
