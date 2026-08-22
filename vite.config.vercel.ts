// Standalone Vite config for self-hosting (Vercel / Node), with no Lovable packages.
//
// When you leave Lovable, run:
//   mv vite.config.vercel.ts vite.config.ts
//   bun remove @lovable.dev/vite-tanstack-config @cloudflare/vite-plugin
//   rm -f wrangler.jsonc
//
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  server: { port: 8080, host: true },
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    tanstackStart({ target: "vercel" }),
    viteReact(),
  ],
});
