"use client";
import { useEffect, useState, useTransition } from "react";
import { savePushSubscription, removePushSubscription, sendTestPush } from "@/app/actions/me";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle({ vapidKey }: { vapidKey: string }) {
  const [state, setState] = useState<"loading" | "unsupported" | "ios-install" | "denied" | "off" | "on">("loading");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setState(isIOS && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const enable = () =>
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return setState("denied");
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
        await savePushSubscription(JSON.parse(JSON.stringify(sub)));
        setState("on");
        setMsg("");
      } catch (e) {
        setMsg("Aktivieren hat nicht geklappt: " + (e instanceof Error ? e.message : String(e)));
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    });

  if (state === "loading") return <div className="text-sm text-muted">Prüfe …</div>;
  if (state === "ios-install")
    return (
      <div className="text-sm text-muted">
        Auf dem iPhone gehen Push-Benachrichtigungen nur, wenn die App auf dem Home-Bildschirm liegt: In Safari auf{" "}
        <b>Teilen</b> → <b>Zum Home-Bildschirm</b> tippen, die App von dort öffnen und hier aktivieren.
      </div>
    );
  if (state === "unsupported")
    return <div className="text-sm text-muted">Dieser Browser unterstützt keine Push-Benachrichtigungen.</div>;
  if (state === "denied")
    return (
      <div className="text-sm text-muted">
        Benachrichtigungen sind blockiert. Erlaube sie in den Einstellungen deines Handys/Browsers für diese App.
      </div>
    );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {state === "off" ? (
          <button className="btn btn-primary" onClick={enable} disabled={pending}>
            Push auf diesem Gerät aktivieren
          </button>
        ) : (
          <>
            <span className="chip border-st-free/50 bg-st-free/10">✓ Aktiv auf diesem Gerät</span>
            <button className="btn btn-secondary" onClick={() => start(() => sendTestPush())} disabled={pending}>
              Test senden
            </button>
            <button className="btn btn-ghost" onClick={disable} disabled={pending}>
              Deaktivieren
            </button>
          </>
        )}
      </div>
      {msg && <div className="text-sm text-danger">{msg}</div>}
    </div>
  );
}
