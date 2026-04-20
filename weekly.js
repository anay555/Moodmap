window.renderWeeklyView = async function() {
    setupDownloadListener(); 
    
    const logsObj = JSON.parse(localStorage.getItem('moodmap_daily_entries')) || {};
    const entries = Object.values(logsObj);
    
    const dashboardContainer = document.getElementById('weekly-dashboard-stats');
    const aiContainer = document.getElementById('ai-weekly-insight');
    if(!dashboardContainer || !aiContainer) return;
    
    if (entries.length === 0) {
        dashboardContainer.innerHTML = '<p class="text-muted" style="grid-column: 1/-1;">Start logging your mood to view your weekly report!</p>';
        aiContainer.innerHTML = '<p class="text-muted" style="text-align: center;">Awaiting more data...</p>';
        window.activeWeeklyStats = null;
        return;
    }
    
    const today = new Date();
    today.setHours(23,59,59,999);
    
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 6);
    weekStart.setHours(0,0,0,0);

    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(weekStart.getDate() - 7);
    
    let thisWeekEntries = [];
    let prevWeekEntries = [];
    
    entries.forEach(e => {
        const d = new Date(e.fullDate);
        if(d >= weekStart && d <= today) {
            thisWeekEntries.push(e);
        } else if (d >= prevWeekStart && d < weekStart) {
            prevWeekEntries.push(e);
        }
    });

    const getAvg = (arr) => arr.length > 0 ? (arr.reduce((sum, item) => sum + parseInt(item.energy), 0) / arr.length).toFixed(1) : 0;
    
    let thisAvg = parseFloat(getAvg(thisWeekEntries));
    let prevAvg = parseFloat(getAvg(prevWeekEntries));
    
    let pctChange = 0;
    if(prevAvg > 0) {
        pctChange = (((thisAvg - prevAvg) / prevAvg) * 100).toFixed(0);
    } else if (thisAvg > 0 && prevAvg === 0) {
        pctChange = 100;
    }

    let trendClass = 'trend-neutral';
    let trendIcon = '';
    if (pctChange > 0) { trendClass = 'trend-up'; trendIcon = '▲'; }
    else if (pctChange < 0) { trendClass = 'trend-down'; trendIcon = '▼'; }

    let peakHours = 0;
    let lowHours = 0;
    const dayScores = { 0:[], 1:[], 2:[], 3:[], 4:[], 5:[], 6:[] };
    
    let allNotes = [];

    thisWeekEntries.forEach(e => {
        const n = parseInt(e.energy);
        if(n >= 4) peakHours++;
        if(n <= 2) lowHours++;
        
        dayScores[new Date(e.fullDate).getDay()].push(n);
        
        if(e.reason && e.reason.trim().length > 0) {
            allNotes.push(e.reason.toLowerCase());
        }
    });

    let bestDayIdx = -1;
    let bestDayScore = -1;
    
    Object.keys(dayScores).forEach(d => {
        const arr = dayScores[d];
        if(arr.length > 0) {
            const avg = arr.reduce((a,b)=>a+b,0) / arr.length;
            if(avg > bestDayScore) {
                bestDayScore = avg;
                bestDayIdx = parseInt(d);
            }
        }
    });
    const daysRef = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const bestDayStr = bestDayIdx !== -1 ? daysRef[bestDayIdx] : 'None';

    const stopWords = ['a','the','and','to','was','in','of','for','my','i', 'had', 'got', 'is', 'it', 'with', 'on', 'so', 'but', 'have', 'just', 'like', 'really'];
    const wordCounts = {};
    allNotes.forEach(note => {
        const words = note.match(/\b\w+\b/g) || [];
        words.forEach(w => {
            if(!stopWords.includes(w) && w.length > 2) {
                wordCounts[w] = (wordCounts[w] || 0) + 1;
            }
        });
    });
    
    let topTheme = 'None detected';
    let topThemeCount = 0;
    Object.keys(wordCounts).forEach(w => {
        if(wordCounts[w] > topThemeCount) {
            topThemeCount = wordCounts[w];
            topTheme = w;
        }
    });

    const statsObj = {
        averageEnergy: thisAvg,
        percentChange: pctChange,
        peakHoursCount: peakHours,
        lowHoursCount: lowHours,
        bestDay: bestDayStr,
        prominentTheme: topTheme
    };
    
    window.activeWeeklyStats = statsObj;

    dashboardContainer.innerHTML = `
        <div class="stat-box">
            <span class="stat-label">Avg Energy</span>
            <div><span class="stat-value">${thisAvg > 0 ? thisAvg : '--'}</span><span style="font-size: 1rem; color: var(--text-muted); font-weight: 500;"> / 5</span></div>
            <span class="stat-trend ${trendClass}">${trendIcon} ${Math.abs(pctChange)}% vs last week</span>
        </div>
        <div class="stat-box">
            <span class="stat-label">Peak Hours</span>
            <span class="stat-value" style="color: #4ade80;">${peakHours}</span>
            <span class="stat-trend trend-neutral">Energy level 4-5 logs</span>
        </div>
        <div class="stat-box">
            <span class="stat-label">Low Hours</span>
            <span class="stat-value" style="color: #f87171;">${lowHours}</span>
            <span class="stat-trend trend-neutral">Energy level 1-2 logs</span>
        </div>
        <div class="stat-box">
            <span class="stat-label">Most Productive</span>
            <span class="stat-value" style="font-size: 1.5rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; display: block;" title="${bestDayStr}">${bestDayStr}</span>
            <span class="stat-trend trend-neutral">Theme: "${topTheme}"</span>
        </div>
    `;

    aiContainer.innerHTML = '<div class="loading-spinner"></div><p style="text-align: center; color: var(--text-muted);">Generating your personalized weekly coaching...</p>';
    if (thisWeekEntries.length > 0) {
        try {
            const aiResp = await window.generateWeeklyCoaching(statsObj);
            aiContainer.innerHTML = `<p style="color: var(--text-light); line-height: 1.6; font-size: 1.05rem;">${aiResp.coaching}</p>`;
            window.activeWeeklyInsightText = aiResp.coaching;
        } catch(e) {
            aiContainer.innerHTML = `<p class="text-muted">Error generating insights. Focus on balancing your energy levels this week!</p>`;
        }
    } else {
        aiContainer.innerHTML = `<p class="text-muted" style="text-align:center;">Need more input data to generate coaching.</p>`;
    }
};

function setupDownloadListener() {
    const btn = document.getElementById('download-report-btn');
    if(!btn || btn.dataset.bound) return;
    
    btn.dataset.bound = 'true';
    btn.addEventListener('click', () => {
        const stats = window.activeWeeklyStats;
        if(!stats) {
            alert('No statistics generated to report.');
            return;
        }
        
        let reportText = \`MoodMap Weekly Energy Report\nGenerated on: \${new Date().toLocaleDateString()}\n\n=== Core Metrics ===\nAverage Energy: \${stats.averageEnergy} / 5 (\${stats.percentChange > 0 ? '+' : ''}\${stats.percentChange}% vs last week)\nPeak Energy Hours: \${stats.peakHoursCount}\nLow Energy Hours: \${stats.lowHoursCount}\nBest Day: \${stats.bestDay}\nRecurring Theme: \${stats.prominentTheme}\n\n=== Gemini Coaching Insight ===\n\${window.activeWeeklyInsightText || "No explicit coaching generated."}\n\nKeep up the great tracking!\n\`;

        const blob = new Blob([reportText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'moodmap-report.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });
}
