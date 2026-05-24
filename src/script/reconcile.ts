import { runReconciliation } from "../job/reconciliation.job.js";

runReconciliation()
  .then(() => {
    console.log("Reconciliation completed successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Reconciliation failed:", err);
    process.exit(1);
  });

  