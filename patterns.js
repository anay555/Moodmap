window.renderPatternsView = function() {
    const logs = JSON.parse(localStorage.getItem('moodmap_daily_entries')) || {};
    const entriesArray = Object.values(logs);
    
    renderHeatmap(logs);
    renderBarChart(entriesArray);
    renderSummary(entriesArray);
};

function renderHeatmap(logs) {
    const container = document.getElementById('heatmap-container');
    if (!container) return;

    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        days.push(d);
    }

    let html = '<div class="heatmap-label"></div>';
    days.forEach(d => {
        html += `<div class="heatmap-label">${d.toLocaleDateString('en-US', {weekday: 'short'})}</div>`;
    });

    const timeBlocks = [
        { id: 'morning', label: 'Morning (6-12)', filter: (h) => h >= 6 && h < 12 },
        { id: 'afternoon', label: 'Afternoon (12-17)', filter: (h) => h >= 12 && h < 17 },
        { id: 'evening', label: 'Evening (17-21)', filter: (h) => h >= 17 && h < 21 }
    ];

    timeBlocks.forEach(block => {
        html += `<div class="heatmap-label" style="text-align: right; padding-right: 8px;">${block.label}</div>`;
        
        days.forEach(d => {
            // Recreate local date string format yyyy-mm-dd
            // toLocateDateString('en-CA') typically forces yyyy-mm-dd output
            const yearStr = d.getFullYear();
            const moStr = String(d.getMonth() + 1).padStart(2, '0');
            const daStr = String(d.getDate()).padStart(2, '0');
            const dateStr = `${yearStr}-${moStr}-${daStr}`;
            
            const mdObj = logs[dateStr];
            
            let cellClass = 'cell-empty';
            let title = 'No data';

            if (mdObj) {
                const logTime = new Date(mdObj.fullDate);
                const hour = logTime.getHours();
                
                if (block.filter(hour)) {
                    const energy = parseInt(mdObj.energy);
                    if (energy <= 2) cellClass = 'cell-low';
                    else if (energy === 3) cellClass = 'cell-mid';
                    else if (energy >= 4) cellClass = 'cell-high';
                    
                    title = `Energy: ${energy} - ${mdObj.time}`;
                }
            }
            html += `<div class="heatmap-cell ${cellClass}" title="${title}"></div>`;
        });
    });

    container.innerHTML = html;
}

function renderBarChart(entries) {
    const container = document.getElementById('bar-chart-container');
    if (!container) return;

    if (entries.length === 0) {
        container.innerHTML = '<p class="text-muted" style="width:100%; text-align:center;">Not enough data yet.</p>';
        return;
    }

    const dayAvgs = { 0: {s:0, c:0}, 1: {s:0, c:0}, 2: {s:0, c:0}, 3: {s:0, c:0}, 4: {s:0, c:0}, 5: {s:0, c:0}, 6: {s:0, c:0} };
    
    entries.forEach(e => {
        const d = new Date(e.fullDate);
        const day = d.getDay();
        dayAvgs[day].s += parseInt(e.energy);
        dayAvgs[day].c += 1;
    });

    const daysRef = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const displayOrder = [1, 2, 3, 4, 5, 6, 0]; // Monday Start

    let html = '';
    displayOrder.forEach(dayIdx => {
        const item = dayAvgs[dayIdx];
        const avg = item.c > 0 ? (item.s / item.c) : 0;
        const heightPct = avg > 0 ? (avg / 5) * 100 : 0;
        
        let colorStr = 'rgba(255,255,255,0.1)';
        if(avg >= 4) colorStr = '#4ade80';
        else if(avg >= 3) colorStr = '#facc15';
        else if(avg > 0) colorStr = '#ef4444';

        html += `
            <div class="bar-item-container">
                <div class="bar-fill" style="height: ${heightPct}%; background-color: ${colorStr}" title="Avg: ${avg.toFixed(1)}"></div>
                <div class="bar-label" style="text-align: center; margin-bottom: -1.5rem;">${daysRef[dayIdx]}</div>
            </div>
        `;
    });

    container.innerHTML = html;
}

function renderSummary(entries) {
    const container = document.getElementById('summary-container');
    if (!container) return;

    if (entries.length === 0) {
        container.innerHTML = '<p class="text-muted" style="width: 100%">Start logging to see your summary insights here.</p>';
        return;
    }

    let morningAvg = 0, morningCount = 0;
    let afternoonAvg = 0, afternoonCount = 0;
    let eveningAvg = 0, eveningCount = 0;
    
    let highestEnergyStr = 'None';
    let lowestEnergyStr = 'None';

    entries.forEach(e => {
        const logTime = new Date(e.fullDate);
        const hour = logTime.getHours();
        const energy = parseInt(e.energy);
        
        if (hour >= 6 && hour < 12) { morningAvg += energy; morningCount++; }
        else if (hour >= 12 && hour < 17) { afternoonAvg += energy; afternoonCount++; }
        else if (hour >= 17 && hour < 21) { eveningAvg += energy; eveningCount++; }
    });

    const mAvg = morningCount > 0 ? morningAvg / morningCount : 0;
    const aAvg = afternoonCount > 0 ? afternoonAvg / afternoonCount : 0;
    const eAvg = eveningCount > 0 ? eveningAvg / eveningCount : 0;

    const averages = [
        { label: 'Morning', val: mAvg },
        { label: 'Afternoon', val: aAvg },
        { label: 'Evening', val: eAvg }
    ].filter(a => a.val > 0);

    if (averages.length > 0) {
        averages.sort((a,b) => b.val - a.val); // Descending Map
        highestEnergyStr = averages[0].label + ` (~${averages[0].val.toFixed(1)})`;
        lowestEnergyStr = averages[averages.length-1].label + ` (~${averages[averages.length-1].val.toFixed(1)})`;
    }

    container.innerHTML = `
        <div style="background: rgba(34, 197, 94, 0.1); border: 1px solid rgba(34, 197, 94, 0.3); padding: 1.5rem; border-radius: 1rem;">
            <p style="font-size: 0.9rem; color: var(--text-muted); padding-bottom:0.5rem; text-transform:uppercase; font-weight:600;">Your Peak Hours</p>
            <h3 style="font-size: 1.25rem;">${highestEnergyStr}</h3>
        </div>
        <div style="background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.3); padding: 1.5rem; border-radius: 1rem;">
            <p style="font-size: 0.9rem; color: var(--text-muted); padding-bottom:0.5rem; text-transform:uppercase; font-weight:600;">Recharge Zones</p>
            <h3 style="font-size: 1.25rem;">Night / Rest</h3>
        </div>
        <div style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); padding: 1.5rem; border-radius: 1rem;">
            <p style="font-size: 0.9rem; color: var(--text-muted); padding-bottom:0.5rem; text-transform:uppercase; font-weight:600;">Watch Out For</p>
            <h3 style="font-size: 1.25rem;">${lowestEnergyStr} Slumps</h3>
        </div>
    `;
}
