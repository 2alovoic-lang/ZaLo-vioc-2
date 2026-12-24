export function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/zine-app/sw.js", { scope: "/zine-app/" })
      .catch((error) => console.warn("Zine offline support unavailable:", error));
  });
}