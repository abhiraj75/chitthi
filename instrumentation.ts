// Runs once when the Next.js server starts: boots the background sender.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") (await import("./lib/scheduler")).startScheduler();
}
