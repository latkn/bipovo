import { defineConfig } from "vite";
export default defineConfig({ clearScreen: false, esbuild: { jsxFactory: "dom", jsxFragment: "group" } });
