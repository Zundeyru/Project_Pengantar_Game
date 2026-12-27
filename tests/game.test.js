const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../server/config");
const items = require("../server/data/items.json");
const Game = require("../server/game/Game");
const { assignItems } = require("../server/game/items");
const { assignRoles } = require("../server/game/roles");

function deterministicGame() {
  return new Game({
    assignRoles: (players) => assignRoles(players, () => 0),
    assignItems: (players, impostorId) =>
      assignItems(players, impostorId, items, () => 0)
  });
}

test("setiap pemain mendapat satu rahasia, hanya satu impostor, dan dua barang mencurigakan", () => {
  for (let playerCount = config.minPlayers; playerCount <= config.maxPlayers; playerCount += 1) {
    const players = Array.from({ length: playerCount }, (_, index) => ({
      id: `game-${playerCount}-player-${index}`,
      name: `Pemain ${index}`,
      character: { ...config.defaultCharacter }
    }));
    const game = deterministicGame();
    const result = game.start(`ROOM${playerCount}`, players);

    assert.ok(result.state);
    assert.equal(result.secrets.size, playerCount);
    assert.equal(
      Array.from(result.secrets.values()).filter((secret) => secret.role === "impostor").length,
      1
    );
    assert.equal(new Set(Array.from(result.secrets.values(), (secret) => secret.item)).size, playerCount);

    const suspiciousItems = new Set(
      items.filter((item) => item.suspicious).map((item) => item.name)
    );
    const suspiciousSecrets = Array.from(result.secrets.values())
      .filter((secret) => suspiciousItems.has(secret.item));
    const impostor = Array.from(result.secrets.values())
      .find((secret) => secret.role === "impostor");

    assert.equal(suspiciousSecrets.length, 2);
    assert.ok(suspiciousItems.has(impostor.item));
    assert.equal(
      suspiciousSecrets.filter((secret) => secret.role === "investigator").length,
      1
    );

    for (const player of result.state.players) {
      assert.equal("role" in player, false);
      assert.equal("item" in player, false);
    }
    assert.equal("secrets" in result.state, false);
  }
});

test("game dalam room yang sama tidak dapat dimulai dua kali", () => {
  const game = deterministicGame();
  const players = Array.from({ length: config.minPlayers }, (_, index) => ({
    id: `duplicate-player-${index}`,
    name: `Pemain ${index}`,
    character: { ...config.defaultCharacter }
  }));

  assert.ok(game.start("DUPL", players).state);
  assert.deepEqual(game.start("DUPL", players), {
    error: "Game di room ini sudah dimulai."
  });
  game.close("DUPL");
  assert.ok(game.start("DUPL", players).state);
});

test("bot tidak pernah menjadi impostor", () => {
  const players = [
    { id: "bot-a", isBot: true }, { id: "human-a" }, { id: "bot-b", isBot: true }, { id: "human-b" }
  ];
  for (let pick = 0; pick < 2; pick += 1) {
    const roles = assignRoles(players, (length) => {
      assert.equal(length, 2);
      return pick;
    });
    assert.equal(roles.get(["human-a", "human-b"][pick]), "impostor");
    assert.equal(Array.from(roles.values()).filter((role) => role === "impostor").length, 1);
  }
  assert.throws(() => assignRoles([players[0]]), TypeError);
});
