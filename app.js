
const gameSelect = document.getElementById("game");
const playersSelect = document.getElementById("players");
const randomBtn = document.getElementById("randomBtn");
const result = document.getElementById("result");

// Catatan klub yang sudah digunakan
let usedClubs = {
  fc26: [],
  efootball: []
};

// Membuat tombol sesi baru
const resetBtn = document.createElement("button");
resetBtn.textContent = "MULAI SESI BARU";
resetBtn.id = "resetBtn";
resetBtn.style.background = "#16a34a";
resetBtn.style.marginTop = "12px";
randomBtn.after(resetBtn);

// Fungsi mengacak klub
function shuffle(array) {
  const items = [...array];

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  return items;
}

// Fungsi mengacak klub untuk pemain
randomBtn.addEventListener("click", function () {
  const game = gameSelect.value;
  const players = Number(playersSelect.value);
  const clubs = window.clubDatabase?.[game];

  if (!clubs || clubs.length === 0) {
    result.textContent = "Database klub tidak ditemukan.";
    return;
  }

  const available = clubs.filter(
    club => !usedClubs[game].includes(club.name)
  );

  if (available.length < players) {
    result.textContent =
      "Klub tidak cukup. Tekan MULAI SESI BARU.";
    return;
  }

  const selected = shuffle(available).slice(0, players);

  selected.forEach(club => {
    usedClubs[game].push(club.name);
  });

  result.innerHTML = selected.map((club, index) => `
    <div class="club-card">
      <h2>Pemain ${index + 1}</h2>
      <h3>${club.logo} ${club.name}</h3>
    </div>
  `).join("");

  result.innerHTML += `
    <p>Klub tersisa: ${clubs.length - usedClubs[game].length}</p>
  `;
});

// Fungsi mulai sesi baru
resetBtn.addEventListener("click", function () {
  const game = gameSelect.value;

  usedClubs[game] = [];
  result.innerHTML = `
    <h3>Sesi baru dimulai!</h3>
    <p>Semua klub tersedia kembali.</p>
  `;
});

// Ganti game menampilkan status sesi game tersebut
gameSelect.addEventListener("change", function () {
  result.innerHTML = "";
});
