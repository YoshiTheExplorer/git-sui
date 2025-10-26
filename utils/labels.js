export async function updateWalletLabel(context, wallet) {
  // Normalize issue number for both PR & issue_comment events
  const prNumber =
    context.payload.issue?.number ?? context.payload.pull_request?.number;

  if (!prNumber) {
    context.log.warn("updateWalletLabel: prNumber not found");
    return;
  }

  const short = `${wallet.slice(0, 10)}...${wallet.slice(-6)}`;

  // get fresh label list
  const { data: issue } = await context.octokit.issues.get(
    context.repo({ issue_number: prNumber })
  );

  // remove existing wallet labels
  for (const label of issue.labels) {
    if (label.name.startsWith("wallet:")) {
      await context.octokit.issues.removeLabel(
        context.repo({ issue_number: prNumber, name: label.name })
      );
    }
  }

  // add new one
  return context.octokit.issues.addLabels(
    context.repo({
      issue_number: prNumber,
      labels: [`wallet:${short}`],
    })
  );
}
