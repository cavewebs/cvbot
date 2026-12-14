// entrypoint.sh with its fixed paths pointed at a temp dir, and stubs for Xvfb and node: nothing real is started.
import { execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("entrypoint waits for the Xvfb socket before starting node", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cvbot-ep-"));
  const sock = join(dir, "X99");
  const server = createServer();
  try {
    const script = (await readFile(new URL("../entrypoint.sh", import.meta.url), "utf8"))
      .replaceAll("/tmp/.X11-unix", dir)
      .replace("cd /app/worker", `cd ${dir}`);
    await writeFile(join(dir, "entrypoint.sh"), script);
    await writeFile(join(dir, "Xvfb"), "#!/bin/sh\nexit 0\n");
    // The stub node records whether the socket existed when it was started.
    await writeFile(join(dir, "node"), `#!/bin/sh\n[ -S ${sock} ] && echo started-with-socket || echo started-without-socket\n`);
    await Promise.all(["entrypoint.sh", "Xvfb", "node"].map((f) => chmod(join(dir, f), 0o755)));
    setTimeout(() => server.listen(sock), 500); // the display comes up late
    const { stdout } = await promisify(execFile)("sh", [join(dir, "entrypoint.sh")], { env: { ...process.env, PATH: `${dir}:${process.env.PATH}` } });
    expect(stdout.trim()).toBe("started-with-socket");
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 15_000);
