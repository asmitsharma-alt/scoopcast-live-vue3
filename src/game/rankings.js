const score = player => Number(player.score) || 0

export function scoreRank(players, player) {
  return 1 + players.filter(other => score(other) > score(player)).length
}

export function podiumLabel(players, player, fallback) {
  return players.filter(other => score(other) === score(player)).map(other => other.name || fallback).join(' + ').toUpperCase()
}
