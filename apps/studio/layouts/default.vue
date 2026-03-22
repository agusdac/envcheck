<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";

const isDark = useDark({
  selector: "html",
  attribute: "data-theme",
  valueDark: "dark",
  valueLight: "light",
});
const toggleTheme = useToggle(isDark);

useStudioAuthInit();
</script>

<template>
  <div class="layout">
    <header class="top">
      <div class="brand">
        <span class="brand__title">envcheck</span>
        <span class="brand__sub">studio</span>
      </div>
      <nav class="nav">
        <NuxtLink class="nav__link" to="/">Editor</NuxtLink>
        <NuxtLink class="nav__link" to="/check">Check</NuxtLink>
        <NuxtLink class="nav__link" to="/json">JSON import</NuxtLink>
      </nav>
      <button
        type="button"
        class="studio-btn theme-btn"
        aria-label="Toggle theme"
        @click="toggleTheme()"
      >
        {{ isDark ? "Light" : "Dark" }}
      </button>
    </header>
    <main class="main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  position: sticky;
  top: 0;
  z-index: 10;
}
.brand {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}
.brand__title {
  font-weight: 800;
  font-size: 1.05rem;
}
.brand__sub {
  font-size: 0.8rem;
  color: var(--muted);
  font-weight: 600;
}
.nav {
  display: flex;
  gap: 0.5rem 1rem;
  flex: 1;
}
.nav__link {
  font-weight: 600;
  font-size: 0.9rem;
}
.nav__link.router-link-active {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.theme-btn {
  margin-left: auto;
}
.main {
  flex: 1;
  padding: 1rem 1.25rem 2rem;
  max-width: 1400px;
  width: 100%;
  margin: 0 auto;
}
@media (min-width: 768px) {
  .main {
    padding: 1.25rem 1.5rem 2.5rem;
  }
}
</style>
