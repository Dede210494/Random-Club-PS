
const gameSelect = document.getElementById("game");
const playersSelect = document.getElementById("players");
const randomBtn = document.getElementById("randomBtn");
const resetBtn = document.getElementById("resetBtn");
const result = document.getElementById("result");

const modeSelect = document.getElementById("mode");
const nameInputs = document.getElementById("nameInputs");
const startTournament = document.getElementById("startTournament");
const tournamentResult = document.getElementById("tournamentResult");
const schedule = document.getElementById("schedule");
const standings = document.getElementById("standings");
const history = document.getElementById("history");

let usedClubs = { fc26: [], efootball: [] };
let matches = [];
let participants = [];
let tournamentMode = "1";
let tournamentGame = null;

function shuffle(array) {
  const items = [...array];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderClub(club) {
  const logo = club.logo
    ? `<img
        class="club-logo"
        src="${escapeHTML(club.logo)}"
        alt="${escapeHTML(club.name)}"
        loading="lazy"
        onerror="this.style.display='none'"
      >`
    : `<span class="club-logo-fallback">⚽</span>`;

  return `
    <span class="club-display">
      ${logo}
      <span>${escapeHTML(club.name)}</span>
    </span>
  `;
}

async function loadClubLogos() {
  const normalize = name => String(name).toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^(fc|afc)\\s+/, "").replace(/\\s+(fc|cf)$/, "")
    .replace(/[^a-z0-9]/g, "");

  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/hixcoder/football-teams-flags/refs/heads/main/football_teams.json"
    );
    if (!response.ok) throw new Error("Sumber logo tidak tersedia");
    const items = await response.json();
    const logoMap = new Map();
    items.forEach(item => {
      if (item.name && item.logoUrl) logoMap.set(normalize(item.name), item.logoUrl);
    });

    const aliases = {
      "parissaintgermain": ["parissg", "psg"],
      "bayernmunich": ["bayernmunchen"],
      "manchesterunited": ["manutd"],
      "intermilan": ["internazionale"]
    };
    Object.entries(aliases).forEach(([key, values]) => {
      const logo = logoMap.get(key);
      if (logo) values.forEach(alias => logoMap.set(alias, logo));
    });

    Object.values(window.clubDatabase).forEach(list => {
      list.forEach(club => {
        club.logo = logoMap.get(normalize(club.name)) || "";
      });
    });
    console.log("Logo klub terkenal selesai dipetakan.");
  } catch (error) {
    console.warn("Logo online gagal dimuat; nama klub tetap tersedia:", error);
  }
}
loadClubLogos();

// PENGACAK KLUB
randomBtn.addEventListener("click", () => {
  // Turnamen 1v1: setiap pemain mendapat klub baru, dan klub itu
  // tetap dipakai pemain yang sama di seluruh jadwal pertandingan.
  if (tournamentMode === "1" && matches.length && tournamentGame) {
    const game = tournamentGame;
    const clubs = window.clubDatabase?.[game] || [];
    const previousNames = new Set(
      matches.flatMap(match => [
        match.teamAClub?.name,
        match.teamBClub?.name
      ]).filter(Boolean)
    );
    const usedOutsideTournament = usedClubs[game].filter(
      name => !previousNames.has(name)
    );
    const available = shuffle(
      clubs.filter(club => !usedOutsideTournament.includes(club.name))
    );

    if (available.length < participants.length) {
      result.textContent = "Klub tersisa tidak cukup untuk mengacak ulang semua pemain 1v1.";
      return;
    }

    const clubByPlayer = new Map();
    participants.forEach((name, index) => {
      clubByPlayer.set(name, available[index]);
    });

    matches.forEach(match => {
      match.teamAClub = clubByPlayer.get(match.teamA[0]);
      match.teamBClub = clubByPlayer.get(match.teamB[0]);
    });

    usedClubs[game] = [
      ...usedOutsideTournament,
      ...available.slice(0, participants.length).map(club => club.name)
    ];

    result.innerHTML = "<p>Klub turnamen 1v1 berhasil diacak ulang. Setiap pemain memakai klub yang sama di seluruh pertandingan.</p>";
    renderAll();
    return;
  }

  // Jika turnamen 2v2 sudah aktif, acak ulang klub pada jadwal yang sama.
  if (tournamentMode === "2" && matches.length && tournamentGame) {
    const game = tournamentGame;
    const clubs = window.clubDatabase?.[game] || [];
    const previousNames = new Set(
      matches.flatMap(match => [
        match.teamAClub?.name,
        match.teamBClub?.name
      ]).filter(Boolean)
    );

    // Lepaskan klub lama dari turnamen, tetapi pertahankan klub
    // yang sudah dipakai oleh pengacakan biasa di sesi ini.
    const usedOutsideTournament = usedClubs[game].filter(
      name => !previousNames.has(name)
    );
    const available = shuffle(
      clubs.filter(club => !usedOutsideTournament.includes(club.name))
    );
    const needed = matches.length * 2;

    if (available.length < needed) {
      result.textContent = "Klub tidak cukup untuk mengacak ulang seluruh pertandingan 2v2.";
      return;
    }

    let index = 0;
    matches.forEach(match => {
      match.teamAClub = available[index++];
      match.teamBClub = available[index++];
    });

    usedClubs[game] = [
      ...usedOutsideTournament,
      ...available.slice(0, needed).map(club => club.name)
    ];

    result.innerHTML = "<p>Klub turnamen 2v2 berhasil diacak ulang. Pasangan pemain dan jadwal tetap.</p>";
    renderAll();
    return;
  }

  // Pengacakan biasa di luar turnamen tetap menggunakan alur lama.
  const game = gameSelect.value;
  const count = Number(playersSelect.value);
  const clubs = window.clubDatabase?.[game];

  if (!clubs || !clubs.length) {
    result.textContent = "Database klub tidak ditemukan.";
    return;
  }

  const available = clubs.filter(
    club => !usedClubs[game].includes(club.name)
  );

  if (available.length < count) {
    result.textContent = "Klub tidak cukup. Mulai sesi baru.";
    return;
  }

  const selected = shuffle(available).slice(0, count);
  selected.forEach(club => usedClubs[game].push(club.name));

  result.innerHTML = selected.map((club, index) => `
    <div class="club-card">
      <h3>Pemain ${index + 1}</h3>
      <h2>${renderClub(club)}</h2>
    </div>
  `).join("");

  result.innerHTML += `
    <p>Klub tersisa: ${clubs.length - usedClubs[game].length}</p>
  `;
});

resetBtn.addEventListener("click", () => {
  const gameToReset = tournamentGame || gameSelect.value;
  usedClubs[gameToReset] = [];

  // Sesi baru juga mengakhiri turnamen aktif agar jadwal dan
  // klasemen lama tidak tercampur dengan sesi berikutnya.
  matches = [];
  participants = [];
  tournamentGame = null;

  result.innerHTML = "<p>Sesi baru dimulai. Semua klub untuk game ini tersedia.</p>";
  tournamentResult.innerHTML = "<p>Belum ada turnamen aktif.</p>";
  schedule.innerHTML = "<p>Buat turnamen untuk melihat jadwal.</p>";
  standings.innerHTML = "<p>Belum ada klasemen.</p>";
  history.innerHTML = "<p>Belum ada riwayat pertandingan.</p>";
});

gameSelect.addEventListener("change", () => {
  result.innerHTML = "";
});

// INPUT NAMA PEMAIN
function renderNameInputs() {
  const count = Number(playersSelect.value);

  nameInputs.innerHTML = `
    <label>Masukkan Nama Pemain</label>
    ${Array.from({ length: count }, (_, i) => `
      <input
        type="text"
        class="player-name"
        placeholder="Nama pemain ${i + 1}"
        maxlength="30"
      >
    `).join("")}
  `;
}

playersSelect.addEventListener("change", renderNameInputs);
renderNameInputs();

// MEMBUAT JADWAL TURNAMEN
function createMatches(names, mode) {
  const resultMatches = [];

  if (mode === "1") {
    // Setiap pemain bertemu semua pemain lainnya
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        resultMatches.push({
          teamA: [names[i]],
          teamB: [names[j]],
          scoreA: null,
          scoreB: null
        });
      }
    }

    return shuffle(resultMatches);
  }

  // Mode 2 vs 2: rotasi lengkap untuk empat pemain
  const rotations = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[0, 3], [1, 2]]
  ];

  return shuffle(rotations).map(round => ({
    teamA: round[0].map(i => names[i]),
    teamB: round[1].map(i => names[i]),
    scoreA: null,
    scoreB: null
  }));
}


function assignClubsToMatches(matchList, game) {
  const clubs = window.clubDatabase?.[game] || [];
  const available = shuffle(clubs.filter(club => !usedClubs[game].includes(club.name)));


  const needed = matchList.length * 2;
  if (available.length < needed) {
    alert("Klub tersisa tidak cukup untuk semua pertandingan. Mulai sesi baru atau pilih game lain.");
    return false;
  }

  let index = 0;
  matchList.forEach(match => {
    match.teamAClub = available[index++];
    match.teamBClub = available[index++];
    usedClubs[game].push(match.teamAClub.name, match.teamBClub.name);
  });
  return true;
}

function assignFixedClubsToPlayers(matchList, names, game) {
  const clubs = window.clubDatabase?.[game] || [];
  const available = shuffle(clubs.filter(club => !usedClubs[game].includes(club.name)));

  if (available.length < names.length) {
    alert("Klub terkenal yang tersisa tidak cukup untuk semua pemain. Mulai sesi baru.");
    return false;
  }

  const clubByPlayer = new Map();
  names.forEach((name, index) => {
    clubByPlayer.set(name, available[index]);
    usedClubs[game].push(available[index].name);
  });

  matchList.forEach(match => {
    match.teamAClub = clubByPlayer.get(match.teamA[0]);
    match.teamBClub = clubByPlayer.get(match.teamB[0]);
  });
  return true;
}

startTournament.addEventListener("click", () => {
  const names = [...document.querySelectorAll(".player-name")]
    .map(input => input.value.trim());

  const mode = modeSelect.value;

  if (names.some(name => !name)) {
    tournamentResult.textContent = "Isi semua nama pemain terlebih dahulu.";
    return;
  }

  if (new Set(names.map(name => name.toLowerCase())).size !== names.length) {
    tournamentResult.textContent = "Nama pemain tidak boleh sama.";
    return;
  }

  if (mode === "1" && names.length < 2) {
    tournamentResult.textContent = "Minimal 2 pemain untuk mode 1 vs 1.";
    return;
  }

  if (mode === "2" && names.length !== 4) {
    tournamentResult.textContent =
      "Untuk rotasi lengkap 2 vs 2 saat ini, masukkan tepat 4 pemain.";
    return;
  }

  const newMatches = createMatches(names, mode);

  const game = gameSelect.value;
  if (mode === "1") {
    if (!assignFixedClubsToPlayers(newMatches, names, game)) return;
  } else {
    if (!assignClubsToMatches(newMatches, game)) return;
  }

participants = names;
tournamentMode = mode;
tournamentGame = game;
matches = newMatches;
  
  tournamentResult.innerHTML = `
    <h3>Turnamen berhasil dibuat!</h3>
    <p>${names.length} pemain • ${mode === "1" ? "1 vs 1" : "2 vs 2"}</p>
    <p>${matches.length} pertandingan tersedia.</p>
  `;

  renderAll();
});

// MENAMPILKAN JADWAL
function renderSchedule() {
  schedule.innerHTML = matches.map((match, index) => {
    const teamA = match.teamA.map(escapeHTML).join(" & ");
    const teamB = match.teamB.map(escapeHTML).join(" & ");
    const saved = match.scoreA !== null;

    return `
      <div class="match-card">
        <h3>Pertandingan ${index + 1}</h3>
        <p>
  <strong>${teamA}</strong>
  ${match.teamAClub ? `
    <br>
    ${renderClub(match.teamAClub)}
  ` : ""}
  <br><strong>VS</strong><br>
  <strong>${teamB}</strong>
  ${match.teamBClub ? `
    <br>
    ${renderClub(match.teamBClub)}
  ` : ""}
</p>

        <div class="score-inputs">
          <input type="number" min="0" id="scoreA-${index}"
            placeholder="Gol A" value="${saved ? match.scoreA : ""}">
          <span>:</span>
          <input type="number" min="0" id="scoreB-${index}"
            placeholder="Gol B" value="${saved ? match.scoreB : ""}">
        </div>

        <button class="save-score" data-index="${index}">
          ${saved ? "UBAH SKOR" : "SIMPAN SKOR"}
        </button>

        <p>${saved ? "Skor tersimpan" : "Belum dimainkan"}</p>
      </div>
    `;
  }).join("");

  document.querySelectorAll(".save-score").forEach(button => {
    button.addEventListener("click", () => {
      saveScore(Number(button.dataset.index));
    });
  });
}

// MENYIMPAN SKOR
function saveScore(index) {
  const scoreA = document.getElementById(`scoreA-${index}`).value;
  const scoreB = document.getElementById(`scoreB-${index}`).value;

  if (scoreA === "" || scoreB === "" ||
      !Number.isInteger(Number(scoreA)) ||
      !Number.isInteger(Number(scoreB)) ||
      Number(scoreA) < 0 || Number(scoreB) < 0) {
    alert("Masukkan skor berupa angka nol atau lebih.");
    return;
  }

  matches[index].scoreA = Number(scoreA);
  matches[index].scoreB = Number(scoreB);

  renderAll();
}

// MENGHITUNG KLASEMEN INDIVIDU
function calculateStandings() {
  const table = {};

  participants.forEach(name => {
    table[name] = {
      name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      points: 0,
      gf: 0,
      ga: 0
    };
  });

  matches.forEach(match => {
    if (match.scoreA === null) return;

    const a = match.scoreA;
    const b = match.scoreB;

    [...match.teamA].forEach(name => {
      table[name].played++;
      table[name].gf += a;
      table[name].ga += b;
    });

    [...match.teamB].forEach(name => {
      table[name].played++;
      table[name].gf += b;
      table[name].ga += a;
    });

    if (a > b) {
      match.teamA.forEach(name => {
        table[name].won++;
        table[name].points += 3;
      });
      match.teamB.forEach(name => table[name].lost++);
    } else if (b > a) {
      match.teamB.forEach(name => {
        table[name].won++;
        table[name].points += 3;
      });
      match.teamA.forEach(name => table[name].lost++);
    } else {
      match.teamA.forEach(name => {
        table[name].drawn++;
        table[name].points++;
      });
      match.teamB.forEach(name => {
        table[name].drawn++;
        table[name].points++;
      });
    }
  });

  return Object.values(table).sort((a, b) =>
    b.points - a.points ||
    (b.gf - b.ga) - (a.gf - a.ga) ||
    b.gf - a.gf ||
    a.name.localeCompare(b.name)
  );
}

function renderStandings() {
  const rows = calculateStandings();

  if (!rows.length) {
    standings.innerHTML = "<p>Belum ada klasemen.</p>";
    return;
  }

  standings.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Pemain</th>
            <th>MP</th>
            <th>W</th>
            <th>D</th>
            <th>L</th>
            <th>Poin</th>
            <th>GF</th>
            <th>GA</th>
            <th>GD</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((player, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHTML(player.name)}</td>
              <td>${player.played}</td>
              <td>${player.won}</td>
              <td>${player.drawn}</td>
              <td>${player.lost}</td>
              <td><strong>${player.points}</strong></td>
              <td>${player.gf}</td>
              <td>${player.ga}</td>
              <td>${player.gf - player.ga}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

// RIWAYAT PERTANDINGAN
function renderHistory() {
  const completed = matches.filter(match => match.scoreA !== null);

  if (!completed.length) {
    history.innerHTML = "<p>Belum ada pertandingan selesai.</p>";
    return;
  }

  history.innerHTML = completed.map(match => `
    <div class="history-card">
      <strong>${match.teamA.map(escapeHTML).join(" & ")}</strong>
      ${match.scoreA} - ${match.scoreB}
      <strong>${match.teamB.map(escapeHTML).join(" & ")}</strong>
    </div>
  `).join("");
}

function renderAll() {
  renderSchedule();
  renderStandings();
  renderHistory();
}

schedule.innerHTML = "<p>Buat turnamen untuk melihat jadwal.</p>";
standings.innerHTML = "<p>Belum ada klasemen.</p>";
history.innerHTML = "<p>Belum ada riwayat pertandingan.</p>";
