const test = require("node:test");
const assert = require("node:assert/strict");
const { simulate, INVESTIGATOR } = require("../tools/uji-keseimbangan");

const average = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
const teams = Object.keys(INVESTIGATOR);
const chance = (team, impostor, games = 80) => simulate(team, impostor, { games }).impostor;

// Batasnya longgar karena tiap pertandingan diacak. Angka telitinya: node tools/uji-keseimbangan.js
test("peluang Impostor dan Investigator sebanding", () => {
  const wins = average(teams.flatMap((team) => ["berbohong", "membunuh dan berbohong"].map((plan) => chance(team, plan))));
  assert.ok(wins > 0.38 && wins < 0.62, `Impostor menang ${Math.round(wins * 100)}%`);
});

test("berjalan bersama lebih aman daripada sendirian saat Impostor membunuh", () => {
  const alone = chance("sendirian, teliti", "membunuh dan berbohong", 200);
  const together = chance("berkelompok, teliti", "membunuh dan berbohong", 200);
  assert.ok(alone > together, `sendirian ${alone}, bersama ${together}`);
});
