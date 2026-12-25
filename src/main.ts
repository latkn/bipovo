import { initializeLanguage } from "./locale";
import "@fontsource-variable/manrope";
import "./style.css";
import "./cursors.css";
import "./no-tooltips.js";

import { mount } from "./dom";
async function start() {
  await initializeLanguage();
  const { init, label, state, error } = await import("./state");
  await init();
  if (!state.value) throw new Error(error.value);
  const Office = label === "main" ? (await import("./Office")).default : () => null;
  const { default: App } = await import("./App");
  mount(document.getElementById("app")!, () => App({ Office }));
}
start().catch((e) => {
  document.getElementById("app")!.textContent = String(e);
});
