// Hides Cloudroom's built-in thread Restored/Archived toasts so they don't cover the plugin overlays.
const HIDDEN_TITLES = new Set(["Restored", "Archived"]);
const STYLE_ID = "cloudroom-thread-toast-hide";
const HIDDEN_ATTR = "data-thread-toast-hidden";
// Cloudroom's toasts use Sonner custom JSX, so the title is this test id rather than [data-title].
const TITLE_SELECTOR = '[data-testid="app-toast-title"], [data-title]';

export function isThreadToastTitle(title: string): boolean {
  return HIDDEN_TITLES.has(title.trim());
}

export function hideThreadToasts(): () => void {
  if (typeof document === "undefined") return () => {};
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `[data-sonner-toast][${HIDDEN_ATTR}="true"] { display: none !important; }`;
    document.head.appendChild(style);
  }

  const scan = () => {
    for (const toast of document.querySelectorAll("[data-sonner-toast]")) {
      const title = toast.querySelector(TITLE_SELECTOR)?.textContent ?? "";
      if (isThreadToastTitle(title)) toast.setAttribute(HIDDEN_ATTR, "true");
      else toast.removeAttribute(HIDDEN_ATTR);
    }
  };

  scan();

  let frame: number | null = null;
  const scheduleScan = () => {
    if (frame !== null) return;
    const run = () => {
      frame = null;
      scan();
    };
    if (typeof requestAnimationFrame === "function") frame = requestAnimationFrame(run);
    else frame = setTimeout(run, 0) as unknown as number;
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const target = mutation.target;
      const element = target instanceof Element ? target : target.parentElement;
      if (element?.closest("[data-sonner-toaster]")) {
        scheduleScan();
        return;
      }
      if (mutation.type === "childList") {
        for (const node of mutation.addedNodes) {
          if (
            node instanceof Element &&
            (node.matches("[data-sonner-toast], [data-sonner-toaster]") ||
              node.querySelector("[data-sonner-toast], [data-sonner-toaster]"))
          ) {
            scheduleScan();
            return;
          }
        }
      }
    }
  });
  const root = document.body ?? document.documentElement;
  observer.observe(root, { childList: true, subtree: true, characterData: true });

  return () => {
    observer.disconnect();
    if (frame !== null) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
      else clearTimeout(frame);
    }
  };
}
