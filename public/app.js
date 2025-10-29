// public/app.js
// PocketLoop front-end logic using Web Audio API

(() => {
    // Config
    const DEFAULT_ROWS = 4;
    const DEFAULT_COLS = 8;
  
    // DOM
    const padGrid = document.getElementById('padGrid');
    const bpmInput = document.getElementById('bpm');
    const synthTypeSelect = document.getElementById('synthType');
    const playBtn = document.getElementById('playBtn');
    const stopBtn = document.getElementById('stopBtn');
    const sessionNameInput = document.getElementById('sessionName');
    const saveBtn = document.getElementById('saveBtn');
    const sessionsList = document.getElementById('sessions');
    const stepsInput = document.getElementById('steps');
    const masterVol = document.getElementById('masterVol');
    const rowLabels = document.getElementById('rowLabels');
  
    // Audio setup
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    let audioCtx = null;
    let masterGain = null;
    let isPlaying = false;
    let currentStep = 0;
    let schedulerId = null;
  
    // Grid state
    let rows = DEFAULT_ROWS;
    let cols = DEFAULT_COLS;
    let grid = []; // array of rows, each row is array of 0/1
  
    function initGrid(r = DEFAULT_ROWS, c = DEFAULT_COLS, data = null) {
      rows = r;
      cols = c;
      grid = [];
      if (data && Array.isArray(data)) {
        // assume data is rows x cols; if mismatch, normalize
        for (let i = 0; i < rows; i++) {
          const row = [];
          for (let j = 0; j < cols; j++) {
            row.push(data[i] && data[i][j] ? 1 : 0);
          }
          grid.push(row);
        }
      } else {
        for (let i = 0; i < rows; i++) {
          grid.push(Array(cols).fill(0));
        }
      }
      renderGrid();
      renderRowLabels();
    }
  
    function renderRowLabels() {
      rowLabels.innerHTML = '';
      for (let r = 0; r < rows; r++) {
        const d = document.createElement('div');
        d.textContent = `Track ${r + 1}`;
        rowLabels.appendChild(d);
      }
    }
  
    function renderGrid() {
      padGrid.innerHTML = '';
      padGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(40px, 1fr))`;
      padGrid.classList.toggle('compact', cols > 16);
  
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const pad = document.createElement('div');
          pad.className = 'pad' + (grid[r][c] ? ' on' : '');
          pad.dataset.r = r;
          pad.dataset.c = c;
          pad.title = `Track ${r + 1} — Step ${c + 1}`;
          pad.addEventListener('click', () => {
            grid[r][c] = grid[r][c] ? 0 : 1;
            pad.classList.toggle('on', !!grid[r][c]);
          });
          padGrid.appendChild(pad);
        }
      }
    }
  
    function ensureAudio() {
      if (!audioCtx) {
        audioCtx = new AudioContext();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = Number(masterVol.value);
        masterGain.connect(audioCtx.destination);
      }
    }
  
    function createSynthNode(type, frequency) {
      // simple synth: oscillator -> envelope -> gain -> master
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
  
      // simple envelope
      const now = audioCtx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(1.0, now + 0.01); // attack
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18); // release
  
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      // stop after a short time
      osc.stop(now + 0.25);
      // cleanup
      osc.onended = () => {
        try { gain.disconnect(); osc.disconnect(); } catch (e) {}
      };
      return { osc, gain };
    }
  
    function frequencyForTrack(trackIndex) {
      // map track index to frequency for variety
      const base = 110; // A2
      return base * Math.pow(2, trackIndex / 12);
    }
  
    function scheduleStep() {
      if (!isPlaying || !audioCtx) return;
      const bpm = Number(bpmInput.value) || 120;
      const steps = Number(stepsInput.value) || cols;
      const stepDuration = (60 / bpm) / (steps / cols); // seconds per column
      // highlight current step
      updateStepVisual(currentStep);
  
      // play instruments for the current step
      for (let r = 0; r < rows; r++) {
        if (grid[r][currentStep]) {
          const freq = frequencyForTrack(r);
          createSynthNode(synthTypeSelect.value, freq);
        }
      }
  
      currentStep = (currentStep + 1) % cols;
      // schedule next
      schedulerId = setTimeout(scheduleStep, stepDuration * 1000);
    }
  
    function updateStepVisual(step) {
      const pads = padGrid.querySelectorAll('.pad');
      pads.forEach((el, idx) => {
        const col = idx % cols;
        if (col === step) {
          el.classList.add('step');
        } else {
          el.classList.remove('step');
        }
      });
    }
  
    function startPlayback() {
      ensureAudio();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      isPlaying = true;
      playBtn.disabled = true;
      stopBtn.disabled = false;
      currentStep = 0;
      scheduleStep();
    }
  
    function stopPlayback() {
      isPlaying = false;
      playBtn.disabled = false;
      stopBtn.disabled = true;
      clearTimeout(schedulerId);
      updateStepVisual(-1);
    }
  
    // Save / Load sessions via API
    async function fetchSessions() {
      try {
        const res = await fetch('/api/sessions');
        const arr = await res.json();
        renderSessionsList(arr);
      } catch (err) {
        console.error('Erro ao buscar sessões', err);
      }
    }
  
    function renderSessionsList(list) {
      sessionsList.innerHTML = '';
      if (!Array.isArray(list) || list.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'Nenhuma sessão salva';
        sessionsList.appendChild(li);
        return;
      }
      list.forEach(item => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        left.textContent = `${item.name} · ${new Date(item.createdAt).toLocaleString()}`;
        const right = document.createElement('span');
  
        const loadBtn = document.createElement('button');
        loadBtn.textContent = '⤓';
        loadBtn.title = 'Carregar';
        loadBtn.addEventListener('click', () => loadSession(item.id));
  
        const delBtn = document.createElement('button');
        delBtn.textContent = '✖';
        delBtn.title = 'Deletar';
        delBtn.addEventListener('click', () => deleteSession(item.id));
  
        right.appendChild(loadBtn);
        right.appendChild(delBtn);
  
        li.appendChild(left);
        li.appendChild(right);
        sessionsList.appendChild(li);
      });
    }
  
    async function loadSession(id) {
      try {
        const res = await fetch(`/api/sessions/${id}`);
        if (!res.ok) throw new Error('Não encontrado');
        const s = await res.json();
        stepsInput.value = (s.grid && s.grid.cols) ? s.grid.cols : cols;
        // reinit with session's grid size and data
        const r = s.grid.rows || rows;
        const c = s.grid.cols || cols;
        initGrid(r, c, s.grid.data || s.grid.data);
        bpmInput.value = s.bpm || bpmInput.value;
        synthTypeSelect.value = s.synth?.type || synthTypeSelect.value;
        alert(`Sessão "${s.name}" carregada.`);
      } catch (err) {
        console.error('Falha ao carregar sessão', err);
        alert('Falha ao carregar sessão.');
      }
    }
  
    async function deleteSession(id) {
      if (!confirm('Deletar essa sessão?')) return;
      try {
        const res = await fetch(`/api/sessions/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Erro ao deletar');
        await fetchSessions();
      } catch (err) {
        console.error('Erro ao deletar', err);
        alert('Erro ao deletar sessão.');
      }
    }
  
    async function saveSession() {
      const name = sessionNameInput.value.trim();
      if (!name) {
        alert('Digite um nome para a sessão.');
        return;
      }
      const payload = {
        name,
        bpm: Number(bpmInput.value) || 120,
        grid: {
          rows,
          cols,
          data: grid
        },
        synth: {
          type: synthTypeSelect.value
        }
      };
      try {
        const res = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Save failed');
        }
        sessionNameInput.value = '';
        await fetchSessions();
        alert('Sessão salva!');
      } catch (err) {
        console.error('Erro ao salvar', err);
        alert('Erro ao salvar sessão.');
      }
    }
  
    // UI wiring
    playBtn.addEventListener('click', () => {
      // resume audio context if needed by user gesture
      if (!audioCtx) ensureAudio();
      startPlayback();
    });
  
    stopBtn.addEventListener('click', stopPlayback);
  
    bpmInput.addEventListener('change', () => {
      // tempo ajusta no próximo step
    });
  
    synthTypeSelect.addEventListener('change', () => {
      // muda timbre no próximo passo
    });
  
    stepsInput.addEventListener('change', () => {
      const newCols = Number(stepsInput.value) || cols;
      // rebuild grid keeping leftmost data
      const newGrid = [];
      for (let r = 0; r < rows; r++) {
        const row = [];
        for (let c = 0; c < newCols; c++) {
          row.push(grid[r][c] ? 1 : 0);
        }
        newGrid.push(row);
      }
      cols = newCols;
      grid = newGrid;
      renderGrid();
    });
  
    masterVol.addEventListener('input', () => {
      if (masterGain) masterGain.gain.value = Number(masterVol.value);
    });
  
    saveBtn.addEventListener('click', saveSession);
  
    // keyboard shortcuts: space play/stop, s save
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (isPlaying) stopPlayback(); else startPlayback();
      }
      if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        saveSession();
      }
    });
  
    // init default
    initGrid(DEFAULT_ROWS, DEFAULT_COLS);
    fetchSessions();
  
    // small friendliness: unlock audio on first click anywhere
    document.body.addEventListener('click', function unlock() {
      if (!audioCtx) {
        try {
          ensureAudio();
          // create silent buffer to unlock on mobile browsers if needed
          const b = audioCtx.createBuffer(1, 1, 22050);
          const src = audioCtx.createBufferSource();
          src.buffer = b;
          src.connect(masterGain);
          src.start(0);
          src.stop(0);
        } catch (e) {}
      }
      document.body.removeEventListener('click', unlock);
    }, { once: true });
  })();
  