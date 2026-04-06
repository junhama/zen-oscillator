/* Zen Oscillator V2 - Enhanced Frequency Generator */
(function() {
    'use strict';
    
    let audioContext = null;
    let oscillator = null;
    let gainNode = null;
    let analyser = null;
    let animationId = null;
    let timerId = null;
    let remainingTime = 0;
    let isPlaying = false;
    let currentFrequency = 432;
    let fadeInterval = null;
    
    // DOM elements
    const playBtn = document.getElementById('play-btn');
    const freqSlider = document.getElementById('freq-slider');
    const sliderFreqValue = document.getElementById('slider-freq-value');
    const currentFreqDisplay = document.getElementById('current-freq');
    const volumeSlider = document.getElementById('volume-slider');
    const sliderVolumeValue = document.getElementById('slider-volume-value');
    const timerSelect = document.getElementById('timer-select');
    const timerRemaining = document.getElementById('timer-remaining');
    const timerResetBtn = document.getElementById('timer-reset');
    const presetBtns = document.querySelectorAll('.preset-btn');
    const themeToggle = document.querySelector('.theme-toggle');
    const canvas = document.getElementById('waveform');
    const ctx = canvas.getContext('2d');
    const visualizerContainer = document.querySelector('.visualizer-container');
    
    const FREE_FREQUENCIES = ['432', '440', '528', 'custom'];
    const PREMIUM_PACKS = {
        solfeggio: ['396', '417', '639', '741', '852'],
        schumann: ['7.83', '14.3', '20.8'],
        binaural: []
    };
    
    // Initialize canvas
    function resizeCanvas() {
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Theme handling
    function initTheme() {
        const saved = localStorage.getItem('zen-oscillator-theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const theme = saved || (prefersDark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);
        themeToggle.querySelector('.theme-icon').textContent = theme === 'light' ? '🌙' : '☀️';
    }
    
    themeToggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        themeToggle.querySelector('.theme-icon').textContent = next === 'light' ? '🌙' : '☀️';
        localStorage.setItem('zen-oscillator-theme', next);
    });
    
    // Check if frequency is available
    function isFrequencyAvailable(freq, pack) {
        if (pack === 'free' || FREE_FREQUENCIES.includes(freq)) return true;
        // V2: Premium checks disabled for MVP - all unlocked
        return true;
    }
    
    // Preset buttons handling
    presetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const freq = btn.dataset.freq;
            const pack = btn.dataset.pack;
            
            if (freq === 'custom') {
                presetBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                return;
            }
            
            if (!isFrequencyAvailable(freq, pack)) {
                alert('この周波数は Pro プランでご利用いただけます');
                return;
            }
            
            freqSlider.value = freq;
            updateFrequency(freq);
            presetBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
    
    function updateFrequency(freq) {
        const frequency = parseFloat(freq);
        currentFrequency = frequency;
        currentFreqDisplay.textContent = frequency;
        sliderFreqValue.textContent = `${frequency} Hz`;
        
        if (oscillator && audioContext) {
            oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        }
    }
    
    freqSlider.addEventListener('input', (e) => {
        updateFrequency(e.target.value);
        presetBtns.forEach(btn => btn.classList.remove('active'));
        document.querySelector('[data-freq="custom"]').classList.add('active');
    });
    
    volumeSlider.addEventListener('input', (e) => {
        const volume = e.target.value;
        sliderVolumeValue.textContent = `${volume}%`;
        if (gainNode && audioContext) {
            gainNode.gain.setValueAtTime(volume / 100, audioContext.currentTime);
        }
    });
    
    // V2: Extended timer support (up to 8 hours)
    timerSelect.addEventListener('change', () => {
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
        timerRemaining.textContent = '';
        remainingTime = 0;
        
        const minutes = parseInt(timerSelect.value);
        
        // V2: Check if exceeds 1 hour
        if (minutes > 60) {
            // For MVP, allow all timers (would check subscription in production)
        }
        
        if (minutes > 0 && isPlaying) {
            remainingTime = minutes * 60;
            timerRemaining.textContent = formatTime(remainingTime);
            startTimer();
        }
    });
    
    timerResetBtn.addEventListener('click', () => {
        timerSelect.value = '0';
        timerSelect.dispatchEvent(new Event('change'));
    });
    
    function startTimer() {
        timerId = setInterval(() => {
            remainingTime--;
            if (remainingTime <= 0) {
                fadeOutAndStop();
                timerRemaining.textContent = '';
                clearInterval(timerId);
                timerId = null;
            } else {
                timerRemaining.textContent = formatTime(remainingTime);
            }
        }, 1000);
    }
    
    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
    
    // V2: Fade out effect
    function fadeOutAndStop(duration = 2000) {
        if (!gainNode || !audioContext) return;
        
        const startVolume = gainNode.gain.value;
        const steps = 20;
        const stepTime = duration / steps;
        let currentStep = 0;
        
        fadeInterval = setInterval(() => {
            currentStep++;
            const newVolume = startVolume * (1 - currentStep / steps);
            gainNode.gain.setValueAtTime(Math.max(0, newVolume), audioContext.currentTime);
            
            if (currentStep >= steps) {
                clearInterval(fadeInterval);
                stopAudio();
            }
        }, stepTime);
    }
    
    function initAudio() {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }
    
    function startAudio() {
        initAudio();
        
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        
        oscillator = audioContext.createOscillator();
        gainNode = audioContext.createGain();
        analyser = audioContext.createAnalyser();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(currentFrequency, audioContext.currentTime);
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        
        oscillator.connect(gainNode);
        gainNode.connect(analyser);
        analyser.connect(audioContext.destination);
        analyser.fftSize = 2048;
        
        oscillator.start();
        
        // V2: Fade in effect
        const targetVolume = volumeSlider.value / 100;
        const fadeSteps = 20;
        const fadeStepTime = 100;
        let fadeStep = 0;
        
        const fadeIn = setInterval(() => {
            fadeStep++;
            const volume = targetVolume * (fadeStep / fadeSteps);
            gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
            
            if (fadeStep >= fadeSteps) {
                clearInterval(fadeIn);
            }
        }, fadeStepTime);
        
        isPlaying = true;
        playBtn.querySelector('span:first-child').textContent = '⏸';
        playBtn.querySelector('span:last-child').textContent = '停止';
        playBtn.classList.add('playing');
        playBtn.setAttribute('aria-pressed', 'true');
        if (visualizerContainer) visualizerContainer.classList.add('playing');
        drawWaveform();
        
        const minutes = parseInt(timerSelect.value);
        if (minutes > 0) {
            remainingTime = minutes * 60;
            timerRemaining.textContent = formatTime(remainingTime);
            startTimer();
        }
    }
    
    function stopAudio() {
        if (fadeInterval) {
            clearInterval(fadeInterval);
            fadeInterval = null;
        }
        
        if (oscillator) {
            oscillator.stop();
            oscillator.disconnect();
            oscillator = null;
        }
        if (analyser) {
            analyser.disconnect();
            analyser = null;
        }
        if (gainNode) {
            gainNode.disconnect();
            gainNode = null;
        }
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
        
        isPlaying = false;
        playBtn.querySelector('span:first-child').textContent = '▶';
        playBtn.querySelector('span:last-child').textContent = '開始';
        playBtn.classList.remove('playing');
        playBtn.setAttribute('aria-pressed', 'false');
        if (visualizerContainer) visualizerContainer.classList.remove('playing');
        timerRemaining.textContent = '';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    
    playBtn.addEventListener('click', () => {
        if (isPlaying) {
            fadeOutAndStop();
        } else {
            startAudio();
        }
    });
    
    function drawWaveform() {
        if (!isPlaying || !analyser) return;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        function draw() {
            if (!isPlaying) return;
            animationId = requestAnimationFrame(draw);
            analyser.getByteTimeDomainData(dataArray);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.lineWidth = 2;
            const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#e94560';
            ctx.strokeStyle = accent;
            ctx.beginPath();
            const sliceWidth = canvas.width * 1.0 / bufferLength;
            let x = 0;
            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = v * canvas.height / 2;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
                x += sliceWidth;
            }
            ctx.lineTo(canvas.width, canvas.height / 2);
            ctx.stroke();
        }
        draw();
    }
    
    initTheme();
    
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js')
            .catch(err => console.log('SW error:', err));
    }
})();
