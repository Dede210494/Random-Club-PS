window.clubDatabase = {
  fc26: [
    ["Real Madrid", "spain"], ["Barcelona", "spain"], ["Atletico Madrid", "spain"],
    ["Manchester City", "england"], ["Manchester United", "england"], ["Liverpool", "england"],
    ["Arsenal", "england"], ["Chelsea", "england"], ["Tottenham Hotspur", "england"],
    ["Newcastle United", "england"], ["Aston Villa", "england"], ["Borussia Dortmund", "germany"],
    ["Bayern Munich", "germany"], ["Bayer Leverkusen", "germany"], ["RB Leipzig", "germany"],
    ["Inter Milan", "italy"], ["AC Milan", "italy"], ["Juventus", "italy"], ["Napoli", "italy"],
    ["AS Roma", "italy"], ["Atalanta", "italy"], ["Paris Saint-Germain", "france"],
    ["Marseille", "france"], ["Lyon", "france"], ["Monaco", "france"],
    ["Ajax", "netherlands"], ["PSV Eindhoven", "netherlands"], ["Feyenoord", "netherlands"],
    ["Benfica", "portugal"], ["Porto", "portugal"], ["Sporting CP", "portugal"],
    ["Celtic", "scotland"], ["Rangers", "scotland"], ["Galatasaray", "turkey"],
    ["Fenerbahce", "turkey"], ["Besiktas", "turkey"], ["Sevilla", "spain"],
    ["Real Sociedad", "spain"], ["Valencia", "spain"], ["Villarreal", "spain"],
    ["West Ham United", "england"], ["Everton", "england"], ["Leicester City", "england"],
    ["Wolverhampton Wanderers", "england"], ["Eintracht Frankfurt", "germany"],
    ["VfB Stuttgart", "germany"], ["Lazio", "italy"], ["Fiorentina", "italy"],
    ["Real Betis", "spain"], ["Athletic Club", "spain"], ["Girona", "spain"]
  ],
  efootball: [
    ["Barcelona", "spain"], ["Real Madrid", "spain"], ["Atletico Madrid", "spain"],
    ["Manchester United", "england"], ["Manchester City", "england"], ["Arsenal", "england"],
    ["Liverpool", "england"], ["Chelsea", "england"], ["Tottenham Hotspur", "england"],
    ["Bayern Munich", "germany"], ["Borussia Dortmund", "germany"], ["Inter Milan", "italy"],
    ["AC Milan", "italy"], ["Juventus", "italy"], ["Napoli", "italy"], ["AS Roma", "italy"],
    ["Paris Saint-Germain", "france"], ["Monaco", "france"], ["Marseille", "france"],
    ["Ajax", "netherlands"], ["PSV Eindhoven", "netherlands"], ["Feyenoord", "netherlands"],
    ["Benfica", "portugal"], ["Porto", "portugal"], ["Sporting CP", "portugal"],
    ["Celtic", "scotland"], ["Rangers", "scotland"], ["Galatasaray", "turkey"],
    ["Fenerbahce", "turkey"], ["Boca Juniors", "argentina"], ["River Plate", "argentina"],
    ["Flamengo", "brazil"], ["Corinthians", "brazil"], ["Sao Paulo", "brazil"],
    ["Palmeiras", "brazil"], ["Santos", "brazil"], ["Al Nassr", "saudi-arabia"],
    ["Al Hilal", "saudi-arabia"], ["Al Ittihad", "saudi-arabia"], ["Al Ahli", "saudi-arabia"],
    ["Urawa Red Diamonds", "japan"], ["Kashima Antlers", "japan"], ["Suwon Samsung Bluewings", "south-korea"],
    ["Club America", "mexico"], ["Chivas Guadalajara", "mexico"], ["Inter Miami", "usa"]
  ]
}.fc26 && (() => {
  const entries = window.clubDatabase;
  Object.keys(entries).forEach(game => {
    entries[game] = entries[game].map(([name]) => ({ name, logo: "" }));
  });
})();