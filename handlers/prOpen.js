import { findWalletInComments, findWalletInBody } from "../utils/wallet.js";
import { updateWalletLabel } from "../utils/labels.js";

export default (app) => {
  return async function (context) {
    const pr = context.payload.pull_request;
    const prNumber = pr.number;
    const prAuthor = pr.user.login;

    // scan PR body first ✅
    let wallet = findWalletInBody(pr.body);

    // then scan existing comments ✅
    if (!wallet) {
      const { data: comments } = await context.octokit.issues.listComments(
        context.repo({ issue_number: prNumber })
      );
      wallet = findWalletInComments(prAuthor, comments);
    }

    let line;
    if (wallet) {
      await updateWalletLabel(context, wallet);

      line = `✅ Wallet detected: \`${wallet}\`\n<!--wallet:${wallet}-->\nIf you want to change it, comment again.`;
    } else {
      line = `🚨 No wallet detected. Please reply with a valid Sui wallet (0x...).`;
    }

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body: `Thanks @${prAuthor}! 👋\n\n${line}\n\nWhen merged, you'll receive a SUI reward.`,
      })
    );
  };
};
