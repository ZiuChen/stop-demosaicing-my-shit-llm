import { createApp } from "vue";
import { createI18n } from "vue-i18n";
import App from "./App.vue";
import { messages, resolveInitialLocale } from "./i18n";
import "./style.css";

const initialLocale = resolveInitialLocale();
document.documentElement.lang = initialLocale;

const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: "en",
  messages,
});

createApp(App).use(i18n).mount("#app");
