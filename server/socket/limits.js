// Ember token: rata-rata `rate` pesan per detik, dengan lonjakan sampai `burst`.
class Bucket {
  constructor({ rate, burst }, now = Date.now) {
    Object.assign(this, { rate, burst, now, tokens: burst, at: now() });
  }

  take() {
    const now = this.now();
    this.tokens = Math.min(this.burst, this.tokens + (now - this.at) / 1000 * this.rate);
    this.at = now;
    if (this.tokens < 1) {
      return false;
    }
    this.tokens -= 1;
    return true;
  }
}

// Paling banyak `max` kejadian per kunci (alamat IP) dalam `minutes` menit.
class WindowLimit {
  constructor({ max, minutes }, now = Date.now) {
    Object.assign(this, { max, length: minutes * 60_000, now, windows: new Map() });
  }

  take(key) {
    const now = this.now();
    for (const [other, { endsAt }] of this.windows) {
      if (endsAt > now) {
        break; // Map urut waktu, jadi sisanya masih berlaku
      }
      this.windows.delete(other);
    }
    const entry = this.windows.get(key) || { count: 0, endsAt: now + this.length };
    this.windows.set(key, entry);
    entry.count += 1;
    return entry.count <= this.max;
  }
}

module.exports = { Bucket, WindowLimit };
