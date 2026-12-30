export interface Env {
  GEMINI_API_KEY: string;
  CLASS_PASSCODE: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_MODEL?: string;
}

export default {
  name: "ffmc-gemini-proxy",
  main: "src/index.ts",
  compatibilityDate: "2026-12-17",
  observability: {
    enabled: true,
    head_sampling_rate: 1,
  },
  vars: {
    GEMINI_MODEL: "gemini-2.5-flash",
    ALLOWED_ORIGINS: "https://shamsham2026.github.io,http://127.0.0.1:8789,http://localhost:8789,http://127.0.0.1:8787,http://localhost:8787",
  },
  secrets: ["GEMINI_API_KEY", "CLASS_PASSCODE"],
};
