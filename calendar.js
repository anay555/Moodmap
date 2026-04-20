document.addEventListener('DOMContentLoaded', () => {
    const eventsContainer = document.getElementById('calendar-events-container');

    // Helper: build ISO date range for today
    function getTodayTimeRange() {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
        const end   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString();
        return { start: encodeURIComponent(start), end: encodeURIComponent(end) };
    }

    window.fetchAndDisplayCalendarEvents = async function() {
        const container = document.getElementById('calendar-events-container');
        if (!container) return;

        // Show animated skeleton loaders while fetching
        container.innerHTML = `
            <h2 class="card-title">Today's Schedule</h2>
            <div class="skeleton-card"></div>
            <div class="skeleton-card" style="width: 80%; height: 60px;"></div>
            <div class="skeleton-card" style="width: 60%; height: 60px;"></div>
        `;

        const token = sessionStorage.getItem('moodmap_access_token');
        
        if (!token) {
            container.innerHTML = `
                <h2 class="card-title">Today's Schedule</h2>
                <p class="text-muted" style="margin-top: 1rem;">Sign in with Google to sync your calendar.</p>
            `;
            return;
        }

        try {
            const todayUrl = getTodayTimeRange();
            const response = await fetch(
                `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${todayUrl.start}&timeMax=${todayUrl.end}&singleEvents=true&orderBy=startTime`,
                { headers: { 'Authorization': `Bearer ${token}` } }
            );

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const data = await response.json();
            const events = data.items || [];
            
            // Cache events for the Gemini Insights engine
            window.activeCalendarEvents = events.map(e => ({
                id: e.id,
                summary: e.summary,
                start: e.start?.dateTime,
                end: e.end?.dateTime
            })).filter(e => e.start);
            window.activeCalendarEventsCache = window.activeCalendarEvents;

            renderEvents(events, container);
            
            if (window.loadInsights) {
                window.loadInsights();
            }
        } catch (error) {
            console.error('Error fetching calendar:', error);
            container.innerHTML = `
                <h2 class="card-title">Today's Schedule</h2>
                <p style="color: var(--danger-color); padding: 1rem; background: rgba(239, 68, 68, 0.1); border-radius: 8px; margin-top: 1rem;">
                    ⚠️ Couldn't load your calendar. Please check your connection or try signing in again.
                </p>
            `;
        }
    };

    function renderEvents(events, container) {
        const targetContainer = container || eventsContainer;
        if (events.length === 0) {
            targetContainer.innerHTML = '<h2 class="card-title">Today\'s Schedule</h2><p class="text-muted" style="margin-top:1rem;">No events scheduled for today. Enjoy your free time! 🎉</p>';
            return;
        }

        targetContainer.innerHTML = '<h2 class="card-title">Today\'s Schedule</h2><div class="events-list"></div>';
        const listDiv = targetContainer.querySelector('.events-list');

        events.forEach(event => {
            const title = event.summary || 'Untitled Event';
            let startTime, endTime;

            if (event.start.dateTime) {
                 startTime = new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                 endTime = new Date(event.end.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            } else {
                 startTime = 'All Day';
                 endTime = '';
            }

            const tagInfo = getTagForEvent(title);
            const feedbackStorageKey = `event_feedback_${event.id}`;
            const existingFeedback = localStorage.getItem(feedbackStorageKey);

            const eventCard = document.createElement('div');
            eventCard.className = 'event-card';
            eventCard.innerHTML = `
                <div class="event-header">
                    <h3 class="event-title">${title}</h3>
                    <span class="event-tag" style="background-color: ${tagInfo.color}; color: ${tagInfo.textColor};">${tagInfo.label}</span>
                </div>
                <div class="event-time">${startTime}${endTime ? ' - ' + endTime : ''}</div>
                <div class="event-feedback">
                    <span class="feedback-label">Good time for this?</span>
                    <button class="feedback-btn yes-btn ${existingFeedback === 'yes' ? 'selected' : ''}" data-id="${event.id}" data-val="yes" aria-label="Yes, good time for ${title}">✓ Yes</button>
                    <button class="feedback-btn no-btn ${existingFeedback === 'no' ? 'selected' : ''}" data-id="${event.id}" data-val="no" aria-label="No, not a good time for ${title}">✗ No</button>
                </div>
            `;
            listDiv.appendChild(eventCard);
        });

        setupFeedbackListeners();
    }

    function getTagForEvent(title) {
        const lowerTitle = title.toLowerCase();
        if (/meeting|call|sync/i.test(lowerTitle)) {
            return { label: 'High Focus', color: 'rgba(59, 130, 246, 0.2)', textColor: '#93c5fd' }; // Blue
        } else if (/lunch|break|coffee/i.test(lowerTitle)) {
            return { label: 'Recovery', color: 'rgba(34, 197, 94, 0.2)', textColor: '#86efac' }; // Green
        } else if (/review|report|write/i.test(lowerTitle)) {
            return { label: 'Deep Work', color: 'rgba(249, 115, 22, 0.2)', textColor: '#fdba74' }; // Orange
        } else {
            return { label: 'General', color: 'rgba(148, 163, 184, 0.2)', textColor: '#cbd5e1' }; // Grey
        }
    }

    function setupFeedbackListeners() {
        const container = document.getElementById('calendar-events-container');
        if (!container) return;
        const btns = container.querySelectorAll('.feedback-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', () => {
                const eventId = btn.getAttribute('data-id');
                const val = btn.getAttribute('data-val');
                const parent = btn.parentElement;
                parent.querySelectorAll('.feedback-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                localStorage.setItem(`event_feedback_${eventId}`, val);
            });
        });
    }

    async function executePatchCalendarEvent(eventId, newStart, newEnd) {
        const token = sessionStorage.getItem('moodmap_access_token');
        if (!token) return false;

        try {
            const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    start: { dateTime: newStart },
                    end: { dateTime: newEnd }
                })
            });
            if (!response.ok) throw new Error('Failed to patch event');
            return true;
        } catch (e) {
            console.error('Patch error:', e);
            return false;
        }
    }

    window.loadInsights = async function() {
        const insightsContainer = document.getElementById('insights-container');
        if (!insightsContainer) return;

        const token = sessionStorage.getItem('moodmap_access_token');
        const logs = JSON.parse(localStorage.getItem('moodmap_daily_entries') || '{}');
        const moodHistory = Object.values(logs);
        
        if (moodHistory.length === 0 || !window.activeCalendarEventsCache || window.activeCalendarEventsCache.length === 0) {
            return;
        }

        insightsContainer.style.display = 'block';
        insightsContainer.innerHTML = '<div class="loading-spinner"></div><p style="text-align: center; color: var(--text-muted);">Gemini is mapping your energy...</p>';

        try {
            const insights = await window.analyzeMoodPatterns(moodHistory, window.activeCalendarEventsCache);
            
            let html = '<h2 class="card-title" style="margin-bottom: 1rem;">MoodMap Insights</h2>';
            
            if (insights.todayTip) {
                html += `
                    <div class="insight-card">
                        <div style="display: flex; align-items: flex-start; gap: 0.75rem;">
                            <span style="font-size: 1.5rem;">💡</span>
                            <div>
                                <h3 style="font-size: 1.1rem; margin-bottom: 0.5rem; color: #4ade80;">Today's Tip</h3>
                                <p style="color: var(--text-light); line-height: 1.5;">${insights.todayTip}</p>
                            </div>
                        </div>
                    </div>
                `;
            }

            if (insights.mismatchedEvents && insights.mismatchedEvents.length > 0) {
                html += '<h3 style="font-size: 1.1rem; margin-bottom: 1rem; color: #fcd34d;">⚠️ Possible Mismatches</h3>';
                
                insights.mismatchedEvents.forEach(match => {
                    const btnHtml = (match.suggestedNewStart && match.suggestedNewEnd) ?
                        `<button class="secondary-btn reschedule-action-btn" data-id="${match.eventId}" data-title="${match.title}" data-start="${match.suggestedNewStart}" data-end="${match.suggestedNewEnd}" data-reason="${match.reason}">Reschedule?</button>` : '';

                    html += `
                        <div class="mismatch-card">
                            <h4 style="font-size: 1.05rem; color: var(--text-light);">${match.title}</h4>
                            <p style="color: var(--text-muted); font-size: 0.95rem;">${match.reason}</p>
                            ${btnHtml}
                        </div>
                    `;
                });
            }

            insightsContainer.innerHTML = html;
            
            document.querySelectorAll('.reschedule-action-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    openRescheduleModal(
                        btn.dataset.id,
                        btn.dataset.title,
                        btn.dataset.start,
                        btn.dataset.end
                    );
                });
            });

        } catch (e) {
            console.error("Insights error:", e);
            insightsContainer.innerHTML = '<p class="text-muted">Could not load insights at this time.</p>';
        }
    };
    
    const rescheduleModal = document.getElementById('reschedule-modal');
    const modalMessage = document.getElementById('modal-event-message');
    const modalConfirmBtn = document.getElementById('modal-confirm-btn');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    
    let activeRescheduleTask = null;

    function openRescheduleModal(eventId, title, newStart, newEnd) {
        if(!rescheduleModal) return;
        
        const startTimeStr = new Date(newStart).toLocaleTimeString([], { hour: '2-digit', minute:'2-digit' });
        modalMessage.innerHTML = `Would you like to move <strong>${title}</strong> to start at <strong>${startTimeStr}</strong> based on your energy patterns?<br><br><span style="font-size:0.9rem; color:var(--text-muted);">This will update your Google Calendar.</span>`;
        
        activeRescheduleTask = { eventId, newStart, newEnd };
        rescheduleModal.style.display = 'flex';
    }

    if(modalCancelBtn) {
        modalCancelBtn.addEventListener('click', () => {
            rescheduleModal.style.display = 'none';
            activeRescheduleTask = null;
        });
    }
    
    if(modalConfirmBtn) {
        modalConfirmBtn.addEventListener('click', async () => {
            if(!activeRescheduleTask) return;
            
            const { eventId, newStart, newEnd } = activeRescheduleTask;
            modalConfirmBtn.innerText = 'Updating...';
            modalConfirmBtn.disabled = true;
            
            const success = await executePatchCalendarEvent(eventId, newStart, newEnd);
            
            if(success) {
                rescheduleModal.style.display = 'none';
                if(window.fetchAndDisplayCalendarEvents) {
                    window.fetchAndDisplayCalendarEvents();
                }
            } else {
                alert("Failed to reschedule event on Google Calendar.");
            }
            
            modalConfirmBtn.innerText = 'Confirm';
            modalConfirmBtn.disabled = false;
            activeRescheduleTask = null;
        });
    }

    // Attempt immediately in case already signed in before dom loaded
    if (sessionStorage.getItem('moodmap_access_token')) {
        window.fetchAndDisplayCalendarEvents();
    }
});
