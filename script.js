
const BASE_URL = 'https://pokeapi.co/api/v2/';

let perfiles = JSON.parse(localStorage.getItem('pb_perfiles')) || [];
let pokemonCache = JSON.parse(localStorage.getItem('pb_cache_poke')) || {};

let perfilActivo = null;
let equipoActivoIndex = null;


let batallaState = {
  jugadorEquipo: [],
  rivalEquipo: [],
  jugadorIndex: 0,
  rivalIndex: 0
};


async function getPokemonData(nombreOrId) {
  const query = nombreOrId.toString().toLowerCase().trim();
  

  if (pokemonCache[query]) {
    return pokemonCache[query];
  }


  try {
    const res = await fetch(`${BASE_URL}pokemon/${query}`);
    if (!res.ok) throw new Error('Pokémon no encontrado');
    const data = await res.json();

   
    const movesPromesas = data.moves.slice(0, 4).map(m => fetch(m.move.url).then(r => r.json()));
    const movesData = await Promise.all(movesPromesas);

    const movimientosProcesados = movesData.map(m => ({
      nombre: m.name,
      power: m.power !== null ? m.power : 40 // Fallback a 40 si power es null
    }));

    const pokemonFormateado = {
      id: data.id,
      nombre: data.name,
      sprite: data.sprites.front_default,
      hpMax: data.stats.find(s => s.stat.name === 'hp').base_stat,
      hpActual: data.stats.find(s => s.stat.name === 'hp').base_stat,
      ataque: data.stats.find(s => s.stat.name === 'attack').base_stat,
      defensa: data.stats.find(s => s.stat.name === 'defense').base_stat,
      velocidad: data.stats.find(s => s.stat.name === 'speed').base_stat,
      movimientos: movimientosProcesados
    };

  
    pokemonCache[query] = pokemonFormateado;
    pokemonCache[data.name] = pokemonFormateado; 
    localStorage.setItem('pb_cache_poke', JSON.stringify(pokemonCache));

    return pokemonFormateado;
  } catch (err) {
    mostrarError(err.message);
    return null;
  }
}


function cambiarVista(vistaId) {
  document.querySelectorAll('.vista-sec').forEach(sec => sec.classList.add('hidden'));
  document.getElementById(vistaId).classList.remove('hidden');
}

function mostrarError(mensaje) {
  const box = document.getElementById('mensaje-error');
  box.textContent = mensaje;
  box.classList.remove('hidden');
  setTimeout(() => box.classList.add('hidden'), 4000);
}


function renderPerfiles() {
  const cont = document.getElementById('lista-perfiles');
  cont.innerHTML = '';

  perfiles.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'card-item';
    card.innerHTML = `
      <h4>${p.nombre}</h4>
      <p>Equipos: ${p.equipos.length}</p>
      <button onclick="seleccionarPerfil(${idx})">Seleccionar</button>
    `;
    cont.appendChild(card);
  });
}

function seleccionarPerfil(index) {
  perfilActivo = perfiles[index];
  document.getElementById('perfil-activo-info').textContent = `Entrenador: ${perfilActivo.nombre}`;
  renderEquipos();
  cambiarVista('sec-equipos');
}


function renderEquipos() {
  const cont = document.getElementById('lista-equipos');
  cont.innerHTML = '';

  perfilActivo.equipos.forEach((eq, idx) => {
    const card = document.createElement('div');
    card.className = 'equipo-card';
    
    let pokesHTML = eq.pokemons.map(p => `
      <div class="poke-slot">
        <img src="${p.sprite}" alt="${p.nombre}">
        <p><strong>${p.nombre}</strong></p>
        <p>HP: ${p.hpMax} | ATK: ${p.ataque}</p>
      </div>
    `).join('');

    card.innerHTML = `
      <h3>${eq.nombre} (${eq.pokemons.length}/6)</h3>
      <div class="pokemon-grid">${pokesHTML}</div>
      <br>
      ${eq.pokemons.length < 6 ? `<button onclick="abrirBuscarPoke(${idx})">+ Agregar Pokémon</button>` : ''}
      ${eq.pokemons.length > 0 ? `<button onclick="iniciarBatalla(${idx})" style="background:#27ae60">Iniciar Duelo</button>` : ''}
    `;
    cont.appendChild(card);
  });
}

function abrirBuscarPoke(equipoIdx) {
  equipoActivoIndex = equipoIdx;
  document.getElementById('resultado-pokemon').classList.add('hidden');
  cambiarVista('sec-busqueda');
}

function calcularDano(poder, ataque, defensa) {
  return Math.floor((poder * ataque) / defensa * 0.5);
}

async function iniciarBatalla(equipoIdx) {
  const equipoJugadorOriginal = perfilActivo.equipos[equipoIdx].pokemons;
  

  batallaState.jugadorEquipo = JSON.parse(JSON.stringify(equipoJugadorOriginal));
  batallaState.jugadorIndex = 0;

  
  const rival1 = await getPokemonData('pikachu');
  const rival2 = await getPokemonData('charizard');
  batallaState.rivalEquipo = [JSON.parse(JSON.stringify(rival1)), JSON.parse(JSON.stringify(rival2))];
  batallaState.rivalIndex = 0;

  document.getElementById('log-batalla').innerHTML = '';
  logBatalla('¡Comienza el duelo!');
  
  actualizarPantallaDuelo();
  cambiarVista('sec-duelo');
}

function actualizarPantallaDuelo() {
  const jug = batallaState.jugadorEquipo[batallaState.jugadorIndex];
  const riv = batallaState.rivalEquipo[batallaState.rivalIndex];


  document.getElementById('jugador-sprite').src = jug.sprite;
  document.getElementById('jugador-nombre').textContent = jug.nombre.toUpperCase();
  document.getElementById('jugador-hp-texto').textContent = `${jug.hpActual}/${jug.hpMax} HP`;
  document.getElementById('jugador-hp-bar').style.width = `${(jug.hpActual / jug.hpMax) * 100}%`;


  document.getElementById('rival-sprite').src = riv.sprite;
  document.getElementById('rival-nombre').textContent = riv.nombre.toUpperCase();
  document.getElementById('rival-hp-texto').textContent = `${riv.hpActual}/${riv.hpMax} HP`;
  document.getElementById('rival-hp-bar').style.width = `${(riv.hpActual / riv.hpMax) * 100}%`;

  const pnl = document.getElementById('panel-movimientos');
  pnl.innerHTML = '';
  
  jug.movimientos.forEach(mov => {
    const btn = document.createElement('button');
    btn.className = 'btn-move';
    btn.textContent = `${mov.nombre} (${mov.power} PWR)`;
    btn.onclick = () => ejecutarTurno(mov);
    pnl.appendChild(btn);
  });
}

function ejecutarTurno(movJugador) {
  const jug = batallaState.jugadorEquipo[batallaState.jugadorIndex];
  const riv = batallaState.rivalEquipo[batallaState.rivalIndex];

 
  const danoJug = calcularDano(movJugador.power, jug.ataque, riv.defensa);
  riv.hpActual = Math.max(0, riv.hpActual - danoJug);
  logBatalla(`${jug.nombre} usó ${movJugador.nombre} e hizo ${danoJug} de daño.`);


  if (riv.hpActual === 0) {
    logBatalla(`¡${riv.nombre} del rival se ha debilitado!`);
    batallaState.rivalIndex++;

    if (batallaState.rivalIndex >= batallaState.rivalEquipo.length) {
      logBatalla('¡HAS GANADO EL DUELO!');
      document.getElementById('panel-movimientos').innerHTML = '<h3>¡Victoria!</h3>';
      return;
    } else {
      logBatalla(`El rival envía a ${batallaState.rivalEquipo[batallaState.rivalIndex].nombre}.`);
      actualizarPantallaDuelo();
      return;
    }
  }

 
  const movRival = riv.movimientos[Math.floor(Math.random() * riv.movimientos.length)];
  const danoRiv = calcularDano(movRival.power, riv.ataque, jug.defensa);
  jug.hpActual = Math.max(0, jug.hpActual - danoRiv);
  logBatalla(`${riv.nombre} enemigo usó ${movRival.nombre} e hizo ${danoRiv} de daño.`);

 
  if (jug.hpActual === 0) {
    logBatalla(`¡Tu ${jug.nombre} se ha debilitado!`);
    batallaState.jugadorIndex++;

    if (batallaState.jugadorIndex >= batallaState.jugadorEquipo.length) {
      logBatalla('¡HAS PERDIDO EL DUELO!');
      document.getElementById('panel-movimientos').innerHTML = '<h3>Derrota...</h3>';
      return;
    } else {
      logBatalla(`Envías a ${batallaState.jugadorEquipo[batallaState.jugadorIndex].nombre}.`);
    }
  }

  actualizarPantallaDuelo();
}

function logBatalla(texto) {
  const box = document.getElementById('log-batalla');
  box.innerHTML += `<p>> ${texto}</p>`;
  box.scrollTop = box.scrollHeight;
}

document.addEventListener('DOMContentLoaded', () => {
  renderPerfiles();

 
  document.getElementById('btn-crear-perfil').addEventListener('click', () => {
    const input = document.getElementById('nuevo-perfil-nombre');
    if (!input.value.trim()) return;

    perfiles.push({ nombre: input.value.trim(), equipos: [] });
    localStorage.setItem('pb_perfiles', JSON.stringify(perfiles));
    input.value = '';
    renderPerfiles();
  });

  
  document.getElementById('btn-crear-equipo').addEventListener('click', () => {
    const input = document.getElementById('nuevo-equipo-nombre');
    if (!input.value.trim()) return;

    perfilActivo.equipos.push({ nombre: input.value.trim(), pokemons: [] });
    localStorage.setItem('pb_perfiles', JSON.stringify(perfiles));
    input.value = '';
    renderEquipos();
  });

 
  document.getElementById('btn-buscar-pokemon').addEventListener('click', async () => {
    const query = document.getElementById('input-pokemon-search').value;
    if (!query) return;

    const poke = await getPokemonData(query);
    if (poke) {
      const resContainer = document.getElementById('resultado-pokemon');
      resContainer.classList.remove('hidden');
      resContainer.innerHTML = `
        <h3>${poke.nombre.toUpperCase()}</h3>
        <img src="${poke.sprite}">
        <p>HP: ${poke.hpMax} | ATK: ${poke.ataque} | DEF: ${poke.defensa}</p>
        <button id="btn-confirmar-agregar">Agregar al Equipo</button>
      `;

      document.getElementById('btn-confirmar-agregar').onclick = () => {
        perfilActivo.equipos[equipoActivoIndex].pokemons.push(poke);
        localStorage.setItem('pb_perfiles', JSON.stringify(perfiles));
        renderEquipos();
        cambiarVista('sec-equipos');
      };
    }
  });

 
  document.getElementById('btn-volver-perfiles').addEventListener('click', () => cambiarVista('sec-perfiles'));
  document.getElementById('btn-volver-equipos').addEventListener('click', () => cambiarVista('sec-equipos'));
  document.getElementById('btn-abandonar-duelo').addEventListener('click', () => cambiarVista('sec-equipos'));
});