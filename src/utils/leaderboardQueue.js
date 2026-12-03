let pendingUpdate = Promise.resolve();

export function queueLeaderboardUpdate(update) {
  const result = pendingUpdate.then(update);
  pendingUpdate = result.catch((error) => {
    console.error('Leaderboard update failed:', error);
  });
  return result;
}

export function waitForLeaderboardUpdates() {
  return pendingUpdate;
}
