import { EbdAppController } from "./controllers/EbdAppController.js";

const controller = new EbdAppController();
window.ebdApp = () => controller.createViewModel();

const alpineScript = document.createElement("script");
alpineScript.defer = true;
alpineScript.src =
  "https://cdn.jsdelivr.net/npm/alpinejs@3.15.8/dist/cdn.min.js";
document.head.appendChild(alpineScript);
