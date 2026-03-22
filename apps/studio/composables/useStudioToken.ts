const STORAGE_KEY = "envcheck-studio-token";
const LEGACY_STORAGE_KEY = "env-check-studio-token";

function readStoredToken(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(LEGACY_STORAGE_KEY);
}

function writeStoredToken(token: string) {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(STORAGE_KEY, token);
  sessionStorage.removeItem(LEGACY_STORAGE_KEY);
}

export function useStudioToken() {
  return useState<string>("studio-token", () => "");
}

export function useStudioAuthInit() {
  const route = useRoute();
  const router = useRouter();
  const token = useStudioToken();

  onMounted(() => {
    const q = route.query.token;
    if (typeof q === "string" && q.length) {
      writeStoredToken(q);
      token.value = q;
      const rest = { ...route.query };
      delete rest.token;
      void router.replace({ path: route.path, query: rest });
    } else {
      token.value = readStoredToken() ?? "";
    }
  });

  return token;
}

export function studioAuthHeaders(
  token: string,
): Record<string, string> | undefined {
  if (!token) return undefined;
  return { Authorization: `Bearer ${token}` };
}
