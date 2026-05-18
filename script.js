// ------------------- STATE -------------------
let teams = [];
let tournamentType = "knockout";
let knockoutData = { rounds: [], champion: null };
let leagueData = { matches: [], champion: null };
let tournamentGenerated = false;

// DOM
const teamNameInput = document.getElementById("teamNameInput");
const addTeamBtn = document.getElementById("addTeamBtn");
const teamsListDiv = document.getElementById("teamsList");
const tournamentTypeSelect = document.getElementById("tournamentType");
const generateBtn = document.getElementById("generateBtn");
const randomBtn = document.getElementById("randomBtn");
const resetBtn = document.getElementById("resetBtn");
const darkModeBtn = document.getElementById("darkModeBtn");
const tournamentView = document.getElementById("tournamentView");
const winnerDisplay = document.getElementById("winnerDisplay");
const saveLocalBtn = document.getElementById("saveLocalBtn");
const loadLocalBtn = document.getElementById("loadLocalBtn");

// ------------------- Team Management -------------------
function addTeam() {
    let name = teamNameInput.value.trim();
    if (name === "") return;
    if (teams.includes(name)) { alert("Team exists!"); return; }
    teams.push(name);
    teamNameInput.value = "";
    updateTeamsUI();
    resetTournament();
}

function updateTeamsUI() {
    teamsListDiv.innerHTML = "";
    if (teams.length === 0) { teamsListDiv.innerHTML = "<i>No teams</i>"; return; }
    teams.forEach((team, idx) => {
        const chip = document.createElement("div");
        chip.className = "team-chip";
        chip.innerHTML = `${team} <button data-index="${idx}">✖</button>`;
        chip.querySelector("button").onclick = () => {
            teams.splice(idx, 1);
            updateTeamsUI();
            resetTournament();
        };
        teamsListDiv.appendChild(chip);
    });
}

function resetTournament() {
    tournamentGenerated = false;
    knockoutData = { rounds: [], champion: null };
    leagueData = { matches: [], champion: null };
    tournamentView.innerHTML = "<p>No tournament. Generate.</p>";
    winnerDisplay.innerHTML = "";
}
// ------------------- Knockout / League generation (same as before) -------------------
function generateKnockout() {
    let participants = [...teams];
    let n = participants.length;
    let nextPower = 1;
    while (nextPower < n) nextPower *= 2;
    let byes = nextPower - n;
    for (let i = 0; i < byes; i++) participants.push(null);
    let matches = [];
    let id = 0;
    for (let i = 0; i < participants.length; i += 2) {
        let t1 = participants[i];
        let t2 = participants[i+1];
        let winner = null;
        let isBye = false;
        if (t1 && !t2) { winner = t1; isBye = true; }
        if (!t1 && t2) { winner = t2; isBye = true; }
        matches.push({
            id: id++,
            team1: t1 || "BYE",
            team2: t2 || "BYE",
            score1: null,
            score2: null,
            winner: winner,
            completed: isBye ? true : false,
            isBye: isBye
        });
    }
    knockoutData.rounds = [matches];
    knockoutData.champion = null;
}

function generateLeague() {
    let matches = [];
    let id = 0;
    for (let i = 0; i < teams.length; i++) {
        for (let j = i+1; j < teams.length; j++) {
            matches.push({
                id: id++,
                teamA: teams[i],
                teamB: teams[j],
                scoreA: null,
                scoreB: null,
                played: false
            });
        }
    }
    leagueData.matches = matches;
    leagueData.champion = null;
}

function generateTournament() {
    if (teams.length < 2) { alert("Need at least 2 teams"); return; }
    resetTournament();
    tournamentType = tournamentTypeSelect.value;
    if (tournamentType === "knockout") generateKnockout();
    else generateLeague();
    tournamentGenerated = true;
    renderTournament();
}

// Standings for league
function computeLeagueStandings() {
    let stats = {};
    teams.forEach(t => { stats[t] = { played:0, won:0, drawn:0, lost:0, points:0, gf:0, ga:0, gd:0 }; });
    leagueData.matches.forEach(m => {
        if (m.played) {
            stats[m.teamA].played++; stats[m.teamB].played++;
            stats[m.teamA].gf += m.scoreA; stats[m.teamA].ga += m.scoreB;
            stats[m.teamB].gf += m.scoreB; stats[m.teamB].ga += m.scoreA;
            if (m.scoreA > m.scoreB) {
                stats[m.teamA].won++; stats[m.teamA].points += 3;
                stats[m.teamB].lost++;
            } else if (m.scoreB > m.scoreA) {
                stats[m.teamB].won++; stats[m.teamB].points += 3;
                stats[m.teamA].lost++;
            } else {
                stats[m.teamA].drawn++; stats[m.teamB].drawn++;
                stats[m.teamA].points += 1; stats[m.teamB].points += 1;
            }
        }
    });
    for (let t in stats) stats[t].gd = stats[t].gf - stats[t].ga;
    let arr = Object.keys(stats).map(n => ({ name:n, ...stats[n] }));
    arr.sort((a,b)=>b.points - a.points || b.gd - a.gd);
    return arr;
}
function allLeagueMatchesPlayed() { return leagueData.matches.every(m => m.played); }

// Knockout advance
function advanceKnockout() {
    if (!knockoutData.rounds.length) return;
    let current = knockoutData.rounds[knockoutData.rounds.length-1];
    if (!current.every(m=>m.completed)) return;
    let winners = current.map(m=>m.winner);
    if (winners.length === 1) { knockoutData.champion = winners[0]; renderTournament(); return; }
    let next = [];
    for (let i=0; i<winners.length; i+=2) {
        let t1=winners[i], t2=winners[i+1]||null;
        let winner=null, isBye=false;
        if (t1 && !t2) { winner=t1; isBye=true; }
        if (!t1 && t2) { winner=t2; isBye=true; }
        next.push({ id:Date.now()+i, team1:t1||"BYE", team2:t2||"BYE", score1:null, score2:null, winner, completed:isBye, isBye });
    }
    knockoutData.rounds.push(next);
    renderTournament();
    if (next.length===1 && next[0].winner) knockoutData.champion = next[0].winner;
    else if (next.every(m=>m.isBye)) advanceKnockout();
}

function setKnockoutResult(r,m,s1,s2) {
    let match = knockoutData.rounds[r][m];
    if (match.completed || match.isBye) return;
    let a=parseInt(s1), b=parseInt(s2);
    if (isNaN(a)||isNaN(b)) return alert("Enter numbers");
    match.score1=a; match.score2=b;
    match.winner = a>b ? match.team1 : match.team2;
    match.completed=true;
    renderTournament();
    advanceKnockout();
}

function editKnockoutMatch(r,m) {
    let match = knockoutData.rounds[r][m];
    if (match.isBye) return;
    match.completed=false; match.winner=null;
    knockoutData.rounds = knockoutData.rounds.slice(0, r+1);
    knockoutData.champion=null;
    renderTournament();
}

function setLeagueResult(mid, scA, scB) {
    let m = leagueData.matches.find(x=>x.id===mid);
    if (!m) return;
    let a=parseInt(scA), b=parseInt(scB);
    if (isNaN(a)||isNaN(b)) return;
    m.scoreA=a; m.scoreB=b; m.played=true;
    renderTournament();
    if (allLeagueMatchesPlayed()) {
        let st = computeLeagueStandings();
        if (st.length) leagueData.champion = st[0].name;
        renderTournament();
    }
}
function editLeagueMatch(mid) {
    let m = leagueData.matches.find(x=>x.id===mid);
    if (m) { m.played=false; m.scoreA=null; m.scoreB=null; leagueData.champion=null; renderTournament(); }
}

// Render functions (abbreviated but full)
function renderTournament() {
    if (!tournamentGenerated) { tournamentView.innerHTML="<p>No tournament</p>"; winnerDisplay.innerHTML=""; return; }
    if (tournamentType==="knockout") renderKnockout(); else renderLeague();
}
function renderKnockout() {
    let html = `<div class="rounds-wrapper">`;
    knockoutData.rounds.forEach((round, rIdx)=>{
        let title = rIdx===0?"Round 1":(rIdx===knockoutData.rounds.length-1 && round.length===1?"FINAL":`Round ${rIdx+1}`);
        html+=`<div class="round-col"><div class="round-title">${title}</div>`;
        round.forEach((m, mIdx)=>{
            let t1disp = m.team1==="BYE"?"<span class='bye-text'>BYE</span>":m.team1;
            let t2disp = m.team2==="BYE"?"<span class='bye-text'>BYE</span>":m.team2;
            let resultHtml = "";
            if (m.completed && m.winner && !m.isBye) {
                resultHtml = `<div class="winner-badge">✅ ${m.winner} (${m.score1}-${m.score2}) <button class="small" onclick="editKnockoutMatch(${rIdx},${mIdx})">Edit</button></div>`;
            } else if (m.isBye && m.winner) {
                resultHtml = `<div class="winner-badge">BYE → ${m.winner}</div>`;
            } else if (!m.completed && !m.isBye) {
                resultHtml = `<div class="score-inputs"><input type="number" id="ks1_${rIdx}_${mIdx}" placeholder="S1"><span>-</span><input type="number" id="ks2_${rIdx}_${mIdx}" placeholder="S2"><button onclick="saveKnockoutResult(${rIdx},${mIdx})">Save</button></div>`;
            }
            html+=`<div class="match-card"><div class="match-teams"><span>${t1disp}</span> vs <span>${t2disp}</span></div>${resultHtml}</div>`;
        });
        html+=`</div>`;
    });
    html+=`</div>`;
    tournamentView.innerHTML = html;
    winnerDisplay.innerHTML = knockoutData.champion ? `<div class="champion-glow">🏆 CHAMPION: ${knockoutData.champion} 🏆</div>` : "";
}
function renderLeague() {
    let matchesHtml = `<h4>Fixtures</h4>`;
    leagueData.matches.forEach(m=>{
        let disp = m.played ? `<span>${m.scoreA}-${m.scoreB} <button onclick="editLeagueMatch(${m.id})">Edit</button></span>` : 
            `<div><input type="number" id="lsA_${m.id}" placeholder="A"><span>-</span><input type="number" id="lsB_${m.id}" placeholder="B"><button onclick="saveLeagueResult(${m.id})">Save</button></div>`;
        matchesHtml += `<div class="league-match"><strong>${m.teamA} vs ${m.teamB}</strong> ${disp}</div>`;
    });
    let standings = computeLeagueStandings();
    let table = `<h4>Standings</h4><table class="standings-table"><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>Pts</th></tr>`;
    standings.forEach(t=>{ table+=`<tr><td>${t.name}</td><td>${t.played}</td><td>${t.won}</td><td>${t.drawn}</td><td>${t.lost}</td><td>${t.gf}</td><td>${t.ga}</td><td>${t.points}</td></tr>`; });
    table+=`</table>`;
    tournamentView.innerHTML = matchesHtml + table;
    if (leagueData.champion) winnerDisplay.innerHTML = `<div class="champion-glow">🏆 LEAGUE WINNER: ${leagueData.champion} 🏆</div>`;
    else if (allLeagueMatchesPlayed()) winnerDisplay.innerHTML = `<div class="champion-glow">League Completed!</div>`;
    else winnerDisplay.innerHTML="";
}

window.saveKnockoutResult = function(r,m) {
    let s1 = document.getElementById(`ks1_${r}_${m}`).value;
    let s2 = document.getElementById(`ks2_${r}_${m}`).value;
    setKnockoutResult(r,m,s1,s2);
};
window.saveLeagueResult = function(mid) {
    let a = document.getElementById(`lsA_${mid}`).value;
    let b = document.getElementById(`lsB_${mid}`).value;
    setLeagueResult(mid,a,b);
};
window.editKnockoutMatch = editKnockoutMatch;
window.editLeagueMatch = editLeagueMatch;

// Random fill
function randomFill() {
    if (!tournamentGenerated) return;
    if (tournamentType==="knockout") {
        for (let r of knockoutData.rounds) {
            for (let m of r) {
                if (!m.completed && !m.isBye && m.team1!=="BYE") {
                    m.score1 = Math.floor(Math.random()*6);
                    m.score2 = Math.floor(Math.random()*6);
                    while(m.score1===m.score2) m.score2=Math.floor(Math.random()*6);
                    m.winner = m.score1>m.score2 ? m.team1 : m.team2;
                    m.completed=true;
                }
            }
        }
        renderTournament();
        advanceKnockout();
    } else {
        leagueData.matches.forEach(m=>{ if(!m.played){ m.scoreA=Math.floor(Math.random()*6); m.scoreB=Math.floor(Math.random()*6); m.played=true; } });
        renderTournament();
        if(allLeagueMatchesPlayed()){ let s=computeLeagueStandings(); if(s.length) leagueData.champion=s[0].name; renderTournament(); }
    }
}

// ------------------- LOCAL STORAGE (instead of Firebase) -------------------
function saveToLocalStorage() {
    const data = {
        teams, tournamentType, knockoutData, leagueData, tournamentGenerated,
        savedAt: new Date().toISOString()
    };
    localStorage.setItem("tournamentData", JSON.stringify(data));
    alert("✅ Tournament saved to browser (localStorage)!");
}

function loadFromLocalStorage() {
    const raw = localStorage.getItem("tournamentData");
    if (!raw) { alert("No saved data found."); return; }
    try {
        const data = JSON.parse(raw);
        teams = data.teams || [];
        tournamentType = data.tournamentType || "knockout";
        knockoutData = data.knockoutData || { rounds: [], champion: null };
        leagueData = data.leagueData || { matches: [], champion: null };
        tournamentGenerated = data.tournamentGenerated || false;
        updateTeamsUI();
        document.getElementById("tournamentType").value = tournamentType;
        if (tournamentGenerated) renderTournament();
        else resetTournament();
        alert("✅ Data loaded from browser!");
    } catch(e) { alert("Error loading data"); }
}

// Dark mode
darkModeBtn.onclick = () => {
    document.body.classList.toggle("dark");
    darkModeBtn.textContent = document.body.classList.contains("dark") ? "☀️ Light Mode" : "🌙 Dark Mode";
};

// Event listeners
addTeamBtn.onclick = addTeam;
generateBtn.onclick = generateTournament;
randomBtn.onclick = randomFill;
resetBtn.onclick = resetTournament;
saveLocalBtn.onclick = saveToLocalStorage;
loadLocalBtn.onclick = loadFromLocalStorage;

// Initial demo teams
teams = ["🏀 Lakers", "⚽ Barcelona", "🏈 Patriots", "⚾ Yankees"];
updateTeamsUI();
resetTournament();