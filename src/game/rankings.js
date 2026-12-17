const score = player => Number(player.score) || 0

export function scoreRank(players, player) {
  const higherScores = players.map(score).filter(value => value > score(player))
  return 1 + new Set(higherScores).size
}

export function podiumLabel(players, player, fallback) {
  return players.filter(other => score(other) === score(player)).map(other => other.name || fallback).join(' + ').toUpperCase()
}
