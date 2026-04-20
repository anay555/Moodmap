document.addEventListener('DOMContentLoaded', () => {
    // ─── Navigation ───────────────────────────────────────────────────────────
    const navItems = document.querySelectorAll('.nav-links li');
    const views    = document.querySelectorAll('.view');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(n => n.classList.remove('active'));
            views.forEach(v => v.classList.remove('active-view'));
            item.classList.add('active');

            const targetId   = item.getAttribute('data-target');
            const targetView = document.getElementById(targetId);
            if (targetView) {
                targetView.classList.add('active-view');
                if (targetId === 'patterns' && window.renderPatternsView) window.renderPatternsView();
                if (targetId === 'weekly'   && window.renderWeeklyView)   window.renderWeeklyView();
            }
        });

        // Keyboard: Enter triggers click
        item.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); item.click(); }
        });
    });

    // ─── Mood Check-in ────────────────────────────────────────────────────────
    const energyBtns       = document.querySelectorAll('.energy-btn');
    const reasonInput      = document.getElementById('energy-reason');
    const logMoodBtn       = document.getElementById('log-mood-btn');
    const formContainer    = document.getElementById('mood-form-container');
    const successContainer = document.getElementById('mood-success-container');
    const loggedEmojiDisplay  = document.getElementById('logged-emoji-display');
    const loggedReasonDisplay = document.getElementById('logged-reason-display');
    const loggedTimeDisplay   = document.getElementById('logged-time-display');
    const editMoodBtn      = document.getElementById('edit-mood-btn');
    const greetingText     = document.getElementById('greeting-text');

    let selectedEnergy = null;
    let selectedEmoji  = null;

    const STORAGE_KEY = 'moodmap_daily_entries';

    // Zero-padded key so patterns.js heatmap lookup always matches
    function getTodayKey() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function sanitizeInput(str) {
        const div = document.createElement('div');
        div.textContent = str ? str.trim() : '';
        return div.innerHTML;
    }

    function setGreeting() {
        if (!greetingText) return;
        const h = new Date().getHours();
        if (h < 12)      greetingText.textContent = "Good morning! How's your energy today?";
        else if (h < 18) greetingText.textContent = "Good afternoon! How's your energy today?";
        else             greetingText.textContent = "Good evening! How's your energy today?";
    }

    function showSuccessState(emoji, reason, time) {
        formContainer.style.display    = 'none';
        successContainer.style.display = 'block';
        loggedEmojiDisplay.textContent  = emoji;
        loggedReasonDisplay.textContent = reason ? `"${reason}"` : 'No specific reason provided.';
        loggedTimeDisplay.textContent   = `Logged today at ${time}`;

        // Pre-populate form in case user edits
        selectedEmoji  = emoji;
        reasonInput.value = reason || '';
        energyBtns.forEach(btn => {
            const match = btn.getAttribute('data-emoji') === emoji;
            btn.classList.toggle('selected', match);
            if (match) selectedEnergy = btn.getAttribute('data-value');
        });
        logMoodBtn.disabled   = false;
        logMoodBtn.textContent = 'Update Mood';
    }

    function showFormState() {
        formContainer.style.display    = 'block';
        successContainer.style.display = 'none';
        if (!selectedEnergy) {
            logMoodBtn.disabled    = true;
            logMoodBtn.textContent = 'Log Mood';
        } else {
            logMoodBtn.textContent = 'Update Mood';
        }
    }

    function checkExistingLog() {
        setGreeting();
        const entries   = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
        const todayEntry = entries[getTodayKey()];
        if (todayEntry) {
            showSuccessState(todayEntry.emoji, todayEntry.reason, todayEntry.time);
        } else {
            showFormState();
        }
    }

    // Energy button click + keyboard
    energyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            energyBtns.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedEnergy = btn.getAttribute('data-value');
            selectedEmoji  = btn.getAttribute('data-emoji');
            logMoodBtn.disabled = false;
        });

        btn.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); btn.click(); }
        });
    });

    // Log / update mood
    logMoodBtn.addEventListener('click', () => {
        if (!selectedEnergy) return;

        const now        = new Date();
        const safeReason = sanitizeInput(reasonInput.value);
        const timeString = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

        const entry = {
            energy:   selectedEnergy,
            emoji:    selectedEmoji,
            reason:   safeReason,
            time:     timeString,
            fullDate: now.toISOString()
        };

        const entries = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
        entries[getTodayKey()] = entry;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));

        showSuccessState(entry.emoji, entry.reason, entry.time);

        // Trigger Gemini insights after logging
        if (window.loadInsights) window.loadInsights();
    });

    if (editMoodBtn) {
        editMoodBtn.addEventListener('click', showFormState);
    }

    // Initialise on load
    checkExistingLog();
    // Show insights if mood was already logged today
    if (window.loadInsights) window.loadInsights();
});
