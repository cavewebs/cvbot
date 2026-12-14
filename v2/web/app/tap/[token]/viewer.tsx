"use client";

import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";

type State = "connecting" | "loading" | "live" | "done" | "expired" | "busy" | "full" | "closed";

// Every message is fixed text (R9): nothing the employer's page or the worker sends is shown except the picture.
const MESSAGES: Record<Exclude<State, "live">, string> = {
  connecting: "Connecting…",
  loading: "Opening the employer's form and filling it in…",
  done: "Done — your application was sent.",
  expired: "This link has expired or was already used.",
  busy: "This application is already open in another window or tab.",
  full: "Too many applications are being finished right now. Try this link again in a few minutes.",
  closed: "The session has closed. If you didn't finish the check, open the link from your email again.",
};
const CLOSE_CODES: Record<number, State> = { 4404: "expired", 4409: "busy", 4429: "full" };

/** Streams the worker's browser (JPEG frames) onto a canvas and sends the person's taps and keys back. */
export function Viewer({ token }: { token: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const socket = useRef<WebSocket | null>(null);
  const [state, setState] = useState<State>("connecting");
  const [text, setText] = useState("");

  useEffect(() => {
    let ws: WebSocket | undefined;
    let done = false;
    // Deferred a tick: React's dev double-mount would otherwise open (and take the session with) a first socket.
    const t = setTimeout(() => {
      const base = process.env.NEXT_PUBLIC_LIVE_VIEW_URL;
      if (!base) return setState("closed");
      ws = new WebSocket(`${base}/tap/${encodeURIComponent(token)}/ws`);
      ws.binaryType = "blob";
      socket.current = ws;
      ws.onmessage = async (e) => {
        if (typeof e.data === "string") {
          const type = (JSON.parse(e.data) as { type?: string }).type;
          if (type === "ready") setState("live");
          if (type === "done") {
            done = true;
            setState("done");
          }
          return;
        }
        const img = await createImageBitmap(e.data as Blob);
        const c = canvas.current;
        if (c) {
          if (c.width !== img.width || c.height !== img.height) [c.width, c.height] = [img.width, img.height];
          c.getContext("2d")?.drawImage(img, 0, 0);
        }
        img.close();
        setState((s) => (s === "connecting" ? "loading" : s));
      };
      ws.onclose = (e) => {
        socket.current = null;
        if (!done) setState(CLOSE_CODES[e.code] ?? "closed");
      };
    }, 0);
    return () => {
      clearTimeout(t);
      ws?.close();
    };
  }, [token]);

  const send = (m: object) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(m));
  };
  // The canvas is scaled to the page width: map the tap back to the frame's own pixels.
  const tap = (e: MouseEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    send({ type: "click", x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height });
  };
  const typeText = (e: FormEvent) => {
    e.preventDefault();
    if (text) send({ type: "type", text });
    setText("");
  };

  const live = state === "live";
  const showCanvas = state === "connecting" || state === "loading" || live;
  return (
    <section aria-label="Live view of the employer's form" className="tap">
      <p role="status" className={state === "done" ? "notice" : undefined}>
        {live ? "Tap the page below to complete the check, then press Submit if the form still shows it." : MESSAGES[state]}
      </p>
      {showCanvas && (
        <>
          <canvas ref={canvas} onClick={tap} aria-label="The employer's form. Tap to click on it." />
          <form onSubmit={typeText} className="tap-keys">
            <label htmlFor="tap-text">Type into the selected field</label>
            <input id="tap-text" type="text" value={text} maxLength={500} autoComplete="off" disabled={!live}
              onChange={(e) => setText(e.target.value)} />
            <div>
              <button type="submit" disabled={!live}>Send text</button>
              <button type="button" disabled={!live} onClick={() => send({ type: "key", key: "Enter" })}>Enter</button>
              <button type="button" disabled={!live} onClick={() => send({ type: "key", key: "Backspace" })}>Delete a character</button>
              <button type="button" disabled={!live} onClick={() => send({ type: "key", key: "Tab" })}>Next field</button>
              <button type="button" disabled={!live} onClick={() => send({ type: "key", key: "PageUp" })}>Scroll up</button>
              <button type="button" disabled={!live} onClick={() => send({ type: "key", key: "PageDown" })}>Scroll down</button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
