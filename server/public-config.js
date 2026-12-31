// Bagian config yang boleh diketahui browser. Dikirim lewat app:config dan ikut ke build web statis.
const publicConfig = (config) => ({
  testMode: config.testMode,
  allowBots: config.allowBots,
  minPlayers: config.minPlayers,
  maxPlayers: config.maxPlayers,
  roomCodeLength: config.roomCodeLength,
  playerNameMaxLength: config.playerNameMaxLength,
  characterOptions: config.characterOptions,
  defaultCharacter: config.defaultCharacter
});

module.exports = { publicConfig };
