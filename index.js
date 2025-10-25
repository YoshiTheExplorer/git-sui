// Dedup store for webhook deliveries
const seenDeliveries = new Set();

/**
 * Main entrypoint
 */
export default (app) => {
  // PR lifecycle events
  app.on(["pull_request.opened"], handlePR);
  app.on(["pull_request.closed"], handleMerge);

  // User comment events
  app.on("issue_comment.created", handleComment);

  /**
   * Handle PR OPEN
   */
  async function handlePR(context) {
    const action = context.payload.action;
    const deliveryId = context.id;
    const pr = context.payload.pull_request;
    const prNumber = pr.number;
    const prAuthor = pr.user.login;
    const sender = context.payload.sender.login;

    if (sender === "git-sui[bot]") return;

    if (seenDeliveries.has(deliveryId)) return;
    seenDeliveries.add(deliveryId);

    if (action !== "opened") return;

    const addressRegex = /0x[a-fA-F0-9]{64}/;
    let foundAddress = null;

    // ✅ First scan PR description
    const bodyMatch = pr.body?.match(addressRegex);
    if (bodyMatch) {
      foundAddress = bodyMatch[0];
    }

    // ✅ Fallback: scan comments
    if (!foundAddress) {
      const { data: comments } = await context.octokit.issues.listComments(
        context.repo({ issue_number: prNumber })
      );

      for (const comment of comments) {
        if (comment.user.login !== prAuthor) continue;
        const match = comment.body.match(addressRegex);
        if (match) {
          foundAddress = match[0];
          break;
        }
      }
    }

    let payoutLine;
    let body = `Thanks @${prAuthor} for your PR! 👋\n\n`;

    if (foundAddress) {
      payoutLine = `✅ Wallet detected: \`${foundAddress}\``;

      const short = `${foundAddress.slice(0, 10)}...${foundAddress.slice(-6)}`;

      await context.octokit.issues.addLabels(
        context.repo({
          issue_number: prNumber,
          labels: [`wallet:${short}`],
        })
      );

      // Add hidden marker
      body += `<!--wallet:${foundAddress}-->\n`;
    } else {
      payoutLine =
        `🚨 No Sui wallet address found.\n` +
        `Please comment your Sui address (starting with \`0x\`).`;
    }

    body += `${payoutLine}\n\nWhen this PR is merged, you will automatically receive a SUI reward.`;

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body,
      })
    );

    context.log.info(`Commented on PR #${prNumber} with payout info.`);
  }

  /**
   * Handle wallet comment by PR author
   */
  async function handleComment(context) {
    if (context.name !== "issue_comment") return;

    // Prevent empty "No description provided." events
    if (context.payload.changes?.labels) return;

    if (context.payload.action !== "created") return;

    const comment = context.payload.comment;
    if (!comment.body?.trim()) return;

    if (comment.user.type === "Bot") return;

    const prNumber = context.payload.issue.number;
    const prAuthor = context.payload.issue.user.login;
    const commenter = comment.user.login;

    if (commenter !== prAuthor) return;

    const addressRegex = /0x[a-fA-F0-9]{64}/;
    const match = comment.body.match(addressRegex);
    if (!match) return;

    const full = match[0];
    const short = `${full.slice(0, 10)}...${full.slice(-6)}`;

    // Remove previous wallet labels
    const existing = context.payload.issue.labels
      .map((l) => l.name)
      .filter((l) => l.startsWith("wallet:"));

    for (const label of existing) {
      try {
        await context.octokit.issues.removeLabel(
          context.repo({ issue_number: prNumber, name: label })
        );
      } catch (_) {}
    }

    // Add shortened label
    try {
      await context.octokit.issues.addLabels(
        context.repo({
          issue_number: prNumber,
          labels: [`wallet:${short}`],
        })
      );
    } catch (err) {
      context.log.error("Label add failed:", err);
    }

    // Confirmation comment
    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body:
          `<!--wallet:${full}-->\n` +
          `✅ Wallet saved for payout: \`${full}\`\n` +
          `When merged, you’ll be paid automatically.`,
      })
    );

    context.log.info(`Saved wallet ${full} for PR #${prNumber}`);
  }

  /**
   * Handle merge event
   */
  async function handleMerge(context) {
    const pr = context.payload.pull_request;
    const prNumber = pr.number;

    if (!pr.merged) return;

    const { data: comments } = await context.octokit.issues.listComments(
      context.repo({ issue_number: prNumber })
    );

    let wallet = null;

    // Find latest hidden marker
    for (const c of comments) {
      const match = c.body.match(/<!--wallet:(0x[a-fA-F0-9]{64})-->/);
      if (match) wallet = match[1];
    }

    if (!wallet) {
      context.log.warn(`No wallet found for PR #${prNumber}`);
      return;
    }

    context.log.info(`[PAYOUT] Sending reward to ${wallet}`);

    await context.octokit.issues.createComment(
      context.repo({
        issue_number: prNumber,
        body: `💸 This PR was merged! Reward will be sent to \`${wallet}\` 🎉`,
      })
    );
  }
};
