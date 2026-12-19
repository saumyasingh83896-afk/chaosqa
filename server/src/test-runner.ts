import "dotenv/config";
import { runChaosAudit } from "./runner.js";
import { startBrokenTestSite } from "./test-site.js";

async function main() {
  const customUrl = process.argv[2];
  let testSite: { url: string; close: () => Promise<void> } | undefined;

  try {
    const targetUrl = customUrl || (testSite = await startBrokenTestSite()).url;
    console.log(`\n=== Running ChaosQA Runner E2E Test against: ${targetUrl} ===\n`);

    const report = await runChaosAudit(
      targetUrl,
      (ev) => {
        if (ev.type === "log" || ev.type === "check-start" || ev.type === "check-done") {
          console.log(`[${ev.level?.toUpperCase() || ev.type}] ${ev.message}`);
        } else if (ev.type === "bug" && ev.bug) {
          console.log(
            `  -> BUG [${ev.bug.severity}] ${ev.bug.title} (screenshot: ${
              ev.bug.screenshot ? `${Math.round(ev.bug.screenshot.length / 1024)}KB` : "none"
            })`
          );
        }
      },
      { allowLocal: !customUrl }
    );

    console.log("\n=== SUMMARY ===");
    console.log(JSON.stringify(report.summary, null, 2));
    console.log(
      `\nTotal bugs: ${report.bugs.length} (Critical: ${report.summary.criticalCount}, UX: ${report.summary.uxCount}, Accessibility: ${report.summary.accessibilityCount})\n`
    );
  } finally {
    if (testSite) {
      await testSite.close();
    }
  }
}

main().catch((err) => {
  console.error("Runner test failed:", err);
  process.exit(1);
});
