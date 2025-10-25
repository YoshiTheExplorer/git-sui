// Deduplication store
const seenDeliveries = new Set();

/**
 * Main entrypoint
 */
export default (app) => {
  // Only listen to meaningful PR events
  app.on(["pull_request.opened", "pull_request.synchronize"], handlePR);
  app.on(["pull_request.closed"], handleMerge);
  app.on("issue_comment.created", handleComment);

  async function handlePR(context) {
    const action = context.payload.action;
    const sender = context.payload.sender.login;
    const deliveryId = context.id;
    const pr = context.payload.pull_request;
    const prNumber = pr.number;
    const prAuthor = pr.user.login;

    // Ignore only our own bot
    if (sender === "git-sui[bot]") return;

    // Dedup identical delivery IDs
    if (seenDeliveries.has(deliveryId)) return;
    seenDeliveries.add(deliveryId);

    // Only handle first open
    if (action !== "opened") return;

    const { data: comments } = await context.octokit.issues.listComments(
      context.repo({
        issue_number: prNumber,
      })
    );

    const addressRegex = /0x[a-fA-F0-9]{38,}/;
    let foundAddress = null;

    for (const comment of comments) {
      if (comment.user.login !== prAuthor) continue;

      const match = comment.body.match(addressRegex);
      if (match) {
        foundAddress = match[0];
        break;
      }
    }

    let payoutLine;
    if (foundAddress) {
      payoutLine = `Wallet detected from PR author: \`${foundAddress}\`\n If you wish to change it, please comment a different wallet address (starting with \`0x\`).`;
    } else {
      payoutLine =
        `No Sui wallet address found from @${prAuthor}.\n` +
        `Please comment a wallet address (starting with \`0x\`).`;
    }

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body:
          `Thanks @${prAuthor} for your PR!\n\n` +
          `${payoutLine}\n\n` +
          `When this PR is merged, you will receive a SUI token reward automatically.`,
      })
    );

    context.log.info(`Commented on PR #${prNumber} with payout info.`);
  }

  async function handleComment(context) {
    const comment = context.payload.comment;
    const prNumber = context.payload.issue.number;
    const prAuthor = context.payload.issue.user.login;
    const commenter = comment.user.login;

    if (commenter !== prAuthor) return;

    const addressRegex = /0x[a-fA-F0-9]{38,}/;
    const match = comment.body.match(addressRegex);

    if (!match) return;

    const address = match[0];

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body: `Wallet saved for payout: \`${address}\`\nWhen merged, you’ll be paid automatically.`,
      })
    );

    context.log.info(`Saved wallet ${address} for PR #${prNumber}`);
  }

  async function handleMerge(context) {
    const pr = context.payload.pull_request;

    if (!pr.merged) return;

    context.log.info(`PR #${pr.number} merged!`);
    // 🔜 payout logic goes here later
  }
};
