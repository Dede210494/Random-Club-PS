
const gameSelect = document.getElementById("game");
const playersSelect = document.getElementById("players");
const randomBtn = document.getElementById("randomBtn");
const result = document.getElementById("result");

let usedClubs = [];

randomBtn.addEventListener("click", function () {
  const game = gameSelect.value;
  const players = Number(playersSelect.value);

  const clubs = window.clubDatabase?.[game];

  if (!clubs || clubs.length < players) {
    result.textContent = "Database klub tidak mencukupi.";
    return;
  }

  const available = clubs.filter(
    club => !usedClubs.includes(club.name)
  );

  if (available.length < players) {
    result.textContent = "Klub sudah habis. Mulai sesi baru.";
    return;
  }

  const shuffled = [...available].sort(
    () => Math.random() - 0.5
  );

  const selected = shuffled.slice(0, players);

  selected.forEach(club => usedClubs.push(club.name));

  result.innerHTML = selected.map((club, index) => `
    <div class="club-card">
      <h2>Pemain ${index + 1}</h2>
      <h3>${club.logo} ${club.name}</h3>
    </div>
  `).join("");
});
