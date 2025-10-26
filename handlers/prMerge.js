// handlers/prMerge.js
import { findWalletTag } from "../utils/wallet.js";
import { transaction } from "../utils/suiTransaction.js";

export default (app) => {
  return async function (context) {
    const pr = context.payload.pull_request;
    const prNumber = pr.number;

    if (!pr.merged) return;

    const { data: comments } = await context.octokit.issues.listComments(
      context.repo({ issue_number: prNumber })
    );

    const wallet = findWalletTag(comments);

    if (!wallet) {
      app.log.warn(`No wallet found on merge PR #${prNumber}`);
      return;
    }

    app.log.info(`[PAYOUT] Send Funds To: ${wallet}`);

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body: `💸 Merged! Reward will be sent to \`${wallet}\` 🚀`,
      })
    );
  };
};
