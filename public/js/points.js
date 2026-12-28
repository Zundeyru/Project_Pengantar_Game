// Poin kemenangan disimpan di browser, seperti profil karakter.
const STORAGE_KEY = "murder-mystery.points";

export function loadPoints() {
  try {
    const points = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isSafeInteger(points) && points > 0 ? points : 0;
  } catch {
    return 0; // penyimpanan browser dimatikan
  }
}

// Poin tidak berkurang: aksesori terbuka begitu jumlahnya tercapai.
export const isUnlocked = (choice, points) => points >= (choice.points || 0);

export function addPoints(amount) {
  const total = loadPoints() + amount;
  try {
    localStorage.setItem(STORAGE_KEY, String(total));
  } catch (error) {
    console.error("Poin tidak bisa disimpan.", error);
  }
  return total;
}
