import { extractWallet, isWallet } from "../utils/wallet.js";
import { updateWalletLabel } from "../utils/labels.js";

export default (app) => {
  return async function (context) {
    if (context.payload.action !== "created") return;

    const issue = context.payload.issue;
    if (!issue.pull_request) return;

    const prNumber = issue.number;
    const prAuthor = issue.user.login;
    const comment = context.payload.comment;
    const body = comment.body.trim();

    if (!body) return;
    if (comment.user.type === "Bot") return;
    if (comment.user.login !== prAuthor) return;

    if (!isWallet(body)) return;

    const wallet = extractWallet(body);

    // ✅ update label (pull fresh labels)
    await updateWalletLabel(context, wallet);

    // ✅ hidden marker for merge payout
    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body: `<!--wallet:${wallet}-->\n✅ Wallet updated to \`${wallet}\`.`,
      })
    );
  };
};
