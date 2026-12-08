import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { promisify } from "node:util";
import { ok, fail, withErrorHandling } from "@/lib/api/respond";

export const dynamic = "force-dynamic";

const runFile = promisify(execFile);

/** POST /api/open — open a download folder or reveal a file in Finder or Explorer. */
export const POST = withErrorHandling(async (req: NextRequest) => {
  const body = (await req.json().catch(() => null)) as { path?: unknown } | null;
  const target = body?.path;
  if (typeof target !== "string" || !path.isAbsolute(target)) {
    return fail("A valid absolute path is required.", 400);
  }
  const stat = fs.statSync(target, { throwIfNoEntry: false });
  if (!stat) {
    return fail("That path no longer exists.", 404);
  }

  try {
    if (process.platform === "darwin") {
      const args = stat.isDirectory() ? ["-b", "com.apple.finder", target] : ["-R", target];
      await runFile("/usr/bin/open", args);
    } else if (process.platform === "win32") {
      const arg = stat.isDirectory() ? target : `/select,${target}`;
      const child = spawn("explorer.exe", [arg], { detached: true, stdio: "ignore" });
      await once(child, "spawn");
      child.unref();
    } else {
      return fail("Opening folders is supported on macOS and Windows.", 501);
    }
  } catch {
    return fail("Could not open the download location.", 500);
  }

  return ok({ opened: true });
});
