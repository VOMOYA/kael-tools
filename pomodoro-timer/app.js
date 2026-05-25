// AeroFocus - Pomodoro Timer Logic & Sound Synthesizer

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------
    // 1. DOM要素の取得
    // ----------------------------------------------------
    const timerTime = document.getElementById('timer-time');
    const timerLabel = document.getElementById('timer-label');
    const btnPlayPause = document.getElementById('btn-play-pause');
    const playPauseText = document.getElementById('play-pause-text');
    const btnSkip = document.getElementById('btn-skip');
    const btnReset = document.getElementById('btn-reset');
    const activeTaskName = document.getElementById('active-task-name');
    
    // モードタブ
    const modeTabs = document.querySelectorAll('.tab-btn');
    
    // 円形プログレスバー
    const circleProgress = document.querySelector('.circle-progress');
    const circleCircumference = 2 * Math.PI * 88; // 2 * pi * r = 552.92

    // アンビエント音
    const ambientBtns = document.querySelectorAll('.ambient-btn');
    const ambientVolume = document.getElementById('ambient-volume');
    const volumeValText = document.getElementById('volume-val');

    // タスク管理
    const taskForm = document.getElementById('task-form');
    const taskInput = document.getElementById('task-input');
    const taskList = document.getElementById('task-list');

    // 設定モーダル
    const btnSettings = document.getElementById('btn-settings');
    const modalSettings = document.getElementById('modal-settings');
    const btnSaveSettings = document.getElementById('btn-save-settings');
    const cfgPomodoro = document.getElementById('cfg-pomodoro');
    const cfgShort = document.getElementById('cfg-short');
    const cfgLong = document.getElementById('cfg-long');
    const cfgPomodoroVal = document.getElementById('cfg-pomodoro-val');
    const cfgShortVal = document.getElementById('cfg-short-val');
    const cfgLongVal = document.getElementById('cfg-long-val');
    const cfgAutoBreak = document.getElementById('cfg-auto-break');
    const cfgAutoPomodoro = document.getElementById('cfg-auto-pomodoro');
    const cfgSoundAlert = document.getElementById('cfg-sound-alert');
    const themeBtns = document.querySelectorAll('.theme-btn');

    // 統計モーダル
    const btnStats = document.getElementById('btn-stats');
    const modalStats = document.getElementById('modal-stats');
    const btnResetStats = document.getElementById('btn-reset-stats');
    const statCount = document.getElementById('stat-count');
    const statTime = document.getElementById('stat-time');
    const statTasks = document.getElementById('stat-tasks');
    const statProgressBar = document.getElementById('stat-progress-bar');
    const statProgressPercent = document.getElementById('stat-progress-percent');

    // モーダル共通閉じるボタン
    const btnCloseModals = document.querySelectorAll('.btn-close-modal');

    // ----------------------------------------------------
    // 2. アプリケーション状態 (State)
    // ----------------------------------------------------
    let timerInterval = null;
    let isRunning = false;
    let currentMode = 'pomodoro'; // 'pomodoro', 'shortBreak', 'longBreak'
    let timeLeft = 25 * 60;
    let totalDuration = 25 * 60;
    
    // 設定デフォルト値
    let settings = {
        pomodoro: 25,
        shortBreak: 5,
        longBreak: 15,
        autoBreak: false,
        autoPomodoro: false,
        soundAlert: true,
        theme: 'tomato'
    };

    // 統計デフォルト値
    let stats = {
        count: 0,
        time: 0,
        completedTasks: 0
    };

    // タスク配列
    let tasks = [];
    let activeTaskId = null;

    // ----------------------------------------------------
    // 3. Web Audio API サウンドジェネレーター
    // ----------------------------------------------------
    let audioCtx = null;
    let ambientSource = null;
    let ambientGainNode = null;
    let currentAmbientType = 'none';

    // AudioContextを安全に初期化
    function initAudioContext() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    // 1. チャイム・アラート音の合成 (Synth alerts)
    function playChime(type) {
        if (!settings.soundAlert) return;
        initAudioContext();

        const now = audioCtx.currentTime;
        
        if (type === 'start') {
            // 上昇するオシレーターアルペジオ (ド・ミ・ソ・ド)
            const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
            notes.forEach((freq, index) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + index * 0.08);
                
                gain.gain.setValueAtTime(0, now + index * 0.08);
                gain.gain.linearRampToValueAtTime(0.12, now + index * 0.08 + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.25);
                
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.start(now + index * 0.08);
                osc.stop(now + index * 0.08 + 0.3);
            });
        } else if (type === 'complete') {
            // 美しい残響付きのドミソ和音 (C5, E5, G5, C6) + 包み込むようなサイン波
            const freqs = [523.25, 659.25, 783.99, 1046.50];
            freqs.forEach((freq, index) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                
                // 和音にわずかなディレイ(時間差)をつけてプレミアム感を演出
                const delay = index * 0.04;
                
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.08, now + delay + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.8);
                
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                
                osc.start(now + delay);
                osc.stop(now + delay + 2.0);
            });
        }
    }

    // 2. ノイズバッファの生成 (ホワイトノイズ / ブラウンノイズ / 疑似雨音)
    function createNoiseBuffer(type) {
        initAudioContext();
        const bufferSize = 3 * audioCtx.sampleRate; // 3秒のループ
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);

        if (type === 'white') {
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
        } else if (type === 'brown') {
            let lastOut = 0.0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                // 一次積分フィルタで高音を減衰させ、深いブラウンノイズにする
                data[i] = (lastOut + (0.02 * white)) / 1.02;
                lastOut = data[i];
                data[i] *= 3.5; // 音量の補正
            }
        } else if (type === 'rain') {
            let lastOut = 0.0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                // ベースとなる雨のくぐもった音 (ブラウンノイズ風)
                let brown = (lastOut + (0.025 * white)) / 1.025;
                lastOut = brown;
                
                // 雨粒が跳ねるパチパチ音 (極めて稀な鋭いインパルス)
                let drop = 0;
                if (Math.random() < 0.0008) {
                    // ランダムな強さのスパイクを付与
                    drop = (Math.random() * 2 - 1) * 0.18;
                }
                
                data[i] = brown * 2.2 + drop;
            }
        }

        return buffer;
    }

    // 3. 環境音の再生とフェード制御
    function playAmbientSound(type) {
        initAudioContext();

        // 既に同じ音が鳴っている場合は何もしない
        if (currentAmbientType === type) return;

        // フェードアウトしながら既存のソースを停止
        stopAmbientSound();

        currentAmbientType = type;
        if (type === 'none') return;

        const buffer = createNoiseBuffer(type);
        ambientSource = audioCtx.createBufferSource();
        ambientSource.buffer = buffer;
        ambientSource.loop = true;

        // ボリューム制御用ゲインノード
        ambientGainNode = audioCtx.createGain();
        const volume = parseFloat(ambientVolume.value);
        
        // 優しいフェードイン
        ambientGainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        ambientGainNode.gain.linearRampToValueAtTime(volume * 0.15, audioCtx.currentTime + 1.0); // 最大音量を控えめに調整

        // 接続
        ambientSource.connect(ambientGainNode);
        ambientGainNode.connect(audioCtx.destination);

        // 再生開始
        ambientSource.start(0);
    }

    function stopAmbientSound() {
        if (ambientSource && ambientGainNode) {
            const oldSource = ambientSource;
            const oldGain = ambientGainNode;
            
            // 優しいフェードアウト
            const now = audioCtx.currentTime;
            oldGain.gain.setValueAtTime(oldGain.gain.value, now);
            oldGain.gain.linearRampToValueAtTime(0.0, now + 0.8);
            
            setTimeout(() => {
                try {
                    oldSource.stop();
                    oldSource.disconnect();
                    oldGain.disconnect();
                } catch(e) {
                    // すでに停止している場合の例外キャッチ
                }
            }, 900);
            
            ambientSource = null;
            ambientGainNode = null;
        }
        currentAmbientType = 'none';
    }

    // ----------------------------------------------------
    // 4. データ永続化 (LocalStorage)
    // ----------------------------------------------------
    function loadData() {
        const savedSettings = localStorage.getItem('af_settings');
        if (savedSettings) {
            settings = { ...settings, ...JSON.parse(savedSettings) };
        }
        
        const savedStats = localStorage.getItem('af_stats');
        if (savedStats) {
            stats = { ...stats, ...JSON.parse(savedStats) };
        }

        const savedTasks = localStorage.getItem('af_tasks');
        if (savedTasks) {
            tasks = JSON.parse(savedTasks);
        }

        // UI反映
        applySettingsUI();
        applyTheme(settings.theme);
        renderTasks();
        updateStatsUI();
        resetTimer(false); // タイマー初期化
    }

    function saveData() {
        localStorage.setItem('af_settings', JSON.stringify(settings));
        localStorage.setItem('af_stats', JSON.stringify(stats));
        localStorage.setItem('af_tasks', JSON.stringify(tasks));
    }

    // ----------------------------------------------------
    // 5. タイマーロジック & 描画
    // ----------------------------------------------------
    function updateTimerDisplay() {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        const displayString = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        timerTime.textContent = displayString;

        // ブラウザのタイトルバー（タブ名）も更新して実用性を向上
        const modeLabel = currentMode === 'pomodoro' ? '集中中' : '休憩中';
        document.title = `${displayString} [${modeLabel}] | AeroFocus`;

        // 円形プログレスバーの更新
        const progress = timeLeft / totalDuration;
        const offset = circleCircumference * (1 - progress);
        circleProgress.style.strokeDashoffset = offset;
    }

    function setMode(mode, userInitiated = true) {
        if (userInitiated) {
            pauseTimer();
        }

        currentMode = mode;
        
        // タブボタンのアクティブ状態を変更
        modeTabs.forEach(btn => {
            if (btn.dataset.mode === mode) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // ラベルテキストと初期時間の設定
        if (mode === 'pomodoro') {
            totalDuration = settings.pomodoro * 60;
            timerLabel.textContent = '集中しましょう';
        } else if (mode === 'shortBreak') {
            totalDuration = settings.shortBreak * 60;
            timerLabel.textContent = '軽い休息';
        } else if (mode === 'longBreak') {
            totalDuration = settings.longBreak * 60;
            timerLabel.textContent = '深いリラックス';
        }

        timeLeft = totalDuration;
        updateTimerDisplay();
    }

    function startTimer() {
        if (isRunning) return;
        
        initAudioContext();
        playChime('start');
        
        isRunning = true;
        btnPlayPause.classList.add('active');
        playPauseText.textContent = 'PAUSE';
        
        // アイコンの切り替え
        btnPlayPause.querySelector('.icon-play').classList.add('hidden');
        btnPlayPause.querySelector('.icon-pause').classList.remove('hidden');

        // バックグラウンドでも安定して動くインターバル
        timerInterval = setInterval(() => {
            if (timeLeft > 0) {
                timeLeft--;
                updateTimerDisplay();
            } else {
                handleSessionComplete();
            }
        }, 1000);
    }

    function pauseTimer() {
        if (!isRunning) return;
        
        isRunning = false;
        btnPlayPause.classList.remove('active');
        playPauseText.textContent = 'START';
        
        btnPlayPause.querySelector('.icon-play').classList.remove('hidden');
        btnPlayPause.querySelector('.icon-pause').classList.add('hidden');

        clearInterval(timerInterval);
        timerInterval = null;
    }

    function resetTimer(stop = true) {
        if (stop) {
            pauseTimer();
        }
        setMode(currentMode, false);
    }

    function skipSession() {
        pauseTimer();
        handleSessionComplete(true); // スキップ時は完了アラートを鳴らさずに次のモードへ移行
    }

    function handleSessionComplete(skipped = false) {
        pauseTimer();

        if (!skipped) {
            playChime('complete');
            
            // ポモドーロセッション完了時の処理
            if (currentMode === 'pomodoro') {
                stats.count++;
                stats.time += settings.pomodoro;
                
                // アクティブなタスクがある場合はそのタスクのポモドーロ完了数をカウント
                if (activeTaskId) {
                    const task = tasks.find(t => t.id === activeTaskId);
                    if (task) {
                        task.completedPomodoros++;
                        renderTasks();
                    }
                }
                
                updateStatsUI();
                saveData();
            }
        }

        // 次のモードを自動決定
        let nextMode = 'pomodoro';
        if (currentMode === 'pomodoro') {
            // 4回完了ごとにロングブレイクへ
            if (stats.count > 0 && stats.count % 4 === 0) {
                nextMode = 'longBreak';
            } else {
                nextMode = 'shortBreak';
            }
        } else {
            nextMode = 'pomodoro';
        }

        setMode(nextMode, false);

        // 自動開始設定のチェック
        if (nextMode === 'pomodoro' && settings.autoPomodoro) {
            setTimeout(startTimer, 1000);
        } else if (nextMode !== 'pomodoro' && settings.autoBreak) {
            setTimeout(startTimer, 1000);
        }
    }

    // ----------------------------------------------------
    // 6. タスク管理機能
    // ----------------------------------------------------
    function renderTasks() {
        taskList.innerHTML = '';
        
        tasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''} ${task.id === activeTaskId ? 'selected' : ''}`;
            li.dataset.id = task.id;

            li.innerHTML = `
                <div class="task-item-left">
                    <button class="checkbox-btn ${task.completed ? 'checked' : ''}" title="完了状態を切り替え">
                        ${task.completed ? '<i data-lucide="check"></i>' : ''}
                    </button>
                    <span class="task-item-text">${escapeHTML(task.name)}</span>
                </div>
                <div class="task-item-right">
                    <span class="task-pomo-count">🍅 ${task.completedPomodoros}</span>
                    <button class="btn-delete-task" title="削除">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            `;

            // タスクアイテム自体のクリック (選択アクション)
            li.addEventListener('click', (e) => {
                // チェックボックスや削除ボタンのクリックは除外
                if (e.target.closest('.checkbox-btn') || e.target.closest('.btn-delete-task')) return;
                
                if (task.completed) return; // 完了済みのタスクは選択不可
                
                selectTask(task.id);
            });

            // チェックボックスクリック
            const checkboxBtn = li.querySelector('.checkbox-btn');
            checkboxBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleTaskComplete(task.id);
            });

            // 削除ボタンクリック
            const deleteBtn = li.querySelector('.btn-delete-task');
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteTask(task.id);
            });

            taskList.appendChild(li);
        });

        // Lucideアイコンの再適用
        lucide.createIcons();

        // アクティブタスク名のバー表示の更新
        updateActiveTaskBar();
    }

    function selectTask(id) {
        if (activeTaskId === id) {
            activeTaskId = null; // トグルで選択解除
        } else {
            activeTaskId = id;
        }
        
        saveData();
        renderTasks();
    }

    function toggleTaskComplete(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            
            // 完了状態になったタスクがアクティブな場合は、選択を解除
            if (task.completed && activeTaskId === id) {
                activeTaskId = null;
            }

            // 完了数を集計
            stats.completedTasks = tasks.filter(t => t.completed).length;
            
            saveData();
            renderTasks();
            updateStatsUI();
        }
    }

    function deleteTask(id) {
        tasks = tasks.filter(t => t.id !== id);
        if (activeTaskId === id) {
            activeTaskId = null;
        }
        
        // 完了数を再計算
        stats.completedTasks = tasks.filter(t => t.completed).length;

        saveData();
        renderTasks();
        updateStatsUI();
    }

    function updateActiveTaskBar() {
        const activeTask = tasks.find(t => t.id === activeTaskId);
        if (activeTask && !activeTask.completed) {
            activeTaskName.textContent = activeTask.name;
            activeTaskName.classList.remove('no-task');
        } else {
            activeTaskName.textContent = 'タスクが選択されていません';
            activeTaskName.classList.add('no-task');
            activeTaskId = null;
        }
    }

    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = taskInput.value.trim();
        if (!name) return;

        const newTask = {
            id: Date.now().toString(),
            name: name,
            completed: false,
            completedPomodoros: 0
        };

        tasks.push(newTask);
        taskInput.value = '';

        // 最初の未完了タスクなら自動選択
        if (!activeTaskId) {
            activeTaskId = newTask.id;
        }

        saveData();
        renderTasks();
    });

    // ----------------------------------------------------
    // 7. モーダル表示と設定・統計機能
    // ----------------------------------------------------
    function openModal(modal) {
        modal.classList.add('show');
    }

    function closeModal(modal) {
        modal.classList.remove('show');
    }

    // 設定ダイアログのUIへの読み込み
    function applySettingsUI() {
        cfgPomodoro.value = settings.pomodoro;
        cfgShort.value = settings.shortBreak;
        cfgLong.value = settings.longBreak;
        
        cfgPomodoroVal.textContent = `${settings.pomodoro}分`;
        cfgShortVal.textContent = `${settings.shortBreak}分`;
        cfgLongVal.textContent = `${settings.longBreak}分`;

        cfgAutoBreak.checked = settings.autoBreak;
        cfgAutoPomodoro.checked = settings.autoPomodoro;
        cfgSoundAlert.checked = settings.soundAlert;

        // テーマピッカーのアクティブ状態
        themeBtns.forEach(btn => {
            if (btn.dataset.theme === settings.theme) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // 統計情報のUI反映
    function updateStatsUI() {
        statCount.textContent = stats.count;
        statTime.textContent = `${stats.time}分`;
        statTasks.textContent = stats.completedTasks;

        // 今日の進捗目標バー (例: 目標4ポモドーロ)
        const target = 4;
        const progressPercent = Math.min((stats.count / target) * 100, 100);
        statProgressBar.style.width = `${progressPercent}%`;
        statProgressPercent.textContent = `${Math.round(progressPercent)}%`;
    }

    // テーマ切り替え
    function applyTheme(themeName) {
        document.body.className = ''; // クラスリセット
        document.body.classList.add(`theme-${themeName}`);
        settings.theme = themeName;
    }

    // 設定スライダーの値変更時
    cfgPomodoro.addEventListener('input', (e) => { cfgPomodoroVal.textContent = `${e.target.value}分`; });
    cfgShort.addEventListener('input', (e) => { cfgShortVal.textContent = `${e.target.value}分`; });
    cfgLong.addEventListener('input', (e) => { cfgLongVal.textContent = `${e.target.value}分`; });

    // テーマ選択ボタンのクリック
    themeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            themeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            applyTheme(btn.dataset.theme);
        });
    });

    // 設定保存ボタン
    btnSaveSettings.addEventListener('click', () => {
        settings.pomodoro = parseInt(cfgPomodoro.value);
        settings.shortBreak = parseInt(cfgShort.value);
        settings.longBreak = parseInt(cfgLong.value);
        settings.autoBreak = cfgAutoBreak.checked;
        settings.autoPomodoro = cfgAutoPomodoro.checked;
        settings.soundAlert = cfgSoundAlert.checked;

        saveData();
        closeModal(modalSettings);
        
        // タイマーのリセット（セッション時間を適用）
        resetTimer(true);
    });

    // 統計リセットボタン
    btnResetStats.addEventListener('click', () => {
        if (confirm('統計データをリセットしてもよろしいですか？')) {
            stats.count = 0;
            stats.time = 0;
            stats.completedTasks = 0;
            updateStatsUI();
            saveData();
        }
    });

    // ----------------------------------------------------
    // 8. イベントリスナー定義
    // ----------------------------------------------------
    
    // タイマー操作
    btnPlayPause.addEventListener('click', () => {
        if (isRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    });

    btnSkip.addEventListener('click', () => {
        if (confirm('現在のセッションをスキップして次のセッションに移動しますか？')) {
            skipSession();
        }
    });

    btnReset.addEventListener('click', () => {
        if (confirm('タイマーを現在のセッションの最初からリセットしますか？')) {
            resetTimer(true);
        }
    });

    // モードタブクリック
    modeTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const mode = tab.dataset.mode;
            if (mode !== currentMode) {
                setMode(mode, true);
            }
        });
    });

    // アンビエント音楽選択
    ambientBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            ambientBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            playAmbientSound(btn.dataset.sound);
        });
    });

    // アンビエントボリューム
    ambientVolume.addEventListener('input', (e) => {
        const volume = parseFloat(e.target.value);
        volumeValText.textContent = `${Math.round(volume * 100)}%`;
        
        if (ambientGainNode && audioCtx) {
            // 急激な変更を防ぎ、滑らかにボリュームを調整
            ambientGainNode.gain.setValueAtTime(ambientGainNode.gain.value, audioCtx.currentTime);
            ambientGainNode.gain.linearRampToValueAtTime(volume * 0.15, audioCtx.currentTime + 0.1);
        }
    });

    // モーダルイベント
    btnSettings.addEventListener('click', () => {
        applySettingsUI();
        openModal(modalSettings);
    });

    btnStats.addEventListener('click', () => {
        updateStatsUI();
        openModal(modalStats);
    });

    btnCloseModals.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            closeModal(modal);
        });
    });

    // モーダル外部をクリックして閉じる
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            closeModal(e.target);
        }
    });

    // ----------------------------------------------------
    // Helper: HTML エスケープ処理
    // ----------------------------------------------------
    function escapeHTML(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // ----------------------------------------------------
    // アプリケーション初期化
    // ----------------------------------------------------
    loadData();
    lucide.createIcons(); // 初回アイコン読み込み
});
