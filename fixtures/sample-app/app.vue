<script setup lang="ts">
// Fixture: intentional JWT-shaped string for secret-scanner tests (not a real token).
const _fixtureJwt =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

const config = useRuntimeConfig();
const x = process.env.CUSTOM_NODE_VAR;
const y = import.meta.env.VITE_FEATURE;
void config.public.siteUrl;
void process.env.API_URL;
void process.env.NUM_DAYS;
void process.env.APP_MODE;
void process.env.SECRET_ONLY_IN_ENV;
void x;
void y;
void _fixtureJwt;
</script>

<template>
  <div />
</template>
