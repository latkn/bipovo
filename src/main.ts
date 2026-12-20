import { initializeLanguage } from "./locale";
import "@fontsource-variable/manrope";
import "./style.css";
import "./no-tooltips.js";

initializeLanguage().then(async () => {
  const [{ createApp }, { default: App }] = await Promise.all([import("vue"), import("./App.vue")]);
  createApp(App).mount("#app");
});
