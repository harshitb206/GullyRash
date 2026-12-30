// Only one HTTP request can be in flight. Latest input window supersedes queued ones.
export class Poll {
  readyState = 1;
  queue = [];
  constructor() {
    queueMicrotask(() => this.onopen());
  }
  send(raw) {
    const a = JSON.parse(raw);
    if (!this.auth) this.auth = a;
    else if (a.cmd === "drive") {
      this.frames = a;
      if (this.busy || performance.now() < this.notBefore) return;
    } else this.queue.push(a);
    this.poll();
  }
  leave() {
    this.close();
    if (!this.auth?.key) return;
    fetch("/relay", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...this.auth, cmd: "leave" }),
    }).catch(() => {});
  }
  close() {
    this.readyState = 3;
    clearTimeout(this.timer);
  }
  async poll() {
    if (this.busy || this.readyState !== 1) return;
    clearTimeout(this.timer);
    this.busy = true;
    const a = this.queue.shift() || this.frames;
    if (a === this.frames) this.frames = null;
    try {
      const res = await fetch("/relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...this.auth, ...a }),
      });
      const v = await res.json();
      if (this.readyState !== 1) return;
      if (v.error) {
        if (v.error.startsWith("Room busy")) {
          if (a && a.cmd !== "drive") this.queue.unshift(a);
          return;
        }
        this.onmessage({ data: JSON.stringify(v) });
        return;
      }
      if (!this.joined) {
        this.joined = true;
        this.auth = { key: v.key, code: v.code };
        this.onmessage({ data: JSON.stringify({ ...this.auth, id: v.id }) });
      }
      this.play = v.state.phase === "race";
      this.shift=v.state.mode==="shift";
      this.large = v.state.total > 2 || v.state.watch;
      this.onmessage({ data: JSON.stringify(v.state) });
    } catch {
      this.close();
      this.onclose();
    } finally {
      this.busy = false;
      if (this.readyState === 1) {
        const wait = this.queue.length
          ? 0
          : this.play
            ? this.large
              ? 240
              : this.shift ? 145 : 85
            : 475;
        this.notBefore = performance.now() + wait;
        this.timer = setTimeout(() => this.poll(), wait);
      }
    }
  }
}
