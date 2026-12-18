/* Standalone Web Audio Alert Presets */
(function () {
const ALERT_SOUND_STORAGE_KEY = 'alert_sound_preset';
const ALERT_SOUND_NOTES = {
    crystal_ping: [
        { freq: 659.25, endFreq: 987.77, delay: 0.0, dur: 0.16, gain: 0.18, wave: 'sine' },
        { freq: 1318.51, delay: 0.09, dur: 0.24, gain: 0.14, wave: 'sine' }
    ],
    sonar_pulse: [
        { freq: 392.0, delay: 0.0, dur: 0.22, gain: 0.22, wave: 'sine' },
        { freq: 783.99, delay: 0.14, dur: 0.28, gain: 0.15, wave: 'sine' }
    ],
    soft_bell: [
        { freq: 783.99, delay: 0.0, dur: 0.30, gain: 0.18, wave: 'triangle' },
        { freq: 1174.66, delay: 0.05, dur: 0.32, gain: 0.11, wave: 'sine' }
    ],
    radar_sweep: [
        { freq: 1046.5, delay: 0.0, dur: 0.09, gain: 0.16, wave: 'triangle' },
        { freq: 1396.91, delay: 0.11, dur: 0.11, gain: 0.18, wave: 'triangle' },
        { freq: 1760.0, delay: 0.23, dur: 0.16, gain: 0.14, wave: 'sine' }
    ],
    zen_chime: [
        { freq: 523.25, delay: 0.0, dur: 0.20, gain: 0.15, wave: 'sine' },
        { freq: 659.25, delay: 0.09, dur: 0.22, gain: 0.15, wave: 'sine' },
        { freq: 783.99, delay: 0.18, dur: 0.32, gain: 0.16, wave: 'sine' }
    ],
    muted: []
};

let _sharedAlertAudioCtx = null;
function _getAlertAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!_sharedAlertAudioCtx || _sharedAlertAudioCtx.state === 'closed') {
        _sharedAlertAudioCtx = new AudioCtx();
    }
    if (_sharedAlertAudioCtx.state === 'suspended' && typeof _sharedAlertAudioCtx.resume === 'function') {
        _sharedAlertAudioCtx.resume().catch(() => {});
    }
    return _sharedAlertAudioCtx;
}

function getAlertSoundPreset() {
    try {
        const stored = localStorage.getItem(ALERT_SOUND_STORAGE_KEY);
        if (stored && Object.prototype.hasOwnProperty.call(ALERT_SOUND_NOTES, stored)) {
            return stored;
        }
    } catch (e) {}
    return 'crystal_ping';
}
window.getAlertSoundPreset = getAlertSoundPreset;

function syncAlertSoundSelectors(presetVal) {
    const val = presetVal || getAlertSoundPreset();
    ['tvk-alert-sound-select'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value !== val) {
            el.value = val;
        }
    });
}
window.syncAlertSoundSelectors = syncAlertSoundSelectors;

function setAlertSoundPreset(preset, preview = false) {
    const clean = Object.prototype.hasOwnProperty.call(ALERT_SOUND_NOTES, preset) ? preset : 'crystal_ping';
    try {
        localStorage.setItem(ALERT_SOUND_STORAGE_KEY, clean);
    } catch (e) {}
    syncAlertSoundSelectors(clean);
    fetch('/api/alerts/sound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preset: clean })
    }).catch(() => {});
    if (preview && clean !== 'muted') {
        playAlertChime('trigger', clean);
    }
    return clean;
}
window.setAlertSoundPreset = setAlertSoundPreset;

function _playToneSequence(ctx, now, notes) {
    notes.forEach(n => {
        const start = now + (n.delay || 0);
        const dur = n.dur || 0.18;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = n.wave || 'sine';
        osc.frequency.setValueAtTime(n.freq, start);
        if (n.endFreq) {
            osc.frequency.exponentialRampToValueAtTime(n.endFreq, start + Math.min(dur * 0.65, 0.1));
        }
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(n.gain || 0.16, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
    });
}

// Audio Chime Synthesizer using Web Audio API (Zero external audio file dependency)
function playAlertChime(type = 'created', overridePreset = null) {
    try {
        const preset = overridePreset || getAlertSoundPreset();
        if (preset === 'muted') return;

        const ctx = _getAlertAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        if (type === 'trigger') {
            const notes = ALERT_SOUND_NOTES[preset] || ALERT_SOUND_NOTES.crystal_ping;
            _playToneSequence(ctx, now, notes);
        } else {
            // Subtle tactile acoustic ping for setting/applying an alert
            _playToneSequence(ctx, now, [
                { freq: 587.33, endFreq: 880.0, delay: 0.0, dur: 0.18, gain: 0.12, wave: 'sine' }
            ]);
        }
    } catch (e) {
        console.warn('Audio chime error:', e);
    }
}
window.playAlertChime = playAlertChime;

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        syncAlertSoundSelectors();
        fetch('/api/alerts/sound')
            .then(r => r.ok ? r.json() : null)
            .then(data => {
                if (data && data.preset && Object.prototype.hasOwnProperty.call(ALERT_SOUND_NOTES, data.preset)) {
                    try { localStorage.setItem(ALERT_SOUND_STORAGE_KEY, data.preset); } catch (e) {}
                    syncAlertSoundSelectors(data.preset);
                }
            })
            .catch(() => {});
    });
}
})();

/* Scrubbed Open-Source Charting Engine */
/**
 * TV-Killer Charting Suite (tv_killer.js) - Phase 3 Complete
 * Advanced TradingView Pro Replica with:
 * - Dynamic Multi-EMA Builder (Add/Remove, Hex Color, Opacity 10-100%, Thickness 1-3px)
 * - Audited Volume Engine (HVE in Fluorescent Green #39ff14, HVY, HVQ toggles + 50D Turnover Cr)
 * - 30% Right Buffer on TimeScale (Candles don't start against the right edge)
 * - Auto-Scale Price Scale Fix (No disappearing candles when switching low to high priced stocks)
 * - High-Signal Catalyst Track ('A' Announcements & 'N' News Badges right above Volume Panel)
 * - Interactive Click / Hover Catalyst Inspector Card with Direct Filing/News Links
 * - Historical & Upcoming Circuit Band Changes + Earnings Beat/Surprise Markers
 * - Screenshot-Matched Fundamental Table (Top Metadata Header + 9 Columns in MMM-YY format)
 * - Chart Type Switcher (Candles, Hollow, HLC Thick)
 * - Dashboard Watchlist Sync + CRUD + 5-Color TradingView Tagging & Tag Filtering
 * - Full Hover-Chart Popup Suppression inside Charting Tab
 */

(function () {

    // =========================================================================
    // INLINE MODAL, TOAST, FULLSCREEN, COLLAPSIBLE RAIL & CONTEXT MENU
    // =========================================================================

    let _inlineModalResolve = null;
    let _toastTimer = null;
    let _drawingsHidden = false;

    const TF_TO_INTERVAL = {
        '1m': '1m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m',
        '1h': '1h', '60m': '1h', '75m': '75m', '125m': '125m',
        '1D': '1d', '1W': '1w', '1M': '1mo'
    };

    let _pendingStatePayload = {};
    let _dailyMetricsCache = Object.create(null); // sym -> { turn50Cr, listedYear }
    let _basePriorPeriodVolume = 0; // For 1W / 1M live tick volume accumulation

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getTodayIstDateStr() {
        const nowIst = new Date(Date.now() + 19800 * 1000);
        return nowIst.toISOString().substring(0, 10);
    }

    function showTvkToast(msg, ms = 3200, onClick = null) {
        const el = document.getElementById('tvk-toast-banner');
        if (!el) return;
        el.textContent = msg;
        if (typeof onClick === 'function') {
            el.classList.add('clickable');
            el.style.pointerEvents = 'auto';
            el.style.cursor = 'pointer';
            el.title = 'Click to open stock in Charting';
            el.onclick = (e) => {
                e.stopPropagation();
                try { onClick(); } catch (err) {}
                el.style.display = 'none';
            };
        } else {
            el.classList.remove('clickable');
            el.style.pointerEvents = 'none';
            el.style.cursor = '';
            el.title = '';
            el.onclick = null;
        }
        el.style.opacity = '1';
        el.style.display = 'block';
        clearTimeout(_toastTimer);
        const duration = Math.min(Math.max(Number(ms) || 3200, 900), 6000);
        _toastTimer = setTimeout(() => {
            el.style.display = 'none';
            el.classList.remove('clickable');
        }, duration);
    }
    window.showTvkToast = showTvkToast;

    function openTvkInlinePrompt(title, defaultVal = '', rows = 1) {
        return new Promise((resolve) => {
            if (_inlineModalResolve) {
                const prev = _inlineModalResolve;
                _inlineModalResolve = null;
                prev(null);
            }
            _inlineModalResolve = resolve;
            const modal = document.getElementById('tvk-inline-modal');
            const titleEl = document.getElementById('tvk-inline-modal-title');
            const input = document.getElementById('tvk-inline-modal-input');
            if (!modal || !input) { resolve(null); return; }
            titleEl.textContent = title;
            input.rows = rows;
            input.value = defaultVal || '';
            input.placeholder = rows > 1 ? 'Write note text... (Enter = new line, Ctrl+Enter = save)' : '';
            modal.style.display = 'flex';
            input.onkeydown = (e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    window.closeTvkInlineModal(null);
                } else if (e.key === 'Enter' && (rows === 1 || e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    window.confirmTvkInlineModal();
                }
            };
            setTimeout(() => { input.focus(); input.select(); }, 20);
        });
    }
    window.openTvkInlinePrompt = openTvkInlinePrompt;

    window.confirmTvkInlineModal = function () {
        const input = document.getElementById('tvk-inline-modal-input');
        window.closeTvkInlineModal(input ? input.value : '');
    };

    window.closeTvkInlineModal = function (val) {
        const modal = document.getElementById('tvk-inline-modal');
        if (modal) modal.style.display = 'none';
        if (_inlineModalResolve) {
            const fn = _inlineModalResolve;
            _inlineModalResolve = null;
            fn(val);
        }
    };

    let _tvkNativeFsActive = false;

    function resizeTvkStageImmediate() {
        window.dispatchEvent(new Event('resize'));
        if (_tvkChart && typeof _tvkChart.applyOptions === 'function') {
            const stage = document.getElementById('tvk-chart-stage');
            if (stage) _tvkChart.applyOptions({ width: stage.clientWidth, height: stage.clientHeight });
        }
    }

    function applyTvkFsUiState(fsTarget, isFs) {
        fsTarget.classList.toggle('tvk-stage-fullscreen', !!isFs);
        const btn = document.getElementById('tvk-btn-fullscreen');
        if (btn) btn.classList.toggle('active', !!isFs);
        setTimeout(resizeTvkStageImmediate, 60);
    }

    window.toggleTvkFullScreen = function () {
        const fsTarget = document.getElementById('page-tv-killer') || document.getElementById('tvk-stages-wrapper') || document.getElementById('tvk-chart-stage');
        if (!fsTarget) return;
        const isNativeFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        const isCssFs = fsTarget.classList.contains('tvk-stage-fullscreen');

        if (!isNativeFs && !isCssFs) {
            // Apply full-viewport fixed class immediately so embedded webviews/iframes
            // expand instantaneously even if native Fullscreen API hangs or no-ops.
            _tvkNativeFsActive = false;
            applyTvkFsUiState(fsTarget, true);
            if (fsTarget.requestFullscreen && document.fullscreenEnabled !== false) {
                try {
                    const res = fsTarget.requestFullscreen();
                    if (res && typeof res.then === 'function') {
                        res.then(() => {
                            if (document.fullscreenElement || document.webkitFullscreenElement) {
                                _tvkNativeFsActive = true;
                            }
                        }).catch(() => {});
                    }
                } catch (_e) {}
            }
        } else {
            _tvkNativeFsActive = false;
            if (isNativeFs && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
            applyTvkFsUiState(fsTarget, false);
        }
    };

    document.addEventListener('fullscreenchange', () => {
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        const fsTarget = document.getElementById('page-tv-killer');
        if (isFs) {
            _tvkNativeFsActive = true;
            if (fsTarget) applyTvkFsUiState(fsTarget, true);
        } else if (_tvkNativeFsActive) {
            _tvkNativeFsActive = false;
            if (fsTarget) applyTvkFsUiState(fsTarget, false);
        }
    });

    window.toggleTvkWatchlistRail = function (forceState) {
        const root = document.getElementById('page-tv-killer');
        if (!root) return;
        const isCollapsed = forceState !== undefined ? !forceState : !root.classList.contains('rail-collapsed');
        root.classList.toggle('rail-collapsed', isCollapsed);
        const collapseBtn = document.getElementById('tvk-btn-collapse-rail');
        if (collapseBtn) {
            collapseBtn.title = isCollapsed ? 'Expand Watchlist (Ctrl+B)' : 'Collapse Watchlist (Ctrl+B)';
            collapseBtn.textContent = isCollapsed ? '«' : '»';
        }
        setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
            if (_tvkChart && typeof _tvkChart.applyOptions === 'function') {
                const stage = document.getElementById('tvk-chart-stage');
                if (stage) _tvkChart.applyOptions({ width: stage.clientWidth, height: stage.clientHeight });
            }
        }, 60);
    };

    function initTvkContextMenu() {
        const stage = document.getElementById('tvk-chart-stage');
        const splitStage = document.getElementById('tvk-split-stage');
        const menu = document.getElementById('tvk-context-menu');
        if (!stage || !menu || stage._ctxBound) return;
        stage._ctxBound = true;

        const handlePaneContextMenu = (e, hitEl, lwEl, series, chart, paneBars, isSplit) => {
            if (!series || !chart) return;
            e.preventDefault();
            e.stopPropagation();
            const rect = (lwEl || hitEl).getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const rawPrice = (typeof series.coordinateToPrice === 'function') ? series.coordinateToPrice(y) : null;
            const price = (rawPrice != null && !isNaN(rawPrice) && rawPrice > 0) ? snapToNseTick(rawPrice) : null;
            const logical = chart.timeScale().coordinateToLogical(x);
            const barsRef = Array.isArray(paneBars) ? paneBars : _currentBars;
            const barIdx = (logical != null && barsRef.length) ? Math.max(0, Math.min(barsRef.length - 1, Math.round(logical))) : -1;
            const clickedBar = barIdx >= 0 ? barsRef[barIdx] : null;
            const hitDrawingId = !isSplit ? (e.target?.dataset?.drawingId || e.target?.closest?.('[data-drawing-id]')?.dataset?.drawingId) : null;
            const hitDrawing = hitDrawingId ? (_tvkDrawings || []).find(d => d.id === hitDrawingId) : null;

            const pStr = price != null ? price.toFixed(2) : '--';
            const items = [];

            if (hitDrawing) {
                if (hitDrawing.type === 'text' || hitDrawing.type === 'callout') {
                    items.push({
                        label: `Edit Note Text`,
                        shortcut: 'Dbl-Click',
                        action: () => window.editTvkNoteById && window.editTvkNoteById(hitDrawing.id)
                    });
                }
                if (['trendline', 'ray'].includes(hitDrawing.type)) {
                    items.push({
                        label: `Arm Alert on This ${hitDrawing.type === 'ray' ? 'Ray' : 'Trendline'}`,
                        shortcut: '',
                        action: () => window.armAlertOnSelectedTrendline(hitDrawing)
                    });
                }
                items.push({
                    label: `Delete Selected Drawing`,
                    shortcut: 'Del',
                    danger: true,
                    action: () => {
                        pushDrawingUndoState();
                        _tvkDrawings = (_tvkDrawings || []).filter(d => d.id !== hitDrawing.id);
                        saveTvkDrawingsForSymbol(_currentSymbol);
                        renderTvkDrawings();
                    }
                });
                items.push({ sep: true });
            }

            if (price != null) {
                items.push({
                    label: `Add Alert on ${_currentSymbol} @ ₹${pStr}${isSplit ? ` (${_splitTimeframe})` : ''}`,
                    shortcut: 'Alt+A',
                    action: () => window.createInstantTvkAlert && window.createInstantTvkAlert(price)
                });
                if (!isSplit) {
                    items.push({
                        label: `Place Long R:R Position @ ₹${pStr}`,
                        shortcut: 'Alt+R',
                        action: () => window.openTvkRrTool && window.openTvkRrTool(price)
                    });
                }
            }
            if (clickedBar && !isSplit) {
                const barDtStr = clickedBar.time || clickedBar.date;
                const pinPrice = price != null ? price : clickedBar.high;
                items.push({
                    label: `Pin Note Box to Candle (${barDtStr} @ ₹${Number(pinPrice).toFixed(2)})`,
                    shortcut: 'Alt+K',
                    action: () => window.createTvkCandleNoteAt && window.createTvkCandleNoteAt(barDtStr, pinPrice, x, y, true)
                });
                items.push({
                    label: `Write Text Note on Chart @ ₹${Number(pinPrice).toFixed(2)}`,
                    shortcut: 'Alt+N',
                    action: () => window.createTvkCandleNoteAt && window.createTvkCandleNoteAt(barDtStr, pinPrice, x, y, false)
                });
                items.push({
                    label: `Anchor VWAP from ${clickedBar.time || clickedBar.date}`,
                    shortcut: 'Alt+V',
                    action: () => {
                        if (typeof window.addAnchoredVwapAtTime === 'function') {
                            window.addAnchoredVwapAtTime(clickedBar.time || clickedBar.date, true);
                        } else {
                            const idx = _currentBars.indexOf(clickedBar);
                            if (idx >= 0 && typeof addAnchoredVwapFromBarIndex === 'function') addAnchoredVwapFromBarIndex(idx);
                        }
                    }
                });
            }
            items.push({ sep: true });
            items.push({
                label: `Copy Price ₹${pStr}`,
                shortcut: '',
                action: async () => {
                    try { await navigator.clipboard.writeText(pStr); showTvkToast(`Copied ₹${pStr}`); } catch (err) {}
                }
            });
            items.push({
                label: `Reset Chart View`,
                shortcut: 'Alt+0',
                action: () => { window.resetTvkAutoScale && window.resetTvkAutoScale(); window.setTvkLookback(_currentLookback); }
            });
            items.push({
                label: `${_drawingsHidden ? 'Show' : 'Hide'} All Drawings`,
                shortcut: 'Alt+Shift+H',
                action: () => window.toggleAllTvkDrawingsVisibility()
            });
            items.push({ sep: true });
            items.push({
                label: 'Chart Settings & Styling...',
                shortcut: 'Alt+Shift+S',
                action: () => window.openTvkChartCustomModal && window.openTvkChartCustomModal()
            });
            items.push({ sep: true });

            // 2. Lookback Range Submenu
            const lookbackList = [
                { id: '3m', label: '3 Months' },
                { id: '6m', label: '6 Months' },
                { id: '1y', label: '1 Year' },
                { id: '3y', label: '3 Years' },
                { id: 'max', label: 'Max History' }
            ];
            items.push({
                label: 'Lookback Range',
                shortcut: _currentLookback.toUpperCase(),
                children: lookbackList.map(r => ({
                    label: r.label,
                    checked: _currentLookback === r.id,
                    action: () => window.setTvkLookback && window.setTvkLookback(r.id)
                }))
            });

            // 3. Candle Style Submenu
            const styleList = [
                { id: 'solid', label: 'Solid Classic' },
                { id: 'glass', label: 'Glass Candles' },
                { id: 'gradient', label: 'Gradient Depth' },
                { id: 'hollow', label: 'Hollow Candles' },
                { id: 'hlc', label: 'HLC Bars' }
            ];
            const curCandleStyle = _chartThemeSettings?.candleStyle || 'solid';
            items.push({
                label: 'Candle Style',
                shortcut: curCandleStyle.toUpperCase(),
                children: styleList.map(s => ({
                    label: s.label,
                    checked: curCandleStyle === s.id,
                    action: () => window.setTvkCandleStyleMode && window.setTvkCandleStyleMode(s.id)
                }))
            });

            // 4. Candle Size Submenu
            items.push({
                label: 'Candle Size',
                shortcut: _currentCandleSize,
                children: [
                    {
                        label: 'S (Compact)',
                        checked: _currentCandleSize === 'S',
                        action: () => window.setTvkCandleSize && window.setTvkCandleSize('S')
                    },
                    {
                        label: 'L (Restored 78% Range)',
                        checked: _currentCandleSize === 'L',
                        action: () => window.setTvkCandleSize && window.setTvkCandleSize('L')
                    }
                ]
            });

            function buildCtxNodes(list, parentEl) {
                list.forEach(item => {
                    if (item.sep) {
                        const sepEl = document.createElement('div');
                        sepEl.className = 'tvk-ctx-sep';
                        parentEl.appendChild(sepEl);
                        return;
                    }
                    if (item.subhead) {
                        const sh = document.createElement('div');
                        sh.className = 'tvk-ctx-subhead';
                        sh.textContent = item.subhead;
                        parentEl.appendChild(sh);
                        return;
                    }
                    const row = document.createElement('div');
                    const hasSub = Array.isArray(item.children) && item.children.length > 0;
                    row.className = `tvk-ctx-item${item.danger ? ' danger' : ''}${hasSub ? ' has-sub' : ''}`;

                    const lblWrap = document.createElement('span');
                    lblWrap.className = 'tvk-ctx-label';
                    if (typeof item.checked === 'boolean') {
                        const chk = document.createElement('span');
                        chk.className = 'tvk-ctx-check';
                        chk.textContent = item.checked ? '✓' : '';
                        lblWrap.appendChild(chk);
                    }
                    const txtSpan = document.createElement('span');
                    txtSpan.textContent = item.label;
                    lblWrap.appendChild(txtSpan);
                    row.appendChild(lblWrap);

                    if (item.shortcut) {
                        const sc = document.createElement('span');
                        sc.className = 'tvk-ctx-shortcut';
                        sc.textContent = item.shortcut;
                        row.appendChild(sc);
                    }
                    if (hasSub) {
                        const arr = document.createElement('span');
                        arr.className = 'tvk-ctx-arrow';
                        arr.textContent = '▸';
                        row.appendChild(arr);

                        const sub = document.createElement('div');
                        sub.className = 'tvk-ctx-submenu';
                        buildCtxNodes(item.children, sub);
                        row.appendChild(sub);

                        row.addEventListener('mouseenter', () => {
                            sub.classList.remove('open-left');
                            sub.style.top = '-4px';
                            const rRect = row.getBoundingClientRect();
                            const subW = 248;
                            if (rRect.right + subW > window.innerWidth - 8) {
                                sub.classList.add('open-left');
                            }
                            const subH = Math.min(380, item.children.length * 30 + 16);
                            if (rRect.top + subH > window.innerHeight - 8) {
                                sub.style.top = `${Math.max(-rRect.top + 8, window.innerHeight - 8 - subH - rRect.top)}px`;
                            }
                        });
                    } else {
                        row.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            menu.style.display = 'none';
                            if (typeof item.action === 'function') item.action();
                        });
                    }
                    parentEl.appendChild(row);
                });
            }

            menu.innerHTML = '';
            buildCtxNodes(items, menu);

            menu.style.display = 'block';
            const mw = menu.offsetWidth || 235;
            const mh = menu.offsetHeight || 280;
            menu.style.left = `${Math.min(window.innerWidth - mw - 8, e.clientX)}px`;
            menu.style.top = `${Math.min(window.innerHeight - mh - 8, e.clientY)}px`;
        };

        stage.addEventListener('contextmenu', (e) => {
            const ser = typeof getActivePriceSeries === 'function' ? getActivePriceSeries() : _tvkCandleSeries;
            const lw = document.getElementById('tvk-lw-chart-container') || stage;
            handlePaneContextMenu(e, stage, lw, ser, _tvkChart, _currentBars, false);
        });

        if (splitStage && !splitStage._ctxBound) {
            splitStage._ctxBound = true;
            splitStage.addEventListener('contextmenu', (e) => {
                const lw = document.getElementById('tvk-split-lw-container') || splitStage;
                handlePaneContextMenu(e, splitStage, lw, _splitCandleSeries, _splitChart, _splitBars, true);
            });
        }

        document.addEventListener('click', () => { menu.style.display = 'none'; });
    }

    'use strict';

    const API_BASE = '/api';

    // 6 TradingView Tag Colors (includes Yellow + Orange)
    const TAG_COLORS = {
        red: '#f23645',
        yellow: '#eab308',
        blue: '#2962ff',
        green: '#089981',
        orange: '#ff9800',
        purple: '#a855f7'
    };
    const TAG_ORDER = ['none', 'red', 'yellow', 'blue', 'green', 'orange', 'purple'];
    let _tagListOrders = {};
    try {
        _tagListOrders = JSON.parse(localStorage.getItem('tvk_tag_orders_v1') || '{}') || {};
    } catch (e) { _tagListOrders = {}; }

    // Standard NSE Trading Holidays Set (YYYY-MM-DD) for 2024, 2025, and 2026
    const NSE_HOLIDAYS_SET = new Set([
        // 2024
        '2024-01-22', '2024-01-26', '2024-03-08', '2024-03-25', '2024-03-29',
        '2024-04-11', '2024-04-17', '2024-05-01', '2024-05-20', '2024-06-17',
        '2024-07-17', '2024-08-15', '2024-10-02', '2024-11-01', '2024-11-15',
        '2024-12-25',
        // 2025
        '2025-01-26', '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10',
        '2025-04-14', '2025-04-18', '2025-05-01', '2025-06-07', '2025-08-15',
        '2025-08-27', '2025-10-02', '2025-10-21', '2025-10-22', '2025-11-05',
        '2025-12-25',
        // 2026
        '2026-01-26', '2026-02-17', '2026-03-03', '2026-03-20', '2026-03-26',
        '2026-04-03', '2026-04-14', '2026-05-01', '2026-05-28', '2026-08-15',
        '2026-10-02', '2026-10-20', '2026-10-21', '2026-11-10', '2026-11-24',
        '2026-12-25'
    ]);
    window.isNseHoliday = function (dateStr) {
        return NSE_HOLIDAYS_SET.has(dateStr);
    };

    // Authoritative NSE 6-tier tick size (Circular NSE/CMTR/66133)
    function getNseTickSize(price) {
        const p = Number(price || 0);
        if (p <= 0) return 0.05;
        if (p < 250) return 0.01;
        if (p <= 1000) return 0.05;
        if (p <= 5000) return 0.10;
        if (p <= 10000) return 0.50;
        if (p <= 20000) return 1.00;
        return 5.00;
    }

    function snapToNseTick(price) {
        const p = Number(price || 0);
        if (!Number.isFinite(p) || p <= 0) return 0;
        const tick = getNseTickSize(p);
        return Number((Math.round(p / tick) * tick).toFixed(2));
    }

    function sanitizeExternalUrl(url) {
        const s = String(url || '').trim();
        return /^https?:\/\//i.test(s) ? escapeHtml(s) : '';
    }

    // Unified normalizer for quarterly earnings across Fundamentals Table, Tooltips & 'E' Popover
    function normalizeQuarterRecord(q) {
        if (!q || typeof q !== 'object') return null;
        const fmtQ = typeof formatQuarterMMMYY === 'function'
            ? formatQuarterMMMYY(q.quarter_ended || q.quarter || q.period || q.fq)
            : (q.quarter_ended || q.quarter || q.period || q.fq || '');
        return {
            quarter_ended: q.quarter_ended || '',
            quarter_label: fmtQ,
            filing_date: (q.filing_date || q.announcement_date || q.date || '').substring(0, 10),
            eps: q.reported_eps != null ? Number(q.reported_eps) : (q.eps != null ? Number(q.eps) : null),
            eps_yoy: q.eps_yoy != null ? Number(q.eps_yoy) : (q.yoy_eps != null ? Number(q.yoy_eps) : null),
            eps_qoq: q.eps_qoq != null ? Number(q.eps_qoq) : (q.qoq_eps != null ? Number(q.qoq_eps) : null),
            eps_yoy_status: q.eps_yoy_status || 'normal',
            eps_qoq_status: q.eps_qoq_status || 'normal',
            sales_cr: q.sales_cr != null ? Number(q.sales_cr) : (q.sales != null ? Number(q.sales) : null),
            sales_yoy: q.sales_yoy != null ? Number(q.sales_yoy) : (q.yoy_sales != null ? Number(q.yoy_sales) : null),
            sales_qoq: q.sales_qoq != null ? Number(q.sales_qoq) : (q.qoq_sales != null ? Number(q.qoq_sales) : null),
            sales_yoy_status: q.sales_yoy_status || 'normal',
            sales_qoq_status: q.sales_qoq_status || 'normal',
            opm_pct: q.opm_pct != null ? Number(q.opm_pct) : (q.opm != null ? Number(q.opm) : null),
            pe: q.pe != null ? Number(q.pe) : null
        };
    }

    // Single reusable LightweightCharts v5 series marker handles (prevents stacking leak on symbol flips)
    const _SERIES_MARKERS_MAP = new WeakMap();
    function setSeriesMarkersSafe(series, markers) {
        if (!series) return;
        const safeList = Array.isArray(markers) ? markers : [];
        if (typeof series.setMarkers === 'function') {
            series.setMarkers(safeList);
            return;
        }
        if (window.LightweightCharts && typeof window.LightweightCharts.createSeriesMarkers === 'function') {
            let handle = _SERIES_MARKERS_MAP.get(series);
            if (!handle) {
                handle = window.LightweightCharts.createSeriesMarkers(series, safeList);
                _SERIES_MARKERS_MAP.set(series, handle);
            } else if (typeof handle.setMarkers === 'function') {
                handle.setMarkers(safeList);
            }
        }
    }

    // Dynamic NSE holiday hydration from backend nse_calendar
    async function hydrateNseHolidaysFromBackend() {
        try {
            const res = await fetch('/api/calendar/holidays');
            if (!res.ok) return;
            const json = await res.json();
            const lists = [json.holidays_2026, json.holidays_2027, json.holidays];
            lists.forEach(col => {
                if (!col) return;
                if (Array.isArray(col)) {
                    col.forEach(h => {
                        const d = typeof h === 'string' ? h : (h?.date || '');
                        if (d && d.length >= 10) NSE_HOLIDAYS_SET.add(d.substring(0, 10));
                    });
                } else if (typeof col === 'object') {
                    Object.keys(col).forEach(k => {
                        if (/^\d{4}-\d{2}-\d{2}/.test(k)) NSE_HOLIDAYS_SET.add(k.substring(0, 10));
                    });
                }
            });
            if (typeof json.is_today_holiday === 'boolean') window._holidayToday = json.is_today_holiday;
        } catch (e) {}
    }

    // Terminal State
    let _tvkChart = null;
    let _tvkCandleSeries = null;
    let _tvkHlcBarSeries = null;
    let _tvkVolumeSeries = null;
    let _tvkVolSmaSeries = null;

    let _currentSymbol = localStorage.getItem('tvk_active_symbol') || 'RELIANCE';
    let _currentTimeframe = '1D';
    let _lastRenderedTimeframe = null;
    let _explicitLookbackRequested = false;
    let _currentLookback = '6m';
    let _currentBars = [];
    let _currentBarsSymbol = '';
    const _currentRiskData = Object.create(null);
    let _watchlistStocks = [];
    let _filteredWatchlist = [];
    


    let _wlSearchQuery = '';
    let _renderGen = 0;
    let _tvkSelectAbortCtrl = null;
    let _tvkAuxTimer = null;
    let _tvkPrefetchTimer = null;

    // Persistent State in localStorage
    let _customEmas = JSON.parse(localStorage.getItem('tvk_custom_emas_v2') || 'null') || [
        { id: 'ema_10', enabled: true, period: 10, color: '#3b82f6', opacity: 0.95, width: 1.5 },
        { id: 'ema_20', enabled: true, period: 20, color: '#f59e0b', opacity: 0.95, width: 1.5 },
        { id: 'ema_50', enabled: false, period: 50, color: '#a855f7', opacity: 0.90, width: 1.5 },
        { id: 'ema_200', enabled: false, period: 200, color: '#64748b', opacity: 0.85, width: 2.0 }
    ];

    let _volSettings = JSON.parse(localStorage.getItem('tvk_vol_settings_v2') || 'null') || {
        enableHVE: true,
        enableHVY: true,
        enableHVQ: true
    };

    // Vertical Compression State: S (Compact, default) vs L (Large, restored 78% dynamic range)
    const COMPRESSION_MAP = {
        S: { top: 0.22, bottom: 0.42 },       // S: Compact (Default)
        L: { top: 0.08, bottom: 0.14 },       // L: Large (Restored 78% candle range)
        low: { top: 0.08, bottom: 0.14 },     // Expanded
        med: { top: 0.22, bottom: 0.42 },     // Balanced
        high: { top: 0.30, bottom: 0.48 }     // Compressed
    };
    let _currentCandleSize = localStorage.getItem('tvk_candle_size') || 'S';
    let _currentCompression = _currentCandleSize;
    let _activeAlertPriceLines = [];
    let _tvkActiveAlerts = []; // [{ alert, priceLine, tagEl }]
    let _tvkHoverPrice = null; // Last tracked price under crosshair for instant Alt+A alerts
    let _tvkHoverTime = null; // Last tracked bar time under crosshair for instant Alt+J rays
    let _tvkHoverPane = 'main'; // 'main' | 'split' (tracks active cursor pane accurately)

    let _symbolTags = JSON.parse(localStorage.getItem('tvk_symbol_tags_v1') || '{}');
    let _activeTagFilter = 'all';
    let _watchlistsMap = {};
    let _activeWatchlistName = localStorage.getItem('tvk_active_wl_name') || 'All Watchlist';
    let _lastCustomWatchlistName = localStorage.getItem('tvk_last_custom_wl_name') || '';
    let _chartStyleType = 'candles'; // 'candles' | 'hollow' | 'hlc'
    let _dynamicEmaSeriesList = [];
    let _cachedEventsData = { earnings: [], circuit_history: [], upcoming_circuit: null };

    // Phase 3: Catalyst Track State ('A' & 'N')
    let _currentCatalysts = [];
    let _groupedCatalystsByDate = {};
    let _isPopoverPinned = false;
    let _pinnedDateKey = null;
    let _timeScaleSubscribed = false;

    // Single-subscription crosshair state (prevents unbounded listener leaks - Task 1)
    let _crosshairBound = false;
    let _activeBarMap = Object.create(null);
    let _activeVolSmaMap = Object.create(null);
    let _activeEarningsMap = Object.create(null);
    let _activeIpoMap = Object.create(null);
    let _activeCatalystDateSet = new Set();

    // Log scale state (Task 5.2)
    let _isLogScale = localStorage.getItem('tvk_log_scale') !== '0'; // Default ON for momentum equity charts

    // Zero-Latency 25-Symbol LRU Prefetch Cache (Task 5.4)
    const _CHART_LRU_CACHE = new Map(); // key: `${SYM}|${TF}` -> { ts, bars }
    const _LRU_MAX_ENTRIES = 25;
    const _LRU_TTL_MS = 45000;

    // Backend SQLite state sync timer (Task 4.3)
    let _stateSaveTimer = null;

    // Plug-and-play hook for external Volume Indicator logic
    let _customVolumeIndicatorFn = null;

    const AVATAR_PALETTE = [
        '#b91c1c', '#15803d', '#6d28d9', '#0369a1',
        '#b45309', '#be185d', '#0f766e', '#4338ca'
    ];

    function getAvatarColor(sym) {
        let hash = 0;
        for (let i = 0; i < sym.length; i++) {
            hash = sym.charCodeAt(i) + ((hash << 5) - hash);
        }
        return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
    }

    function fmtNum(val, decimals = 2) {
        if (val == null || isNaN(val)) return '--';
        return Number(val).toLocaleString('en-IN', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    }

    function fmtCompactVol(val) {
        if (val == null || isNaN(val)) return '--';
        const v = Number(val);
        if (v >= 1e7) return (v / 1e7).toFixed(2) + 'Cr';
        if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
        if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
        return String(Math.round(v));
    }

    function hexToRgba(hex, alpha = 1.0) {
        const clean = (hex || '#3b82f6').replace('#', '');
        const bigint = parseInt(clean.length === 3
            ? clean.split('').map(c => c + c).join('')
            : clean, 16);
        const r = (bigint >> 16) & 255;
        const g = (bigint >> 8) & 255;
        const b = bigint & 255;
        return `rgba(${r}, ${g}, ${b}, ${Math.max(0.05, Math.min(1, Number(alpha)))})`;
    }

    function localCalculateEMA(data, period) {
        if (typeof window.calculateEMA === 'function') {
            return window.calculateEMA(data, period);
        }
        if (!data || data.length < period) return [];
        const k = 2 / (period + 1);
        const emaArray = [];
        let sum = 0;
        for (let i = 0; i < period; i++) {
            sum += Number(data[i].close || 0);
        }
        let prevEma = sum / period;
        emaArray.push({ time: data[period - 1].time || data[period - 1].date, value: prevEma });
        for (let i = period; i < data.length; i++) {
            const close = Number(data[i].close || 0);
            const currentEma = (close - prevEma) * k + prevEma;
            emaArray.push({ time: data[i].time || data[i].date, value: currentEma });
            prevEma = currentEma;
        }
        return emaArray;
    }

    // =========================================================================
    // SPRINT 1 P0 SUITE: CROSSHAIR, STATE SYNC, RULER, LOG SCALE, PREFETCH
    // =========================================================================

    const IST_OFFSET_SEC = 19800; // UTC +05:30

    function rebuildCrosshairLookupMaps(bars) {
        const barMap = Object.create(null);
        const smaMap = Object.create(null);
        if (Array.isArray(bars)) {
            let rollingSum = 0;
            for (let i = 0; i < bars.length; i++) {
                const b = bars[i];
                const t = b.time || b.date;
                const vol = Number(b.volume || 0);
                rollingSum += vol;
                if (i >= 20) rollingSum -= Number(bars[i - 20].volume || 0);
                const count = Math.min(i + 1, 20);
                barMap[t] = { bar: b, prev: i > 0 ? bars[i - 1] : b, idx: i };
                smaMap[t] = count > 0 ? rollingSum / count : vol;
            }
        }
        _activeBarMap = barMap;
        _activeVolSmaMap = smaMap;
    }

    function rebuildEventLookupMaps() {
        const earnMap = Object.create(null);
        const ipoMap = Object.create(null);
        const ev = _cachedEventsData || {};
        if (Array.isArray(ev.earnings)) {
            ev.earnings.forEach(e => {
                const d = (e.filing_date || e.announcement_date || e.date || '').substring(0, 10);
                if (d) earnMap[d] = e;
            });
        }
        if (Array.isArray(ev.ipo_lockins) && ev.ipo_lockins.length > 0) {
            ev.ipo_lockins.forEach(item => {
                const d = (item.time || item.date || item.unlock_date || item.target_date || '').substring(0, 10);
                if (d && !ipoMap[d]) ipoMap[d] = item;
            });
        } else if (Array.isArray(ev.markers) && ev.markers.some(m => m.event_type === 'ipo_lockin')) {
            ev.markers.forEach(m => {
                if (m.event_type === 'ipo_lockin' && m.time) {
                    const d = String(m.time).substring(0, 10);
                    if (!ipoMap[d]) ipoMap[d] = m;
                }
            });
        } else if (typeof window.computeIpoLockinMarkers === 'function' && _currentBars.length) {
            const pool = window.allStocks || _watchlistStocks || [];
            const stockObj = pool.find(s => s.symbol === _currentSymbol) || (window._iposData || []).find(s => s.symbol === _currentSymbol);
            const ld = stockObj?.listing_date || ev.listing_date;
            if (ld) {
                window.computeIpoLockinMarkers(ld, _currentBars, _currentSymbol).forEach(m => {
                    const d = m.time ? String(m.time).substring(0, 10) : '';
                    if (d && !ipoMap[d]) ipoMap[d] = m;
                });
            }
        }
        _activeEarningsMap = earnMap;
        _activeIpoMap = ipoMap;
    }

    function showEventTooltip(point, earnEv, ipoEv, timeKey) {
        const container = document.getElementById('tvk-lw-chart-container') || document.getElementById('tvk-chart-stage');
        if (!container) return;
        let tooltipEl = container.querySelector('.tvk-catalyst-tooltip');
        if (!tooltipEl) {
            tooltipEl = document.createElement('div');
            tooltipEl.className = 'chart-catalyst-tooltip tvk-catalyst-tooltip';
            tooltipEl.style.display = 'none';
            container.appendChild(tooltipEl);
        }

        if (ipoEv && (ipoEv.details || ipoEv.tier_name)) {
            const d = ipoEv.details || ipoEv;
            tooltipEl.className = 'chart-catalyst-tooltip tvk-catalyst-tooltip lockin-catalyst';
            tooltipEl.innerHTML = `
                <div class="catalyst-tooltip-header">
                    <span class="catalyst-tooltip-date">${d.date || ipoEv.time || timeKey}</span>
                    <span class="catalyst-tooltip-badge" style="background:#ef4444; color:#fff; font-weight:700;">IPO Lock-In Expiry</span>
                </div>
                <div style="font-weight:700; margin-bottom:6px; color:#fca5a5; font-size:0.86rem;">
                    ${_currentSymbol || ''} · ${d.tier_name || 'Lock-in Expiry'}
                </div>
                <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.3); padding:8px 10px; border-radius:6px; font-size:0.75rem; line-height:1.5; margin-bottom:6px;">
                    <div><b style="color:#fff;">Stakeholder:</b> <span style="color:#fecaca;">${d.stakeholder || 'Investors'}</span></div>
                    <div><b style="color:#fff;">Duration:</b> <span style="color:#fecaca;">${d.duration || '--'}</span></div>
                    <div><b style="color:#fff;">Shares Unlocked:</b> <span style="color:#fecaca;">${d.shares_unlocked || '--'}</span></div>
                </div>
                <div style="color:#94a3b8; font-size:0.7rem; display:flex; justify-content:space-between; margin-top:4px;">
                    <span>Listing Date: <b style="color:#cbd5e1;">${d.listing_date || '--'}</b></span>
                    <span>Unlock Date: <b style="color:#ef4444;">${d.target_date || d.date || ipoEv.time}</b></span>
                </div>
            `;
        } else if (earnEv) {
            const q = earnEv;
            const epsYoy = q.eps_yoy != null ? Number(q.eps_yoy) : null;
            const epsQoq = q.eps_qoq != null ? Number(q.eps_qoq) : null;
            const salesYoy = q.sales_yoy != null ? Number(q.sales_yoy) : null;
            const salesQoq = q.sales_qoq != null ? Number(q.sales_qoq) : null;
            const peVal = q.pe != null ? Number(q.pe) : null;
            const peChg = q.pe_change != null ? Number(q.pe_change) : null;

            const fmtMetric = (val) => {
                if (val == null || isNaN(val)) return '<span style="color:#64748b;">--</span>';
                const sign = val > 0 ? '+' : '';
                const col = val > 0 ? '#10b981' : (val < 0 ? '#ef4444' : '#94a3b8');
                return `<span style="color:${col}; font-weight:700;">${sign}${val}%</span>`;
            };

            const fmtPeChange = (val) => {
                if (val == null || isNaN(val)) return '';
                const sign = val > 0 ? '+' : '';
                const label = val > 0 ? 'Expansion' : (val < 0 ? 'Contraction' : 'Flat');
                const col = val < 0 ? '#10b981' : '#f59e0b';
                return `<span style="color:${col}; font-size:0.75rem; margin-left:6px; font-weight:600;">(${sign}${val} ${label})</span>`;
            };

            tooltipEl.className = 'chart-catalyst-tooltip tvk-catalyst-tooltip earnings-catalyst';
            tooltipEl.innerHTML = `
                <div class="catalyst-tooltip-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:5px; margin-bottom:8px;">
                    <span class="catalyst-tooltip-date" style="color:#94a3b8; font-size:0.75rem;">${q.announcement_date || q.date || timeKey}</span>
                    <span class="catalyst-tooltip-badge" style="background:#10b981; color:#fff; font-weight:700; padding:2px 7px; border-radius:4px; font-size:0.7rem; letter-spacing:0.5px;">E · EARNINGS DAY</span>
                </div>
                <div style="font-weight:700; margin-bottom:8px; color:#38bdf8; font-size:0.88rem; display:flex; justify-content:space-between; align-items:center;">
                    <span>${_currentSymbol || ''} · ${q.quarter_name || (q.quarter_ended ? 'Q ended ' + q.quarter_ended : 'Quarterly Results')}</span>
                    <span style="font-size:0.7rem; background:rgba(16,185,129,0.15); color:#34d399; padding:2px 6px; border-radius:4px; border:1px solid rgba(16,185,129,0.3);">Verified Board Results</span>
                </div>
                <table style="width:100%; border-collapse:collapse; font-size:0.78rem; font-family:'JetBrains Mono',monospace;">
                    <tbody>
                        <tr style="border-bottom:1px solid rgba(255,255,255,0.05); height:22px;">
                            <td style="color:#94a3b8;">Sales Growth:</td>
                            <td style="text-align:right;">YoY: ${fmtMetric(salesYoy)} &nbsp; QoQ: ${fmtMetric(salesQoq)}</td>
                        </tr>
                        <tr style="border-bottom:1px solid rgba(255,255,255,0.05); height:22px;">
                            <td style="color:#94a3b8;">EPS Growth:</td>
                            <td style="text-align:right;">YoY: ${fmtMetric(epsYoy)} &nbsp; QoQ: ${fmtMetric(epsQoq)}</td>
                        </tr>
                        <tr style="height:22px;">
                            <td style="color:#94a3b8;">Valuation:</td>
                            <td style="text-align:right; color:#e2e8f0;">P/E: <b>${peVal != null ? peVal.toFixed(1) : '--'}</b> ${fmtPeChange(peChg)}</td>
                        </tr>
                    </tbody>
                </table>
            `;
        } else {
            hideEventTooltip();
            return;
        }

        tooltipEl.style.display = 'block';
        if (point) {
            const left = Math.min(container.clientWidth - 280, Math.max(10, point.x + 15));
            const top = Math.min(container.clientHeight - 180, Math.max(10, point.y - 40));
            tooltipEl.style.left = `${left}px`;
            tooltipEl.style.top = `${top}px`;
        }
    }

    function hideEventTooltip() {
        const container = document.getElementById('tvk-lw-chart-container') || document.getElementById('tvk-chart-stage');
        const tip = container ? container.querySelector('.tvk-catalyst-tooltip') : document.getElementById('tvk-event-hover-tooltip');
        if (tip) tip.style.display = 'none';
    }

    function initSingleCrosshairListener() {
        if (!_tvkChart || _crosshairBound) return;
        _crosshairBound = true;

        _tvkChart.subscribeCrosshairMove(param => {
            const bars = _currentBars;
            if (!bars || !bars.length) return;

            if (param && param.point) {
                const series = getActivePriceSeries();
                if (series) {
                    const p = series.coordinateToPrice(param.point.y);
                    if (p != null && !isNaN(p) && p > 0) {
                        _tvkHoverPrice = snapToNseTick(p);
                        _tvkHoverPane = 'main';
                        window._activeChartHoverInfo = null;
                    }
                }
            }
            if (param && param.time) {
                _tvkHoverTime = param.time;
            }

            if (!param || !param.time || !_activeBarMap[param.time]) {
                const last = bars[bars.length - 1];
                const prev = bars.length > 1 ? bars[bars.length - 2] : last;
                updateHeaderAndLegend(last, prev, false);
                const volCurEl = document.getElementById('tvk-vol-cur');
                const volSmaEl = document.getElementById('tvk-vol-sma');
                if (volCurEl) volCurEl.textContent = fmtCompactVol(last.volume);
                if (volSmaEl && _activeVolSmaMap[last.time] != null) {
                    volSmaEl.textContent = fmtCompactVol(_activeVolSmaMap[last.time]);
                }
                hideEventTooltip();
                return;
            }

            const entry = _activeBarMap[param.time];
            if (entry.bar && entry.bar.is_future_spacer) {
                const last = bars[bars.length - 1];
                const prevHist = bars.length > 1 ? bars[bars.length - 2] : last;
                updateHeaderAndLegend(last, prevHist, true);
            } else {
                updateHeaderAndLegend(entry.bar, entry.prev, true);
                const volCurEl = document.getElementById('tvk-vol-cur');
                const volSmaEl = document.getElementById('tvk-vol-sma');
                if (volCurEl) volCurEl.textContent = fmtCompactVol(entry.bar.volume);
                if (volSmaEl && _activeVolSmaMap[param.time] != null) {
                    volSmaEl.textContent = fmtCompactVol(_activeVolSmaMap[param.time]);
                }
            }

            // Event hover lookup uses freshly populated maps for the CURRENT symbol
            const dateKey = typeof param.time === 'number'
                ? new Date(param.time * 1000).toISOString().substring(0, 10)
                : toBarKey(param.time);

            if (_activeEarningsMap[dateKey] || _activeIpoMap[dateKey]) {
                showEventTooltip(param.point, _activeEarningsMap[dateKey], _activeIpoMap[dateKey], dateKey);
            } else {
                hideEventTooltip();
            }
        });
    }

    function getActivePriceSeries() {
        const style = _chartThemeSettings?.candleStyle || _chartStyleType;
        if (style === 'hlc' && _tvkHlcBarSeries) {
            return _tvkHlcBarSeries;
        }
        return _tvkCandleSeries;
    }

    function getCurrentLiveLtp() {
        if (_currentBars && _currentBars.length > 0) {
            return Number(_currentBars[_currentBars.length - 1].close || 0);
        }
        return 0;
    }

    async function commitTvkAlertPriceUpdate(alertObj, newPrice) {
        const cleanPrice = Number(Number(newPrice).toFixed(2));
        if (!alertObj || !alertObj.id || isNaN(cleanPrice) || cleanPrice <= 0) return;

        const cmp = getCurrentLiveLtp();
        const newDirection = (cmp > 0 && cleanPrice < cmp) ? 'below' : 'above';

        alertObj.target_price = cleanPrice;
        alertObj.targetPrice = cleanPrice;
        alertObj.direction = newDirection;

        try {
            await fetch(`${API_BASE}/alerts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    alerts: [{
                        id: alertObj.id,
                        symbol: _currentSymbol,
                        target_price: cleanPrice,
                        targetPrice: cleanPrice,
                        direction: newDirection,
                        note: alertObj.note || alertObj.notes || `Crossing ₹${cleanPrice.toFixed(2)}`
                    }]
                })
            });
            showTvkToast(`Alert updated: ${_currentSymbol} crossing ₹${cleanPrice.toFixed(2)} (${newDirection})`);
        } catch (err) {
            console.error('[TV-Killer] Failed to persist updated alert:', err);
        }

        if (typeof _layoutMode !== 'undefined' && _layoutMode === '1x2' && typeof syncDailyAlertsToSplitPane === 'function') {
            syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
        }
        requestAnimationFrame(syncAlertTagsPositions);
    }

    function getIntervalSeconds(tf) {
        const raw = String(tf || '').trim();
        if (!raw || raw === '1M' || raw === '1D' || raw === '1W' || /^1mo(nth)?$/i.test(raw)) {
            return 0;
        }
        const map = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '60m': 3600, '75m': 4500, '125m': 7500 };
        return map[raw.toLowerCase()] || 0;
    }

    function getNseCandleBounds(nowEpochUtcSec, tf) {
        const tfSec = getIntervalSeconds(tf);
        if (!tfSec) return null;

        const istShiftedNow = Math.floor(nowEpochUtcSec) + IST_OFFSET_SEC;
        const istDayStart = Math.floor(istShiftedNow / 86400) * 86400;
        const sessionOpenIst = istDayStart + (9 * 3600 + 15 * 60);   // 09:15:00 IST
        const sessionCloseIst = istDayStart + (15 * 3600 + 30 * 60); // 15:30:00 IST

        const clampedNow = Math.min(istShiftedNow, sessionCloseIst - 1);
        const elapsed = Math.max(0, clampedNow - sessionOpenIst);
        const bucketStartIst = sessionOpenIst + Math.floor(elapsed / tfSec) * tfSec;
        const bucketEndIst = Math.min(bucketStartIst + tfSec, sessionCloseIst);

        const lastBar = _currentBars.length ? _currentBars[_currentBars.length - 1] : null;
        const barsAreIstShifted = !lastBar || typeof lastBar.time !== 'number'
            ? true
            : Math.abs(lastBar.time - istShiftedNow) < Math.abs(lastBar.time - nowEpochUtcSec);

        const barTime = barsAreIstShifted ? bucketStartIst : (bucketStartIst - IST_OFFSET_SEC);
        const remainingSec = Math.max(0, bucketEndIst - istShiftedNow);

        return { barTime, remainingSec, isMarketOpen: istShiftedNow >= sessionOpenIst && istShiftedNow < sessionCloseIst };
    }

    function getLiveVolumeBarColor(vol, isUp, bars) {
        const n = bars.length;
        if (n < 2) return isUp ? '#089981' : '#f23645';

        let maxAll = 0, max252 = 0, max63 = 0, sum20 = 0;
        const count20 = Math.min(20, n - 1);
        for (let i = 0; i < n - 1; i++) {
            const v = Number(bars[i].volume || 0);
            if (v > maxAll) maxAll = v;
            if (i >= n - 1 - 252 && v > max252) max252 = v;
            if (i >= n - 1 - 63 && v > max63) max63 = v;
            if (i >= n - 1 - count20) sum20 += v;
        }
        const sma20 = count20 > 0 ? sum20 / count20 : vol;

        const isHVE = n >= 21 && vol > maxAll && vol > 0;
        const isHVY = !isHVE && n >= 64 && vol > max252 && vol > 0;
        const isHVQ = !isHVE && !isHVY && n >= 21 && vol > max63 && vol > 0;

        if (isHVE && _volSettings.enableHVE) return '#39ff14';
        if ((isHVY || (isHVE && !_volSettings.enableHVE)) && _volSettings.enableHVY) return '#2962ff';
        if ((isHVQ || ((isHVE || isHVY) && !_volSettings.enableHVY)) && _volSettings.enableHVQ) return '#00bcd4';
        return isUp ? '#089981' : '#f23645';
    }

    function applyLiveTickToActiveChart(tick) {
        if (!tick || !_currentBars.length || _replayFullBars) return;
        const ltp = Number(tick.ltp || tick.price || 0);
        if (ltp <= 0) return;

        let lastBar = _currentBars[_currentBars.length - 1];
        // Anti-corruption sanity guard: reject rogue ticks / mid-bar teleports
        const refPrice = lastBar ? (Number(lastBar.close) || Number(lastBar.open) || 0) : 0;
        const isIntraday = getIntervalSeconds(_currentTimeframe) > 0;
        const todayIstCheck = (_currentTimeframe === '1D') ? getTodayIstDateStr() : '';
        const isExistingTodayDaily = (_currentTimeframe === '1D' && lastBar && toBarKey(lastBar.time) === todayIstCheck);
        const maxSingleTickJump = (isIntraday || isExistingTodayDaily) ? 0.08 : 0.20;
        if (refPrice > 0 && Math.abs(ltp - refPrice) / refPrice > maxSingleTickJump) {
            console.warn(`[TVK] SANITY REJECTED rogue tick for ${_currentSymbol}: ${ltp} deviates >${Math.round(maxSingleTickJump * 100)}% from bar close ${refPrice}`);
            return;
        }
        const nowEpochUtc = tick.ts ? Number(tick.ts) : (Date.now() / 1000);

        if (isIntraday) {
            const bounds = getNseCandleBounds(nowEpochUtc, _currentTimeframe);
            if (!bounds || !bounds.isMarketOpen) return;

            if (typeof lastBar.time === 'number' && bounds.barTime > lastBar.time) {
                const newBar = { time: bounds.barTime, open: ltp, high: ltp, low: ltp, close: ltp, volume: 0 };
                _currentBars.push(newBar);
                lastBar = newBar;
            } else {
                if (ltp > lastBar.high) lastBar.high = ltp;
                if (ltp < lastBar.low) lastBar.low = ltp;
                lastBar.close = ltp;
            }

            if (tick.vol != null && Number(tick.vol) >= 0) {
                let priorVolToday = 0;
                const lastDay = Math.floor(Number(lastBar.time) / 86400);
                for (let bi = _currentBars.length - 2; bi >= 0; bi--) {
                    if (Math.floor(Number(_currentBars[bi].time) / 86400) === lastDay) {
                        priorVolToday += Number(_currentBars[bi].volume || 0);
                    } else break;
                }
                lastBar.volume = Math.max(0, Number(tick.vol) - priorVolToday);
            }
        } else if (_currentTimeframe === '1D') {
            const todayIst = getTodayIstDateStr();
            const lastKey = toBarKey(lastBar.time);
            if (lastKey < todayIst) {
                // Strict Market Trading Day & Hours Guard:
                // NEVER create a new developing daily candle if today is a weekend, holiday, or before market opens (09:15 IST)!
                const istNow = new Date(Date.now() + (typeof IST_OFFSET_SEC !== 'undefined' ? IST_OFFSET_SEC : 19800) * 1000);
                const dayOfWeek = istNow.getUTCDay(); // 0 is Sun, 6 is Sat
                const minsToday = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
                const isMarketSession = dayOfWeek >= 1 && dayOfWeek <= 5 && minsToday >= (9 * 60 + 15) && minsToday < (15 * 60 + 42);
                const isHoliday = (typeof window.isNseHoliday === 'function' && window.isNseHoliday(todayIst)) ||
                                  (window._holidayToday === true);

                if (!isMarketSession || isHoliday) {
                    return; // Market is closed/holiday: DO NOT append duplicate candle
                }
                if (!tick.vol || Number(tick.vol) <= 0) {
                    return;
                }

                // Roll into today's new daily bar instead of corrupting yesterday's close
                const op = (tick.open != null && Number(tick.open) > 0) ? Number(tick.open) : ltp;
                const hi = Math.max(Number(tick.high || ltp), op, ltp);
                const lo = Math.min(Number(tick.low > 0 ? tick.low : ltp), op, ltp);
                lastBar = { time: todayIst, open: op, high: hi, low: lo, close: ltp, volume: Number(tick.vol || 0) };
                _currentBars.push(lastBar);
            } else if (lastKey === todayIst) {
                if (tick.high != null && Number(tick.high) > lastBar.high) lastBar.high = Number(tick.high);
                if (tick.low != null && Number(tick.low) > 0 && Number(tick.low) < lastBar.low) lastBar.low = Number(tick.low);
                if (ltp > lastBar.high) lastBar.high = ltp;
                if (ltp < lastBar.low) lastBar.low = ltp;
                lastBar.close = ltp;
                if (tick.vol != null && Number(tick.vol) > 0) lastBar.volume = Number(tick.vol);
            } else {
                return;
            }
        } else {
            // 1W or 1M: preserve prior-days volume in period and add today's intraday volume
            if (ltp > lastBar.high) lastBar.high = ltp;
            if (ltp < lastBar.low) lastBar.low = ltp;
            lastBar.close = ltp;
            if (tick.vol != null && Number(tick.vol) > 0) {
                lastBar.volume = _basePriorPeriodVolume + Number(tick.vol);
            }
        }

        const priceSeries = getActivePriceSeries();
        if (priceSeries) {
            priceSeries.update({
                time: lastBar.time, open: lastBar.open, high: lastBar.high, low: lastBar.low, close: lastBar.close
            });
        }
        if (_tvkVolumeSeries) {
            const isUp = lastBar.close >= lastBar.open;
            _tvkVolumeSeries.update({
                time: lastBar.time,
                value: Number(lastBar.volume || 0),
                color: getLiveVolumeBarColor(Number(lastBar.volume || 0), isUp, _currentBars)
            });
        }
        const prevBar = _currentBars.length > 1 ? _currentBars[_currentBars.length - 2] : lastBar;
        _activeBarMap[lastBar.time] = { bar: lastBar, prev: prevBar, idx: _currentBars.length - 1 };
    }

    function syncTvkStateToBackend(partialPayload) {
        _pendingStatePayload = { ..._pendingStatePayload, ...(partialPayload || {}) };
        clearTimeout(_stateSaveTimer);
        _stateSaveTimer = setTimeout(() => {
            const toSend = _pendingStatePayload;
            _pendingStatePayload = {};
            fetch('/api/tvk/state', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(toSend)
            }).catch(err => console.warn('[TV-Killer] State sync failed:', err));
        }, 250);
    }

    async function hydrateTvkStateFromSQLite() {
        try {
            const res = await fetch('/api/tvk/state');
            if (!res.ok) return;
            const json = await res.json();
            const st = json.state || {};

            if (st.watchlists && typeof st.watchlists === 'object' && Object.keys(st.watchlists).length > 0) {
                const cleaned = {};
                let removedReserved = false;
                Object.entries(st.watchlists).forEach(([k, v]) => {
                    if (k && k !== 'All Watchlist' && !k.startsWith('tag:') && !k.startsWith('scan:')) {
                        cleaned[k] = v;
                    } else {
                        removedReserved = true;
                    }
                });
                _watchlistsMap = cleaned;
                if (removedReserved) {
                    syncTvkStateToBackend({ watchlists: _watchlistsMap });
                }
            } else if (Object.keys(_watchlistsMap).length > 0) {
                syncTvkStateToBackend({ watchlists: _watchlistsMap });
            }

            if (st.symbol_tags && Object.keys(st.symbol_tags).length > 0) {
                _symbolTags = st.symbol_tags;
                localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
            } else if (Object.keys(_symbolTags).length > 0) {
                syncTvkStateToBackend({ symbol_tags: _symbolTags });
            }

            if (st.tag_orders && typeof st.tag_orders === 'object' && Object.keys(st.tag_orders).length > 0) {
                _tagListOrders = st.tag_orders;
                localStorage.setItem('tvk_tag_orders_v1', JSON.stringify(_tagListOrders));
            } else if (Object.keys(_tagListOrders).length > 0) {
                syncTvkStateToBackend({ tag_orders: _tagListOrders });
            }

            if (Array.isArray(st.custom_emas) && st.custom_emas.length > 0) {
                _customEmas = st.custom_emas;
                localStorage.setItem('tvk_custom_emas_v2', JSON.stringify(_customEmas));
            }
            if (st.vol_settings) {
                _volSettings = st.vol_settings;
                localStorage.setItem('tvk_vol_settings_v2', JSON.stringify(_volSettings));
            }
        } catch (e) {
            console.warn('[TV-Killer] SQLite state hydration fallback to localStorage:', e);
        }
    }

    function resolveDrawingTimeToX(anchorTime) {
        if (!_tvkChart || anchorTime == null) return null;
        const ts = _tvkChart.timeScale();
        const direct = ts.timeToCoordinate(anchorTime);
        if (direct !== null) return direct;

        if (!_currentBars || !_currentBars.length) return null;

        const targetSec = typeof anchorTime === 'number'
            ? anchorTime
            : Math.floor(Date.parse(String(anchorTime).substring(0, 10) + 'T00:00:00Z') / 1000);

        if (isNaN(targetSec)) return null;

        let lo = 0, hi = _currentBars.length - 1, bestIdx = 0, bestDiff = Infinity;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const bTime = _currentBars[mid].time;
            const bSec = typeof bTime === 'number'
                ? bTime
                : Math.floor(Date.parse(String(bTime).substring(0, 10) + 'T00:00:00Z') / 1000);
            const diff = Math.abs(bSec - targetSec);
            if (diff < bestDiff) { bestDiff = diff; bestIdx = mid; }
            if (bSec < targetSec) lo = mid + 1;
            else hi = mid - 1;
        }
        return ts.timeToCoordinate(_currentBars[bestIdx].time);
    }

    function bindVerticalScaleRedrawSync() {
        const stage = document.getElementById('tvk-chart-stage');
        if (!stage || stage._tvkScaleSyncBound) return;
        stage._tvkScaleSyncBound = true;

        let rafScheduled = false;
        const scheduleRedraw = () => {
            if (rafScheduled) return;
            rafScheduled = true;
            requestAnimationFrame(() => {
                rafScheduled = false;
                if (typeof window.redrawTvkDrawings === 'function') window.redrawTvkDrawings();
                if (typeof window.syncTvkAlertOverlayPositions === 'function') window.syncTvkAlertOverlayPositions();
                if (typeof window.renderTvkRrOverlay === 'function') window.renderTvkRrOverlay();
            });
        };

        stage.addEventListener('pointermove', (e) => {
            if (e.buttons > 0) {
                scheduleRedraw();
                // If dragging on the right price scale, auto-scale is no longer strictly locked
                const rect = stage.getBoundingClientRect();
                if (e.clientX - rect.left > rect.width - 65) {
                    const autoBtn = document.getElementById('tvk-axis-btn-auto');
                    if (autoBtn) autoBtn.classList.remove('active');
                }
            }
        }, { passive: true });
        stage.addEventListener('wheel', scheduleRedraw, { passive: true });
        stage.addEventListener('dblclick', () => {
            scheduleRedraw();
            window.resetTvkAutoScale();
        }, { passive: true });
    }

    window.toggleTvkLogScale = function (forceState) {
        _isLogScale = typeof forceState === 'boolean' ? forceState : !_isLogScale;
        localStorage.setItem('tvk_log_scale', _isLogScale ? '1' : '0');
        if (_tvkChart && typeof _tvkChart.priceScale === 'function') {
            _tvkChart.priceScale('right').applyOptions({
                mode: _isLogScale
                    ? LightweightCharts.PriceScaleMode.Logarithmic
                    : LightweightCharts.PriceScaleMode.Normal
            });
        }
        if (_splitChart && typeof _splitChart.priceScale === 'function') {
            _splitChart.priceScale('right').applyOptions({
                mode: _isLogScale
                    ? LightweightCharts.PriceScaleMode.Logarithmic
                    : LightweightCharts.PriceScaleMode.Normal
            });
        }
        const btn = document.getElementById('tvk-btn-log-scale');
        if (btn) btn.classList.toggle('active', _isLogScale);
        const axisLogBtn = document.getElementById('tvk-axis-btn-log');
        if (axisLogBtn) axisLogBtn.classList.toggle('active', _isLogScale);
        if (typeof window.redrawTvkDrawings === 'function') requestAnimationFrame(window.redrawTvkDrawings);
    };

    window.resetTvkAutoScale = function () {
        if (!_tvkChart || typeof _tvkChart.priceScale !== 'function') return;
        _tvkChart.priceScale('right').applyOptions({ autoScale: true });
        const autoBtn = document.getElementById('tvk-axis-btn-auto');
        if (autoBtn) autoBtn.classList.add('active');
        if (typeof applyCompressionToChart === 'function') applyCompressionToChart();
        applyChartThemeSettings();
        if (typeof window.redrawTvkDrawings === 'function') requestAnimationFrame(window.redrawTvkDrawings);
        if (typeof showTvkToast === 'function') showTvkToast('Auto Scale Reset', 900);
    };

    let _measureArmed = false;
    let _measureAnchor = null;
    let _measureLocked = false;

    function clearTvkMeasureOverlay(disarm = true) {
        const stage = document.getElementById('tvk-chart-stage');
        const box = document.getElementById('tvk-ruler-box');
        const btn = document.getElementById('tvk-btn-measure');
        _measureAnchor = null;
        _measureLocked = false;
        if (disarm) {
            _measureArmed = false;
            if (stage) stage.style.cursor = '';
            if (btn) btn.classList.remove('active');
        }
        if (box) box.style.display = 'none';
    }

    window.toggleTvkMeasureTool = function (forceState) {
        const stage = document.getElementById('tvk-chart-stage');
        const btn = document.getElementById('tvk-btn-measure');
        const next = typeof forceState === 'boolean' ? forceState : !_measureArmed;
        if (!next) {
            clearTvkMeasureOverlay(true);
            return;
        }
        _measureArmed = true;
        _measureAnchor = null;
        _measureLocked = false;
        if (btn) btn.classList.add('active');
        if (stage) stage.style.cursor = 'crosshair';
        if (typeof showTvkToast === 'function') {
            showTvkToast('Measure Tool (Alt+M): Click start & end on chart · Esc to clear', 2200);
        }
    };

    function _barTimeToMs(tVal) {
        if (tVal == null) return null;
        if (typeof tVal === 'number') return tVal > 1e11 ? tVal : tVal * 1000;
        const ts = Date.parse(String(tVal).substring(0, 10));
        return isNaN(ts) ? null : ts;
    }

    function initTvkRulerTool() {
        const stage = document.getElementById('tvk-chart-stage');
        const box = document.getElementById('tvk-ruler-box');
        const label = document.getElementById('tvk-ruler-label');
        if (!stage || !box || !label || stage._rulerBound) return;
        stage._rulerBound = true;

        let lastReleaseTs = 0;
        let isShiftDragging = false;

        const updateRulerGraphics = (x, y) => {
            if (!_measureAnchor || !_tvkChart) return;
            const series = getActivePriceSeries();
            if (!series) return;

            const curPrice = series.coordinateToPrice(y);
            const curLogical = _tvkChart.timeScale().coordinateToLogical(x);
            if (curPrice == null || curLogical == null) return;

            const diff = curPrice - _measureAnchor.price;
            const pct = _measureAnchor.price > 0 ? (diff / _measureAnchor.price) * 100 : 0;
            const barsCount = Math.abs(Math.round(curLogical) - _measureAnchor.logical);
            const isUp = diff >= 0;

            const idxA = Math.max(0, Math.min(_currentBars.length - 1, Math.min(_measureAnchor.logical, Math.round(curLogical))));
            const idxB = Math.max(0, Math.min(_currentBars.length - 1, Math.max(_measureAnchor.logical, Math.round(curLogical))));
            let cumVol = 0;
            let spanHigh = -Infinity;
            let spanLow = Infinity;
            for (let i = idxA; i <= idxB; i++) {
                const bar = _currentBars[i];
                if (!bar) continue;
                cumVol += Number(bar.volume || 0);
                if (Number(bar.high) > spanHigh) spanHigh = Number(bar.high);
                if (Number(bar.low) < spanLow) spanLow = Number(bar.low);
            }
            const hiLoRange = (isFinite(spanHigh) && isFinite(spanLow) && spanLow > 0) ? (spanHigh - spanLow) : Math.abs(diff);
            const hiLoPct = (isFinite(spanLow) && spanLow > 0) ? (hiLoRange / spanLow) * 100 : Math.abs(pct);

            let daysText = `${barsCount} bars`;
            const msA = _barTimeToMs(_currentBars[idxA]?.time);
            const msB = _barTimeToMs(_currentBars[idxB]?.time);
            if (msA != null && msB != null) {
                const calDays = Math.round(Math.abs(msB - msA) / 86400000);
                daysText = `${barsCount} bars · ${calDays}d`;
            }

            box.classList.toggle('bearish', !isUp);
            box.style.left = `${Math.min(_measureAnchor.x, x)}px`;
            box.style.top = `${Math.min(_measureAnchor.y, y)}px`;
            box.style.width = `${Math.max(2, Math.abs(x - _measureAnchor.x))}px`;
            box.style.height = `${Math.max(2, Math.abs(y - _measureAnchor.y))}px`;

            const sign = isUp ? '+' : '';
            label.innerHTML =
                `<div><b>${sign}₹${diff.toFixed(2)} (${sign}${pct.toFixed(2)}%)</b> · Range: ₹${hiLoRange.toFixed(2)} (${hiLoPct.toFixed(1)}%)</div>` +
                `<div>${daysText} · Vol: ${fmtCompactVol(cumVol)}</div>`;
        };

        stage.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || !_tvkChart) return;
            if (!e.shiftKey && !_measureArmed) return;

            e.preventDefault();
            e.stopPropagation();
            const rect = stage.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const series = getActivePriceSeries();
            if (!series) return;

            const price = series.coordinateToPrice(y);
            const logical = _tvkChart.timeScale().coordinateToLogical(x);
            if (price == null || logical == null) return;

            if (_measureArmed && _measureAnchor && !_measureLocked) {
                // 2-click mode: second click locks the measurement visibly
                updateRulerGraphics(x, y);
                _measureLocked = true;
                _measureArmed = false;
                stage.style.cursor = '';
                const btn = document.getElementById('tvk-btn-measure');
                if (btn) btn.classList.remove('active');
                lastReleaseTs = Date.now();
                return;
            }

            _measureLocked = false;
            _measureAnchor = { x, y, price, logical: Math.round(logical) };
            isShiftDragging = Boolean(e.shiftKey && !_measureArmed);
            box.style.display = 'block';
            updateRulerGraphics(x, y);
        });

        window.addEventListener('mousemove', (e) => {
            if (!_measureAnchor || _measureLocked || !_tvkChart) return;
            const rect = stage.getBoundingClientRect();
            const x = Math.max(0, Math.min(rect.width - 65, e.clientX - rect.left));
            const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
            updateRulerGraphics(x, y);
        });

        window.addEventListener('mouseup', () => {
            if (isShiftDragging && _measureAnchor) {
                _measureLocked = true;
                isShiftDragging = false;
                lastReleaseTs = Date.now();
            }
        });

        stage.addEventListener('click', () => {
            if (!_measureArmed && _measureLocked && (Date.now() - lastReleaseTs > 220)) {
                clearTvkMeasureOverlay(true);
            }
        });
    }

    function getCachedChartBars(sym, tf) {
        const key = `${sym}|${tf}`;
        const hit = _CHART_LRU_CACHE.get(key);
        if (!hit) return null;
        if (Date.now() - hit.ts > _LRU_TTL_MS) {
            _CHART_LRU_CACHE.delete(key);
            return null;
        }
        _CHART_LRU_CACHE.delete(key);
        _CHART_LRU_CACHE.set(key, hit);
        return hit.bars;
    }

    function setCachedChartBars(sym, tf, bars) {
        const key = `${sym}|${tf}`;
        _CHART_LRU_CACHE.delete(key);
        _CHART_LRU_CACHE.set(key, { ts: Date.now(), bars });
        if (_CHART_LRU_CACHE.size > _LRU_MAX_ENTRIES) {
            const oldestKey = _CHART_LRU_CACHE.keys().next().value;
            _CHART_LRU_CACHE.delete(oldestKey);
        }
    }

    let _batchPrefetchTimer = null;
    const _batchPrefetchInflight = new Set();

    function prefetchBatchChartBars(rawSymbols, maxCount = 15) {
        if (!Array.isArray(rawSymbols) || !rawSymbols.length) return;
        const need = [];
        for (let i = 0; i < rawSymbols.length && need.length < maxCount; i++) {
            const sym = String(rawSymbols[i] || '').toUpperCase().trim();
            if (!sym || sym.startsWith('###')) continue;
            if (getCachedChartBars(sym, '1D') || _batchPrefetchInflight.has(sym)) continue;
            need.push(sym);
        }
        if (!need.length) return;

        clearTimeout(_batchPrefetchTimer);
        _batchPrefetchTimer = setTimeout(() => {
            const batchSyms = need.slice(0, 15);
            batchSyms.forEach(s => _batchPrefetchInflight.add(s));
            fetch(`${API_BASE}/chart_data/batch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ symbols: batchSyms, period: 'max' })
            })
                .then(r => r.ok ? r.json() : null)
                .then(json => {
                    const charts = (json && json.charts && typeof json.charts === 'object') ? json.charts : {};
                    Object.entries(charts).forEach(([sym, bars]) => {
                        if (Array.isArray(bars) && bars.length > 0) {
                            setCachedChartBars(sym, '1D', bars);
                        }
                    });
                })
                .catch(() => {})
                .finally(() => {
                    batchSyms.forEach(s => _batchPrefetchInflight.delete(s));
                });
        }, 60);
    }

    function prefetchAdjacentWatchlistSymbols() {
        const nextSet = new Set();
        const collectNeighbors = (selector) => {
            const rows = Array.from(document.querySelectorAll(selector));
            if (!rows.length) return;
            const idx = rows.findIndex(r => r.dataset.symbol === _currentSymbol);
            const start = idx >= 0 ? Math.max(0, idx - 1) : 0;
            const end = Math.min(rows.length, start + 5);
            for (let i = start; i < end; i++) {
                const s = rows[i]?.dataset?.symbol;
                if (s && s !== _currentSymbol) nextSet.add(s.toUpperCase());
            }
        };
        collectNeighbors('#tvk-wl-list .tvk-wl-row[data-symbol]');
        collectNeighbors('#tvk-global-alerts-list .tvk-al-row[data-symbol]');

        if (!nextSet.size && _filteredWatchlist && _filteredWatchlist.length) {
            const idx = _filteredWatchlist.findIndex(s => s.symbol === _currentSymbol);
            if (idx >= 0) {
                if (_filteredWatchlist[idx + 1]) nextSet.add(_filteredWatchlist[idx + 1].symbol);
                if (_filteredWatchlist[idx + 2]) nextSet.add(_filteredWatchlist[idx + 2].symbol);
            }
        }
        if (!nextSet.size) return;

        const tfSnap = _currentTimeframe;
        const intervalParam = TF_TO_INTERVAL[tfSnap] || '1d';
        const nextList = Array.from(nextSet).slice(0, 4);
        nextList.forEach(sym => {
            if (getCachedChartBars(sym, tfSnap)) return;
            fetch(`${API_BASE}/chart_data/${encodeURIComponent(sym)}?interval=${intervalParam}&source=unified`)
                .then(r => r.ok ? r.json() : null)
                .then(json => {
                    if (json && Array.isArray(json.data) && json.data.length > 0 && (!json.interval || json.interval === intervalParam)) {
                        setCachedChartBars(sym, tfSnap, json.data);
                    }
                })
                .catch(() => {});
        });
    }

    // =========================================================================
    // 1. AUDITED & VERIFIED VOLUME ENGINE (HVE Fluorescent Green, HVY, HVQ)
    // =========================================================================

    function verifiedVolumeIndicator(bars) {
        const histogramData = [];
        const smaData = [];
        const volMarkers = [];

        let runningAllTimeMaxVol = 0;
        let sum20 = 0;
        const dq63 = [];
        const dq252 = [];
        let head63 = 0;
        let head252 = 0;
        const isDailyTf = (_currentTimeframe === '1D');

        for (let i = 0; i < bars.length; i++) {
            const b = bars[i];
            const t = b.time || b.date;
            const vol = Number(b.volume || 0);
            const prevClose = i > 0 ? Number(bars[i - 1].close || 0) : Number(b.open || 0);
            const isUp = prevClose > 0 ? Number(b.close) >= prevClose : Number(b.close) >= Number(b.open);

            // 1. O(1) 20-Day Volume SMA
            sum20 += vol;
            if (i >= 20) sum20 -= Number(bars[i - 20].volume || 0);
            const sma20 = sum20 / Math.min(i + 1, 20);
            smaData.push({ time: t, value: sma20 });

            // 2. Evict out-of-window indices (strictly PRIOR bars [i-W .. i-1])
            while (head63 < dq63.length && dq63[head63] < i - 63) head63++;
            while (head252 < dq252.length && dq252[head252] < i - 252) head252++;
            const max63Prior = head63 < dq63.length ? Number(bars[dq63[head63]].volume || 0) : 0;
            const max252Prior = head252 < dq252.length ? Number(bars[dq252[head252]].volume || 0) : 0;

            // 3. True Structural High-Volume Classification - STRICTLY DAILY ONLY ('1D')
            const isHVE = isDailyTf && (i >= 20) && (vol > runningAllTimeMaxVol) && (vol > 0);
            const isHVY = isDailyTf && !isHVE && (i >= 63) && (vol > max252Prior) && (vol > 0);
            const isHVQ = isDailyTf && !isHVE && !isHVY && (i >= 20) && (vol > max63Prior) && (vol > 0);

            if (vol > runningAllTimeMaxVol) {
                runningAllTimeMaxVol = vol;
            }

            while (dq63.length > head63 && Number(bars[dq63[dq63.length - 1]].volume || 0) <= vol) dq63.pop();
            dq63.push(i);
            while (dq252.length > head252 && Number(bars[dq252[dq252.length - 1]].volume || 0) <= vol) dq252.pop();
            dq252.push(i);

            // 4. Bar Color Assignment with User Enable/Disable Toggles
            let barColor = isUp ? '#089981' : '#f23645';
            if (isHVE && _volSettings.enableHVE) {
                barColor = '#39ff14';
                volMarkers.push({
                    time: t,
                    position: 'aboveBar',
                    color: '#39ff14',
                    shape: 'none',
                    text: `HVE ${fmtCompactVol(vol)}`,
                    size: 0
                });
            } else if ((isHVY || (isHVE && !_volSettings.enableHVE)) && _volSettings.enableHVY) {
                barColor = '#2962ff';
                volMarkers.push({
                    time: t,
                    position: 'aboveBar',
                    color: '#3b82f6',
                    shape: 'none',
                    text: `HVY ${fmtCompactVol(vol)}`,
                    size: 0
                });
            } else if ((isHVQ || ((isHVE || isHVY) && !_volSettings.enableHVY)) && _volSettings.enableHVQ) {
                barColor = '#00bcd4';
                volMarkers.push({
                    time: t,
                    position: 'aboveBar',
                    color: '#00bcd4',
                    shape: 'none',
                    text: `HVQ ${fmtCompactVol(vol)}`,
                    size: 0
                });
            }

            histogramData.push({ time: t, value: vol, color: barColor });
        }

        // Update 50D Turnover Pill
        update50DayTurnoverPill(bars);

        return { histogramData, smaData, markers: volMarkers };
    }

    function update50DayTurnoverPill(bars) {
        const elTurn50 = document.getElementById('tvk-pill-turn50');
        if (!elTurn50) return;
        if (_currentTimeframe === '1D') {
            if (!bars || !bars.length) return;
            const n = bars.length;
            const count50 = Math.min(50, n);
            let sumTurnover = 0;
            for (let i = n - count50; i < n; i++) {
                sumTurnover += Number(bars[i].volume || 0) * Number(bars[i].close || 0);
            }
            const avgTurn50Cr = (sumTurnover / count50) / 1e7;
            _dailyMetricsCache[_currentSymbol] = { ...(_dailyMetricsCache[_currentSymbol] || {}), turn50: avgTurn50Cr };
            elTurn50.textContent = `50D Turn: ₹${avgTurn50Cr.toFixed(1)} Cr`;
            elTurn50.className = `tvk-hud-pill ${avgTurn50Cr >= 15 ? 'pill-green' : 'pill-red'}`;
        } else {
            const cached = _dailyMetricsCache[_currentSymbol]?.turn50;
            if (cached != null) {
                elTurn50.textContent = `50D Turn: ₹${cached.toFixed(1)} Cr`;
                elTurn50.className = `tvk-hud-pill ${cached >= 15 ? 'pill-green' : 'pill-red'}`;
            }
        }
    }

    window.updateTvkVolumeSettings = function () {
        _volSettings.enableHVE = !!document.getElementById('tvk-chk-hve')?.checked;
        _volSettings.enableHVY = !!document.getElementById('tvk-chk-hvy')?.checked;
        _volSettings.enableHVQ = !!document.getElementById('tvk-chk-hvq')?.checked;
        localStorage.setItem('tvk_vol_settings_v2', JSON.stringify(_volSettings));
        if (_currentBars.length > 0) {
            applyVolumeIndicatorToChart(_currentBars);
        }
    };

    window.registerTvkVolumeIndicator = function (indicatorFn) {
        if (typeof indicatorFn === 'function') {
            _customVolumeIndicatorFn = indicatorFn;
            if (_currentBars.length > 0) {
                applyVolumeIndicatorToChart(_currentBars);
            }
        }
    };

    // =========================================================================

    // =========================================================================
    // CHART THEME & CANDLE STYLING (ZERO BLUE TINT, GLASS CANDLES, GRAPHITE)
    // =========================================================================
    let _chartThemeSettings = {
        candleStyle: 'solid',       // 'solid', 'glass', 'gradient', 'hollow', 'hlc'
        bgTheme: 'studio_grey',     // 'studio_grey', 'gradient_grey', 'glassmorphic', 'jet_black'
        colorPreset: 'emerald_crimson',
        upColor: '#089981',
        downColor: '#f23645',
        wickUpColor: '#089981',
        wickDownColor: '#f23645',
        glassOpacity: 45            // percent
    };

    try {
        const savedTheme = localStorage.getItem('tvk_chart_theme_settings_v1');
        if (savedTheme) {
            _chartThemeSettings = Object.assign(_chartThemeSettings, JSON.parse(savedTheme));
        }
    } catch (e) {}

    function syncTvkCustomModalUI() {
        document.querySelectorAll('#tvk-style-preset-grid .tvk-style-preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.style === _chartThemeSettings.candleStyle);
        });
        document.querySelectorAll('#tvk-bg-theme-grid .tvk-style-preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.bg === _chartThemeSettings.bgTheme);
        });

        const presetMap = {
            emerald_crimson: 'tvk-pal-emerald',
            mint_ruby_glass: 'tvk-pal-mint',
            cyber_neon: 'tvk-pal-neon',
            ice_coral: 'tvk-pal-ice'
        };
        document.querySelectorAll('.tvk-palette-presets-row .tvk-pal-btn').forEach(btn => {
            btn.classList.toggle('active', btn.id === presetMap[_chartThemeSettings.colorPreset]);
        });

        const upCol = document.getElementById('tvk-custom-up-color');
        const upHex = document.getElementById('tvk-custom-up-hex');
        if (upCol) upCol.value = _chartThemeSettings.upColor;
        if (upHex) upHex.textContent = _chartThemeSettings.upColor;

        const dnCol = document.getElementById('tvk-custom-down-color');
        const dnHex = document.getElementById('tvk-custom-down-hex');
        if (dnCol) dnCol.value = _chartThemeSettings.downColor;
        if (dnHex) dnHex.textContent = _chartThemeSettings.downColor;

        const upWick = document.getElementById('tvk-custom-up-wick');
        const upWickHex = document.getElementById('tvk-custom-up-wick-hex');
        if (upWick) upWick.value = _chartThemeSettings.wickUpColor;
        if (upWickHex) upWickHex.textContent = _chartThemeSettings.wickUpColor;

        const dnWick = document.getElementById('tvk-custom-down-wick');
        const dnWickHex = document.getElementById('tvk-custom-down-wick-hex');
        if (dnWick) dnWick.value = _chartThemeSettings.wickDownColor;
        if (dnWickHex) dnWickHex.textContent = _chartThemeSettings.wickDownColor;

        const opSlider = document.getElementById('tvk-opacity-slider');
        const opVal = document.getElementById('tvk-opacity-val');
        if (opSlider) opSlider.value = _chartThemeSettings.glassOpacity || 45;
        if (opVal) opVal.textContent = (_chartThemeSettings.glassOpacity || 45) + '%';

        const opGroup = document.getElementById('tvk-opacity-group');
        if (opGroup) {
            opGroup.style.display = (_chartThemeSettings.candleStyle === 'glass' || _chartThemeSettings.candleStyle === 'gradient') ? 'flex' : 'none';
        }
    }

    function applyChartThemeSettings() {
        const curStyle = _chartThemeSettings?.candleStyle || 'solid';
        _chartStyleType = (curStyle === 'hlc') ? 'hlc' : (curStyle === 'hollow' ? 'hollow' : 'candles');
        try {
            const currentTheme = _chartThemeSettings?.bgTheme || 'studio_grey';
            let matchedBodyBg = '#131417';
            if (currentTheme === 'gradient_grey') matchedBodyBg = '#111215';
            else if (currentTheme === 'jet_black') matchedBodyBg = '#090a0c';
            else matchedBodyBg = '#131417';
            const tvkRoot = document.getElementById('page-tv-killer');
            if (tvkRoot) tvkRoot.style.backgroundColor = matchedBodyBg;
        } catch(err) {}
        try {
            localStorage.setItem('tvk_chart_theme_settings_v1', JSON.stringify(_chartThemeSettings));
        } catch (e) {}

        const stage = document.getElementById('tvk-chart-stage');
        let chartBgColor = '#131417';
        let textColor = '#9ca3af';
        let borderColor = '#25262b';
        let gridColor = 'rgba(255, 255, 255, 0.03)';

        if (_chartThemeSettings.bgTheme === 'gradient_grey') {
            if (stage) {
                stage.style.background = 'linear-gradient(180deg, #18191d 0%, #111215 100%)';
                stage.style.backdropFilter = 'none';
            }
            chartBgColor = 'transparent';
            textColor = '#9ca3af';
            borderColor = '#25262b';
        } else if (_chartThemeSettings.bgTheme === 'glassmorphic') {
            if (stage) {
                stage.style.background = 'radial-gradient(ellipse at 50% 20%, rgba(35, 38, 47, 0.85) 0%, rgba(19, 20, 23, 0.98) 100%)';
                stage.style.backdropFilter = 'blur(12px)';
            }
            chartBgColor = 'transparent';
            textColor = '#e2e8f0';
            borderColor = 'rgba(255, 255, 255, 0.08)';
        } else if (_chartThemeSettings.bgTheme === 'jet_black') {
            if (stage) {
                stage.style.background = '#090a0c';
                stage.style.backdropFilter = 'none';
            }
            chartBgColor = '#090a0c';
            textColor = '#8b949e';
            borderColor = '#1c1d22';
        } else {
            const isModern = true;
            if (stage) {
                stage.style.background = isModern ? '#0b0b0e' : '#131417';
                stage.style.backdropFilter = 'none';
            }
            chartBgColor = isModern ? '#0b0b0e' : '#131417';
            textColor = isModern ? '#7e7e87' : '#9ca3af';
            borderColor = isModern ? 'rgba(255, 255, 255, 0.08)' : '#25262b';
        }

        if (_tvkChart && typeof _tvkChart.applyOptions === 'function') {
            const isModern = true;
            _tvkChart.applyOptions({
                layout: {
                    background: { type: 'solid', color: chartBgColor },
                    textColor: textColor
                },
                grid: {
                    vertLines: { color: gridColor },
                    horzLines: { color: gridColor }
                },
                crosshair: {
                    vertLine: { labelBackgroundColor: isModern ? '#232329' : '#2962ff' },
                    horzLine: { labelBackgroundColor: isModern ? '#232329' : '#2962ff' }
                },
                rightPriceScale: { borderColor: borderColor },
                timeScale: { borderColor: borderColor }
            });
        }

        const up = _chartThemeSettings.upColor || '#089981';
        const down = _chartThemeSettings.downColor || '#f23645';
        const wickUp = _chartThemeSettings.wickUpColor || up;
        const wickDown = _chartThemeSettings.wickDownColor || down;
        const opacity = (_chartThemeSettings.glassOpacity || 45) / 100;

        if (_chartThemeSettings.candleStyle === 'glass') {
            if (_tvkHlcBarSeries) _tvkHlcBarSeries.applyOptions({ visible: false });
            if (_tvkCandleSeries) {
                _tvkCandleSeries.applyOptions({
                    visible: true,
                    upColor: hexToRgba(up, opacity),
                    downColor: hexToRgba(down, opacity),
                    borderVisible: true,
                    borderUpColor: wickUp,
                    borderDownColor: wickDown,
                    wickVisible: true,
                    wickUpColor: wickUp,
                    wickDownColor: wickDown
                });
            }
        } else if (_chartThemeSettings.candleStyle === 'gradient') {
            if (_tvkHlcBarSeries) _tvkHlcBarSeries.applyOptions({ visible: false });
            if (_tvkCandleSeries) {
                _tvkCandleSeries.applyOptions({
                    visible: true,
                    upColor: hexToRgba(up, 0.78),
                    downColor: hexToRgba(down, 0.78),
                    borderVisible: true,
                    borderUpColor: wickUp,
                    borderDownColor: wickDown,
                    wickVisible: true,
                    wickUpColor: wickUp,
                    wickDownColor: wickDown
                });
            }
        } else if (_chartThemeSettings.candleStyle === 'hollow') {
            if (_tvkHlcBarSeries) _tvkHlcBarSeries.applyOptions({ visible: false });
            if (_tvkCandleSeries) {
                _tvkCandleSeries.applyOptions({
                    visible: true,
                    upColor: 'transparent',
                    downColor: down,
                    borderVisible: true,
                    borderUpColor: wickUp,
                    borderDownColor: wickDown,
                    wickVisible: true,
                    wickUpColor: wickUp,
                    wickDownColor: wickDown
                });
            }
        } else if (_chartThemeSettings.candleStyle === 'hlc') {
            if (_tvkHlcBarSeries) {
                _tvkHlcBarSeries.applyOptions({
                    visible: true,
                    openVisible: false,
                    thinBars: false,
                    upColor: up,
                    downColor: down
                });
                if (_tvkCandleSeries) _tvkCandleSeries.applyOptions({ visible: false });
            } else if (_tvkCandleSeries) {
                _tvkCandleSeries.applyOptions({
                    visible: true,
                    upColor: up,
                    downColor: down,
                    borderVisible: true,
                    borderUpColor: wickUp,
                    borderDownColor: wickDown,
                    wickVisible: true,
                    wickUpColor: wickUp,
                    wickDownColor: wickDown
                });
            }
        } else {
            if (_tvkHlcBarSeries) _tvkHlcBarSeries.applyOptions({ visible: false });
            if (_tvkCandleSeries) {
                _tvkCandleSeries.applyOptions({
                    visible: true,
                    upColor: up,
                    downColor: down,
                    borderVisible: false,
                    wickVisible: true,
                    wickUpColor: wickUp,
                    wickDownColor: wickDown
                });
            }
        }

        syncTvkCustomModalUI();
    }
    window.applyChartThemeSettings = applyChartThemeSettings;

    window.openTvkChartCustomModal = function () {
        const modal = document.getElementById('tvk-chart-custom-modal');
        if (!modal) return;
        syncTvkCustomModalUI();
        modal.style.display = 'flex';
    };

    window.closeTvkChartCustomModal = function () {
        const modal = document.getElementById('tvk-chart-custom-modal');
        if (modal) modal.style.display = 'none';
    };

    window.setTvkCandleStyleMode = function (style) {
        _chartThemeSettings.candleStyle = style;
        _chartStyleType = (style === 'hlc') ? 'hlc' : (style === 'hollow' ? 'hollow' : 'candles');
        try {
            localStorage.setItem('tvk_chart_theme_settings_v1', JSON.stringify(_chartThemeSettings));
        } catch (e) {}
        const sel = document.getElementById('tvk-chart-type-select');
        if (sel) {
            if (style === 'hollow') sel.value = 'hollow';
            else if (style === 'hlc') sel.value = 'hlc';
            else sel.value = 'candles';
        }
        applyChartThemeSettings();
        if (typeof showTvkToast === 'function') {
            const names = { solid: 'Solid Classic', glass: 'Glass Candles', gradient: 'Gradient Depth', hollow: 'Hollow Candles', hlc: 'HLC Bars' };
            showTvkToast(`Candle Style: ${names[style] || style}`, 1000);
        }
    };

    window.setTvkChartBackgroundTheme = function (theme) {
        _chartThemeSettings.bgTheme = theme;
        applyChartThemeSettings();
    };

    window.applyTvkColorPreset = function (preset) {
        _chartThemeSettings.colorPreset = preset;
        if (preset === 'emerald_crimson') {
            _chartThemeSettings.upColor = '#089981';
            _chartThemeSettings.downColor = '#f23645';
            _chartThemeSettings.wickUpColor = '#089981';
            _chartThemeSettings.wickDownColor = '#f23645';
        } else if (preset === 'mint_ruby_glass') {
            _chartThemeSettings.upColor = '#34d399';
            _chartThemeSettings.downColor = '#f43f5e';
            _chartThemeSettings.wickUpColor = '#34d399';
            _chartThemeSettings.wickDownColor = '#f43f5e';
        } else if (preset === 'cyber_neon') {
            _chartThemeSettings.upColor = '#22c55e';
            _chartThemeSettings.downColor = '#ef4444';
            _chartThemeSettings.wickUpColor = '#22c55e';
            _chartThemeSettings.wickDownColor = '#ef4444';
        } else if (preset === 'ice_coral') {
            _chartThemeSettings.upColor = '#38bdf8';
            _chartThemeSettings.downColor = '#fb7185';
            _chartThemeSettings.wickUpColor = '#38bdf8';
            _chartThemeSettings.wickDownColor = '#fb7185';
        }
        applyChartThemeSettings();
    };

    window.onTvkCustomColorChange = function () {
        const up = document.getElementById('tvk-custom-up-color')?.value;
        const down = document.getElementById('tvk-custom-down-color')?.value;
        const wickUp = document.getElementById('tvk-custom-up-wick')?.value;
        const wickDown = document.getElementById('tvk-custom-down-wick')?.value;

        if (up) _chartThemeSettings.upColor = up;
        if (down) _chartThemeSettings.downColor = down;
        if (wickUp) _chartThemeSettings.wickUpColor = wickUp;
        if (wickDown) _chartThemeSettings.wickDownColor = wickDown;
        _chartThemeSettings.colorPreset = 'custom';

        applyChartThemeSettings();
    };

    window.onTvkOpacitySliderChange = function (val) {
        _chartThemeSettings.glassOpacity = parseInt(val, 10) || 45;
        const opVal = document.getElementById('tvk-opacity-val');
        if (opVal) opVal.textContent = _chartThemeSettings.glassOpacity + '%';
        applyChartThemeSettings();
    };

    window.resetTvkChartThemeToDefault = function () {
        _chartThemeSettings = {
            candleStyle: 'solid',
            bgTheme: 'studio_grey',
            colorPreset: 'emerald_crimson',
            upColor: '#089981',
            downColor: '#f23645',
            wickUpColor: '#089981',
            wickDownColor: '#f23645',
            glassOpacity: 45
        };
        _chartStyleType = 'candles';
        try {
            localStorage.setItem('tvk_chart_theme_settings_v1', JSON.stringify(_chartThemeSettings));
        } catch (e) {}
        applyChartThemeSettings();
        if (typeof showTvkToast === 'function') showTvkToast('Reset to Default Solid Candles & Grey Theme', 1200);
    };
    // 2. CHART TYPE SWITCHER: CANDLES | HOLLOW | HLC THICK
    // =========================================================================

    window.setTvkChartType = function (type) {
        _chartStyleType = type;
        const sel = document.getElementById('tvk-chart-type-select');
        if (sel && sel.value !== type) sel.value = type;
        document.querySelectorAll('#tvk-chart-type-group .tvk-type-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.type === type);
        });
        applyChartTypeToSeries();
        window.refreshTvkPriceMarkers();
        loadTvkAlertLinesForSymbol(_currentSymbol);
        if (typeof window.redrawTvkDrawings === 'function') requestAnimationFrame(window.redrawTvkDrawings);
    };

    function applyChartTypeToSeries() {
        applyChartThemeSettings();
    }

    // =========================================================================
    // 3. DYNAMIC MULTI-EMA BUILDER (ADD / REMOVE / COLOR / OPACITY / THICKNESS)
    // =========================================================================

    function renderCustomEmaControls() {
        const container = document.getElementById('tvk-ema-list-container');
        if (!container) return;

        container.innerHTML = _customEmas.map((ema, idx) => `
            <div class="tvk-ema-config-row">
                <input type="checkbox" ${ema.enabled ? 'checked' : ''}
                       onchange="window.updateCustomTvkEma(${idx}, 'enabled', this.checked)">
                <input type="number" class="tvk-ema-period-input" min="2" max="500" value="${ema.period}"
                       onchange="window.updateCustomTvkEma(${idx}, 'period', parseInt(this.value, 10) || 20)"
                       title="EMA Period">
                <input type="color" class="tvk-ema-color-input" value="${ema.color}"
                       onchange="window.updateCustomTvkEma(${idx}, 'color', this.value)"
                       title="Line Color">
                <input type="range" class="tvk-ema-opacity-slider" min="0.1" max="1.0" step="0.05" value="${ema.opacity}"
                       oninput="window.updateCustomTvkEma(${idx}, 'opacity', parseFloat(this.value))"
                       title="Opacity: ${Math.round(ema.opacity * 100)}%">
                <select class="tvk-ema-width-select" onchange="window.updateCustomTvkEma(${idx}, 'width', parseFloat(this.value))">
                    <option value="1" ${ema.width === 1 ? 'selected' : ''}>1px</option>
                    <option value="1.5" ${ema.width === 1.5 ? 'selected' : ''}>1.5px</option>
                    <option value="2" ${ema.width === 2 ? 'selected' : ''}>2px</option>
                    <option value="3" ${ema.width === 3 ? 'selected' : ''}>3px</option>
                </select>
                <button class="tvk-ema-del-btn" onclick="window.removeCustomTvkEma(${idx})" title="Remove EMA">×</button>
            </div>
        `).join('');
    }

    window.addCustomTvkEmaRow = function () {
        const defaultColors = ['#06b6d4', '#ec4899', '#10b981', '#eab308', '#8b5cf6', '#f97316'];
        const nextColor = defaultColors[_customEmas.length % defaultColors.length];
        _customEmas.push({
            id: 'ema_' + Date.now(),
            enabled: true,
            period: 21,
            color: nextColor,
            opacity: 0.9,
            width: 1.5
        });
        saveAndSyncCustomEmas();
    };

    window.removeCustomTvkEma = function (idx) {
        _customEmas.splice(idx, 1);
        saveAndSyncCustomEmas();
    };

    window.updateCustomTvkEma = function (idx, field, val) {
        if (!_customEmas[idx]) return;
        _customEmas[idx][field] = val;
        saveAndSyncCustomEmas();
    };

    function saveAndSyncCustomEmas() {
        localStorage.setItem('tvk_custom_emas_v2', JSON.stringify(_customEmas));
        syncTvkStateToBackend({ custom_emas: _customEmas });
        renderCustomEmaControls();
        window.updateTvkScripts();
    }

    window.updateTvkScripts = function () {
        if (!_tvkChart || !_currentBars.length) return;

        _dynamicEmaSeriesList.forEach(s => {
            try { _tvkChart.removeSeries(s); } catch (e) {}
        });
        _dynamicEmaSeriesList = [];

        let activeCount = 0;
        const legHtml = [];

        _customEmas.forEach(cfg => {
            if (!cfg.enabled || !cfg.period || cfg.period < 2) return;
            activeCount++;

            const rgbaColor = hexToRgba(cfg.color, cfg.opacity ?? 0.95);
            let series = null;
            if (typeof window.addSeriesCompat === 'function') {
                series = window.addSeriesCompat(_tvkChart, 'Line', {
                    color: rgbaColor,
                    lineWidth: cfg.width || 1.5,
                    priceLineVisible: false,
                    lastValueVisible: false
                });
            } else if (typeof _tvkChart.addLineSeries === 'function') {
                series = _tvkChart.addLineSeries({
                    color: rgbaColor,
                    lineWidth: cfg.width || 1.5,
                    priceLineVisible: false,
                    lastValueVisible: false
                });
            }

            if (series) {
                const emaData = localCalculateEMA(_currentBars, cfg.period);
                series.setData(emaData);
                _dynamicEmaSeriesList.push(series);

                const lastPt = emaData.length ? emaData[emaData.length - 1].value : null;
                if (lastPt != null) {
                    legHtml.push(`<span style="color:${rgbaColor}; font-weight:600;">${cfg.period} EMA: ${lastPt.toFixed(2)}</span>`);
                }
            }
        });

        const cntEl = document.getElementById('tvk-active-scripts-count');
        if (cntEl) cntEl.textContent = activeCount;
        const legEmaEl = document.getElementById('tvk-leg-emas');
        if (legEmaEl) legEmaEl.innerHTML = ''; // EMA metrics below symbol removed per user request
    };

    // =========================================================================
    // 4. CIRCUITS, EARNINGS & LOCK-IN MARKERS
    // =========================================================================

    window.refreshTvkPriceMarkers = function () {
        const bars = _currentBars || [];
        if (!bars.length) return;
        const showEarnings = document.getElementById('tvk-chk-earnings-beats')?.checked !== false;
        const showCircuits = document.getElementById('tvk-chk-circuit-markers')?.checked !== false;
        const isDailyTf = (_currentTimeframe === '1D');

        const markers = [];

        // 3. Historical Circuit Band Changes (5 in red for 10 to 5, 10 in orange for 20 to 10, 20 in green for change to 20)
        const circuitList = (Array.isArray(_cachedEventsData.circuit_history) && _cachedEventsData.circuit_history.length)
            ? _cachedEventsData.circuit_history
            : (Array.isArray(_cachedEventsData.circuit_changes) ? _cachedEventsData.circuit_changes : []);

        if (showCircuits && circuitList.length > 0) {
            circuitList.forEach(ev => {
                const evDate = (ev.effective_date || ev.change_date || ev.date || '').substring(0, 10);
                if (!evDate) return;
                const toB = parseInt(ev.to_band, 10);
                const fromB = parseInt(ev.from_band, 10);

                let markerText = '';
                let markerColor = '';

                if (toB === 5 || (fromB === 10 && toB === 5)) {
                    markerText = '5';
                    markerColor = '#f23645'; // 5 in red for 10 to 5
                } else if (toB === 10 || (fromB === 20 && toB === 10)) {
                    markerText = '10';
                    markerColor = '#f59e0b'; // 10 in orange for 20 to 10
                } else if (toB === 20 || ev.to_band === 'No Band') {
                    markerText = '20';
                    markerColor = '#10b981'; // 20 in green for change to 20
                } else {
                    markerText = String(toB || ev.to_band || '');
                    markerColor = toB > fromB ? '#10b981' : '#f23645';
                }

                if (markerText) {
                    markers.push({
                        time: evDate,
                        position: 'aboveBar',
                        color: markerColor,
                        shape: 'circle',
                        text: markerText
                    });
                }
            });
        }

        // 4. Earnings Markers: "E" is displayed at the bottom of the chart on the catalyst track matching "N" of news
        // Floating candlestick belowBar markers removed per user instruction

        // 5. IPO Lock-in Expiry Indicators (Red down arrow with 'Lock-in') - STRICTLY DAILY ONLY ('1D')
        // Show strictly one clean marker on the actual bar when a lock-in period ends (never stack future markers onto today's bar).
        if (isDailyTf) {
            const sym = _currentSymbol || '';
            const pool = window.allStocks || _watchlistStocks || [];
            const stockObj = pool.find(s => s.symbol === sym) || (window._iposData || []).find(s => s.symbol === sym);
            const ld = stockObj?.listing_date || _cachedEventsData?.listing_date;
            const lastBarDateStr = bars.length ? String(bars[bars.length - 1].time || bars[bars.length - 1].date || '').substring(0, 10) : '';
            const barDateSet = new Set(bars.map(b => String(b.time || b.date || '').substring(0, 10)).filter(Boolean));

            let ipoMarkers = [];
            if (Array.isArray(_cachedEventsData?.ipo_lockins) && _cachedEventsData.ipo_lockins.length) {
                ipoMarkers = _cachedEventsData.ipo_lockins;
            } else if (Array.isArray(_cachedEventsData?.markers) && _cachedEventsData.markers.some(m => m.event_type === 'ipo_lockin')) {
                ipoMarkers = _cachedEventsData.markers.filter(m => m.event_type === 'ipo_lockin');
            } else if (typeof window.computeIpoLockinMarkers === 'function' && ld) {
                ipoMarkers = window.computeIpoLockinMarkers(ld, bars, sym);
            }

            const seenLockinDates = new Set();
            ipoMarkers.forEach(m => {
                const mDate = String(m.time || '').substring(0, 10);
                if (!mDate || m.is_future) return;
                if (lastBarDateStr && mDate > lastBarDateStr) return;
                if (barDateSet.size > 0 && !barDateSet.has(mDate)) return;
                if (seenLockinDates.has(mDate)) return;
                seenLockinDates.add(mDate);
                markers.push({
                    time: mDate,
                    position: 'aboveBar',
                    color: '#ef4444',
                    shape: 'arrowDown',
                    text: 'Lock-in',
                    id: m.id,
                    event_type: 'ipo_lockin',
                    details: m.details
                });
            });
        } // end isDailyTf check for IPO lockins

        // Lightweight Charts strictly requires markers to be sorted by time ascending
        const normalizeTime = (t) => {
            if (typeof t === 'number') return t;
            if (typeof t === 'string') {
                if (/^\d+$/.test(t)) return parseInt(t, 10);
                const dt = new Date(t);
                return isNaN(dt.getTime()) ? 0 : Math.floor(dt.getTime() / 1000);
            }
            return 0;
        };
        markers.sort((a, b) => normalizeTime(a.time) - normalizeTime(b.time));

        // Apply markers across active and alternate series to maintain visibility in all chart modes
        // Strictly filter out any candlestick earnings markers so 'E' is rendered exclusively on the bottom catalyst track
        const cleanMarkers = markers.filter(m => m.event_type !== 'earnings' && m.text !== 'E');
        const targetSeriesList = [_tvkCandleSeries, _tvkHlcBarSeries].filter(Boolean);
        targetSeriesList.forEach(s => {
            setSeriesMarkersSafe(s, cleanMarkers);
        });

        // Keep catalyst track in sync when markers/toggles refresh
        if (typeof buildCatalystGroupsAndRender === 'function' && document.getElementById('tvk-catalyst-track')) {
            buildCatalystGroupsAndRender();
        }
    };

    // =========================================================================
    // 5. SCREENSHOT-MATCHED QUARTERLY FUNDAMENTALS (MMM-YY Format)
    // =========================================================================

    function formatQuarterMMMYY(rawStr) {
        if (!rawStr) return '--';
        const s = String(rawStr).trim();
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const isoMatch = s.match(/^(\d{4})-(\d{2})/);
        if (isoMatch) {
            const yr = isoMatch[1].slice(-2);
            const mIdx = Math.max(0, Math.min(11, parseInt(isoMatch[2], 10) - 1));
            return `${months[mIdx]}-${yr}`;
        }
        const mmmMatch = s.match(/([A-Za-z]{3})[a-z]*[\s\-']*(\d{2,4})/);
        if (mmmMatch) {
            const mon = mmmMatch[1].charAt(0).toUpperCase() + mmmMatch[1].slice(1, 3).toLowerCase();
            const yr = mmmMatch[2].slice(-2);
            return `${mon}-${yr}`;
        }
        return s.substring(0, 6);
    }

    window.refreshTvkFundamentalsNow = async function (ev) {
        if (ev) { ev.stopPropagation(); ev.preventDefault(); }
        const sym = _currentSymbol;
        if (!sym) return;
        const btn = document.getElementById('tvk-fund-refresh-btn');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('is-spinning');
        }
        try {
            const res = await fetch(`${API_BASE}/tvk/fundamentals/refresh/${encodeURIComponent(sym)}`, { method: 'POST' });
            if (res.ok) {
                await loadTvkFundamentals(sym, _renderGen);
                showTvkToast(`Quarterly fundamentals synced for ${sym}`, 1600);
            } else {
                showTvkToast(`Quarterly sync failed for ${sym}`, 1800);
            }
        } catch (e) {
            showTvkToast(`Quarterly sync error for ${sym}`, 1800);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('is-spinning');
            }
        }
    };

    let _fundHudMode = (localStorage.getItem('tvk_fund_hud_mode') === 'max') ? 'max' : 'normal';
    let _lastTvkFundSymbol = null;
    let _lastTvkFundPayload = null;

    function syncTvkFundHudModeUi() {
        const hud = document.getElementById('tvk-fundamentals-hud');
        if (hud) {
            hud.classList.toggle('is-normal', _fundHudMode === 'normal');
            hud.classList.toggle('is-max', _fundHudMode === 'max');
        }
        const sw = document.getElementById('tvk-fund-mode-switch');
        if (sw) {
            sw.querySelectorAll('span[data-mode]').forEach(sp => {
                sp.classList.toggle('active', sp.dataset.mode === _fundHudMode);
            });
        }
    }

    window.toggleTvkFundHudMode = function (ev) {
        if (ev) { ev.stopPropagation(); ev.preventDefault(); }
        _fundHudMode = (_fundHudMode === 'normal') ? 'max' : 'normal';
        try { localStorage.setItem('tvk_fund_hud_mode', _fundHudMode); } catch (e) {}
        syncTvkFundHudModeUi();
        if (_lastTvkFundSymbol && _lastTvkFundPayload) {
            applyTvkFundHudPayload(_lastTvkFundSymbol, _lastTvkFundPayload);
        }
        showTvkToast(`Fundamentals HUD: ${_fundHudMode === 'normal' ? 'Normal (Compact)' : 'Max (Institutional)'}`, 1200);
    };

    function applyTvkFundHudPayload(symbol, data) {
        _lastTvkFundSymbol = symbol;
        _lastTvkFundPayload = data;
        syncTvkFundHudModeUi();
        const tbody = document.getElementById('tvk-fund-tbody');
        if (!tbody) return;
        const elMcap = document.getElementById('tvk-meta-mcap');
        const elFf = document.getElementById('tvk-meta-ff');
        const elListed = document.getElementById('tvk-meta-listed');
        const elRoe = document.getElementById('tvk-meta-roe');
        const elRoce = document.getElementById('tvk-meta-roce');
        const elPe = document.getElementById('tvk-meta-pe');
        const elSector = document.getElementById('tvk-meta-sector');
        const elIndustry = document.getElementById('tvk-meta-industry');
        const elQuality = document.getElementById('tvk-meta-quality');

        if (elMcap) elMcap.textContent = `mcap ${data.mcap_cr != null ? Number(data.mcap_cr).toLocaleString('en-IN') : '--'} Cr`;
        if (elFf) elFf.textContent = `ff ${data.ff_cr != null ? Number(data.ff_cr).toLocaleString('en-IN') : '--'} Cr`;
        if (elListed) elListed.textContent = `listed ${data.listed_year || '----'}`;
        if (elRoe) elRoe.textContent = `roe ${data.roe != null ? Number(data.roe).toFixed(1) + '%' : '--'}`;
        if (elRoce) elRoce.textContent = `roce ${data.roce != null ? Number(data.roce).toFixed(1) + '%' : '--'}`;
        if (elPe) elPe.textContent = `p/e ${data.pe != null ? Number(data.pe).toFixed(1) : '--'}`;

        const stmtCode = String(data.statement_type || '').toLowerCase() === 'standalone' ? 'S' : (data.statement_type ? 'C' : '');
        const stmtBadge = stmtCode
            ? ` <span class="tvk-fund-badge-stmt" title="${stmtCode === 'C' ? 'Consolidated Quarterly Financials' : 'Standalone Quarterly Financials'}">${stmtCode}</span>`
            : '';
        if (elSector) elSector.innerHTML = `${escapeHtml(data.sector || '--')}`;
        if (elIndustry) elIndustry.innerHTML = `${escapeHtml(data.industry || '--')}${stmtBadge}`;
        if (elQuality) {
            const qParts = [];
            if (data.promoter_pct != null) qParts.push(`Prom ${Number(data.promoter_pct).toFixed(0)}%`);
            if (data.fii_pct != null || data.dii_pct != null) {
                const inst = (Number(data.fii_pct || 0) + Number(data.dii_pct || 0));
                qParts.push(`Inst ${inst.toFixed(1)}%`);
            }
            if (data.cfo_pat_ratio != null) qParts.push(`CFO/PAT ${Number(data.cfo_pat_ratio).toFixed(2)}x`);
            if (data.debt_to_equity != null) qParts.push(`D/E ${Number(data.debt_to_equity).toFixed(2)}`);
            elQuality.textContent = qParts.length ? qParts.join(' · ') : '';
            elQuality.style.display = qParts.length ? 'inline' : 'none';
        }

        const rawEarnings = Array.isArray(data?.earnings) ? data.earnings : [];
        if (!rawEarnings.length) {
            tbody.innerHTML = `<tr><td colspan="9" class="tvk-fund-empty">No quarterly filings loaded for ${escapeHtml(symbol)}</td></tr>`;
            window.refreshTvkPriceMarkers();
            return;
        }

        const qList = [...rawEarnings].sort((a, b) =>
            String(b.quarter_ended || b.date || '').localeCompare(String(a.quarter_ended || a.date || ''))
        );

        const fmtGrowthCell = (val, statusTag) => {
            if (val == null || isNaN(val)) return '<td>--</td>';
            const n = Math.round(Number(val));
            if (n === 0) return `<td class="tvk-fund-zero">0%</td>`;
            const sign = n > 0 ? '+' : '';
            if (n > 0) {
                if (statusTag === 'low_base') return `<td class="tvk-fund-pos" title="Low base prior quarter">${sign}${n}%*</td>`;
                let cls = 'tvk-fund-pos';
                if (n > 100) cls = 'tvk-fund-pos-100';
                else if (n > 50) cls = 'tvk-fund-pos-50';
                else if (n > 25) cls = 'tvk-fund-pos-25';
                return `<td class="${cls}">${sign}${n}%</td>`;
            }
            return `<td class="tvk-fund-neg">${sign}${n}%</td>`;
        };

        const displayCount = Math.min(_fundHudMode === 'normal' ? 4 : 8, qList.length);
        let html = '';
        for (let i = 0; i < displayCount; i++) {
            const rawQ = qList[i];
            const q = normalizeQuarterRecord(rawQ);
            if (!q) continue;
            const fqFormatted = q.quarter_label;
            const eps = q.eps;
            const sales = q.sales_cr;
            const opmVal = q.opm_pct != null && !isNaN(q.opm_pct) ? q.opm_pct : null;
            // Strict historical P/E accuracy: never smear today's P/E backwards onto older quarters
            const peVal = (q.pe != null && !isNaN(q.pe)) ? Number(q.pe) : (i === 0 && data.pe != null ? Number(data.pe) : null);

            const opmCell = opmVal != null
                ? `<td class="${opmVal >= 0 ? 'tvk-fund-pos' : 'tvk-fund-neg'}">${Math.round(opmVal)}%</td>`
                : '<td>--</td>';
            const peCell = peVal != null ? `<td>${peVal.toFixed(1)}</td>` : '<td>--</td>';
            const rowTipParts = [`Quarter: ${fqFormatted}`];
            if (sales != null) rowTipParts.push(`Sales: ₹${Number(sales).toLocaleString('en-IN')} Cr`);
            if (eps != null) rowTipParts.push(`EPS: ₹${eps}`);
            if (rawQ.source) rowTipParts.push(`Src: ${rawQ.source}`);
            if (rawQ.filing_date) rowTipParts.push(`Filed: ${rawQ.filing_date}`);
            if (q.eps_yoy_status === 'turnaround') rowTipParts.push('Turnaround Quarter');

            html += `
                <tr title="${escapeHtml(rowTipParts.join(' · '))}">
                    <td>${escapeHtml(fqFormatted)}</td>
                    <td>${eps != null ? eps.toFixed(1) : '--'}</td>
                    ${fmtGrowthCell(q.eps_yoy, q.eps_yoy_status)}
                    ${fmtGrowthCell(q.eps_qoq, q.eps_qoq_status)}
                    <td>${sales != null ? (sales > 1000 ? Math.round(sales).toLocaleString('en-IN') : sales.toFixed(1)) : '--'}</td>
                    ${fmtGrowthCell(q.sales_yoy, q.sales_yoy_status)}
                    ${fmtGrowthCell(q.sales_qoq, q.sales_qoq_status)}
                    ${opmCell}
                    ${peCell}
                </tr>
            `;
        }
        tbody.innerHTML = html;
        window.refreshTvkPriceMarkers();
    }

    async function loadTvkFundamentals(symbol, expectedGen, signal) {
        const tbody = document.getElementById('tvk-fund-tbody');
        if (!tbody) return;

        try {
            const res = await fetch(`${API_BASE}/chart_events/${encodeURIComponent(symbol)}`, signal ? { signal } : undefined);
            if (!res.ok || (expectedGen != null && expectedGen !== _renderGen)) return;
            const data = await res.json();
            if (expectedGen != null && expectedGen !== _renderGen) return;

            _cachedEventsData = data || { earnings: [], circuit_history: [], upcoming_circuit: null };
            rebuildEventLookupMaps();
            buildCatalystGroupsAndRender();
            if (typeof window.refreshTvkPriceMarkers === 'function') window.refreshTvkPriceMarkers();
            updateCircuitHeaderStrip(data, _currentBars);
            updateTopRightHud(_currentBars, symbol);

            let upcomingDays = data?.upcoming_earnings_days;
            if (upcomingDays == null) {
                try {
                    const erRes = await fetch(`/api/tvk/earnings/${encodeURIComponent(symbol)}`, signal ? { signal } : undefined);
                    if (erRes.ok) {
                        const erJson = await erRes.json();
                        upcomingDays = erJson?.data?.upcoming_earnings_days ?? erJson?.upcoming_earnings_days;
                    }
                } catch (e) {
                    if (e && e.name === 'AbortError') return;
                }
            }
            if (expectedGen != null && expectedGen !== _renderGen) return;

            const earnBadge = document.getElementById('tvk-upcoming-earnings-badge');
            if (earnBadge) {
                if (upcomingDays != null && upcomingDays >= 0 && upcomingDays <= 10) {
                    earnBadge.style.display = 'inline-block';
                    earnBadge.textContent = upcomingDays === 0 ? 'Results Today' : `Results in ${upcomingDays}d`;
                } else if (upcomingDays != null && upcomingDays < 0 && upcomingDays >= -2) {
                    earnBadge.style.display = 'inline-block';
                    earnBadge.textContent = `Reported ${Math.abs(upcomingDays)}d ago`;
                } else {
                    earnBadge.style.display = 'none';
                }
            }

            applyTvkFundHudPayload(symbol, data);
        } catch (e) {
            if ((e && e.name === 'AbortError') || (expectedGen != null && expectedGen !== _renderGen)) return;
            tbody.innerHTML = `<tr><td colspan="9" class="tvk-fund-empty">Quarterly data unavailable</td></tr>`;
        }
    }

    function updateCircuitHeaderStrip(data, bars) {
        const curBadge = document.getElementById('tvk-cur-band-badge');
        const upBadge = document.getElementById('tvk-upcoming-band-badge');
        if (!curBadge || !upBadge) return;

        const curBand = data?.current_band;
        curBadge.textContent = curBand != null ? `Band: ${curBand}%` : 'Band: --';

        if (data?.upcoming_circuit) {
            const u = data.upcoming_circuit;
            const toB = parseInt(u.to_band, 10);
            const fromB = parseInt(u.from_band, 10);
            let pillColor = '#10b981';
            let bandNum = '20';
            if (toB === 5 || (fromB === 10 && toB === 5)) {
                pillColor = '#f23645';
                bandNum = '5';
            } else if (toB === 10 || (fromB === 20 && toB === 10)) {
                pillColor = '#f59e0b';
                bandNum = '10';
            } else {
                pillColor = '#10b981';
                bandNum = '20';
            }
            upBadge.style.display = 'inline-block';
            upBadge.style.borderColor = pillColor;
            upBadge.style.color = pillColor;
            upBadge.className = 'tvk-upcoming-pill';
            upBadge.textContent = `Upcoming Band: ${bandNum}% (${u.effective_date || 'Next'})`;
        } else if (bars && bars.length >= 30) {
            const slice30 = bars.slice(-30);
            const maxH = Math.max(...slice30.map(b => Number(b.high)));
            const minL = Math.min(...slice30.map(b => Number(b.low)));
            const var30d = minL > 0 ? ((maxH - minL) / minL) * 100 : 0;

            if (curBand === 20 && var30d >= 62) {
                upBadge.style.display = 'inline-block';
                upBadge.className = 'tvk-upcoming-pill contraction';
                upBadge.textContent = `ASM Contraction Watch (30D H-L: ${var30d.toFixed(0)}%)`;
            } else if (curBand === 5 && var30d <= 22) {
                upBadge.style.display = 'inline-block';
                upBadge.className = 'tvk-upcoming-pill expansion';
                upBadge.textContent = `Band Expansion Candidate (5%→20%)`;
            } else {
                upBadge.style.display = 'none';
            }
        } else {
            upBadge.style.display = 'none';
        }
    }

    // =========================================================================
    // 6. PHASE 3: CATALYST TRACK ('A' ANNOUNCEMENTS & 'N' NEWS BADGES)
    // =========================================================================

    async function loadTvkCatalystsForSymbol(symbol, expectedGen, signal) {
        if (!symbol) return;
        window.closeTvkCatalystPopover(true);

        try {
            const res = await fetch(`${API_BASE}/chart_catalysts/${encodeURIComponent(symbol)}`, signal ? { signal } : undefined);
            if (expectedGen != null && expectedGen !== _renderGen) return;
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (expectedGen != null && expectedGen !== _renderGen) return;
            _currentCatalysts = Array.isArray(data.catalysts) ? data.catalysts : [];
            buildCatalystGroupsAndRender();
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (expectedGen != null && expectedGen !== _renderGen) return;
            console.warn('[TVK-Catalysts] Failed to fetch catalysts:', err);
            _currentCatalysts = [];
            buildCatalystGroupsAndRender();
        }
    }
    window.loadTvkCatalystsForSymbol = loadTvkCatalystsForSymbol;

    function buildCatalystGroupsAndRender() {
        const track = document.getElementById('tvk-catalyst-track');
        if (!track) return;

        const showTrack = document.getElementById('tvk-chk-cat-track')?.checked !== false;
        const highMoveOnly = !!document.getElementById('tvk-chk-cat-highmove-only')?.checked;

        if (!showTrack) {
            track.innerHTML = '';
            return;
        }

        _groupedCatalystsByDate = {};
        _currentCatalysts.forEach(item => {
            if (highMoveOnly && !item.is_high_movement) return;
            const d = item.chart_date || item.event_date;
            if (!d) return;
            if (!_groupedCatalystsByDate[d]) {
                _groupedCatalystsByDate[d] = {
                    date: d,
                    A: [],
                    N: [],
                    E: [],
                    day_pct_chg: item.day_pct_chg || 0,
                    day_rvol: item.day_rvol || 1,
                    is_high_movement: !!item.is_high_movement
                };
            }
            if (item.is_high_movement) _groupedCatalystsByDate[d].is_high_movement = true;
            if (item.badge_type === 'A') _groupedCatalystsByDate[d].A.push(item);
            else if (item.badge_type === 'N') _groupedCatalystsByDate[d].N.push(item);
        });

        // 4. Earnings Markers: Include "E" at the bottom of the chart on the exact same rail as "N" of news
        const showEarnings = (document.getElementById('tvk-chk-earn')?.checked !== false) &&
                             (document.getElementById('tvk-chk-earnings-beats')?.checked !== false);
        if (showEarnings && Array.isArray(_cachedEventsData?.earnings)) {
            _cachedEventsData.earnings.forEach(q => {
                const d = (q.filing_date || q.announcement_date || q.date || '').substring(0, 10);
                if (!d) return;
                if (!_groupedCatalystsByDate[d]) {
                    _groupedCatalystsByDate[d] = {
                        date: d,
                        A: [],
                        N: [],
                        E: [],
                        day_pct_chg: 0,
                        day_rvol: 1,
                        is_high_movement: false
                    };
                }
                if (!_groupedCatalystsByDate[d].E) _groupedCatalystsByDate[d].E = [];
                _groupedCatalystsByDate[d].E.push(q);
            });
        }

        const dates = Object.keys(_groupedCatalystsByDate);
        track.innerHTML = dates.map(d => {
            const grp = _groupedCatalystsByDate[d];
            const highCls = grp.is_high_movement ? 'high-move' : '';
            let badgesHtml = '';

            if (grp.E && grp.E.length > 0) {
                const labelE = grp.E.length > 1 ? `E${grp.E.length}` : 'E';
                const nq = normalizeQuarterRecord(grp.E[0]) || grp.E[0];
                const epsDisp = nq.eps != null ? Number(nq.eps).toFixed(2) : '--';
                const salesDisp = (nq.sales_cr != null ? Math.round(nq.sales_cr) + ' Cr' : (nq.sales != null ? nq.sales + ' Cr' : '--'));
                const qTitle = `Earnings: ${nq.quarter_label || nq.quarter || nq.fq || 'Quarterly Results'} | EPS: Rs ${epsDisp} | Sales: Rs ${salesDisp}`;
                badgesHtml += `
                    <div class="tvk-cat-badge badge-e ${highCls}"
                         data-date="${d}" data-type="E"
                         onmouseenter="window.onTvkCatalystHover('${d}', 'E', this)"
                         onclick="window.onTvkCatalystClick('${d}', 'E', this, event)"
                         title="${qTitle.replace(/"/g, '&quot;')}">
                        ${labelE}
                    </div>
                `;
            }
            if (grp.A.length > 0) {
                const labelA = grp.A.length > 1 ? `A${grp.A.length}` : 'A';
                badgesHtml += `
                    <div class="tvk-cat-badge badge-a ${highCls}"
                         data-date="${d}" data-type="A"
                         onmouseenter="window.onTvkCatalystHover('${d}', 'A', this)"
                         onclick="window.onTvkCatalystClick('${d}', 'A', this, event)"
                         title="${grp.A[0].category}: ${grp.A[0].headline.replace(/"/g, '&quot;')}">
                        ${labelA}
                    </div>
                `;
            }
            if (grp.N.length > 0) {
                const labelN = grp.N.length > 1 ? `N${grp.N.length}` : 'N';
                badgesHtml += `
                    <div class="tvk-cat-badge badge-n ${highCls}"
                         data-date="${d}" data-type="N"
                         onmouseenter="window.onTvkCatalystHover('${d}', 'N', this)"
                         onclick="window.onTvkCatalystClick('${d}', 'N', this, event)"
                         title="${grp.N[0].category} (${grp.N[0].source_name}): ${grp.N[0].headline.replace(/"/g, '&quot;')}">
                        ${labelN}
                    </div>
                `;
            }

            return `<div class="tvk-cat-node-stack" data-date="${d}" style="display:none;">${badgesHtml}</div>`;
        }).join('');

        ensureTimeScaleSubscription();
        syncCatalystTrackCoordinates();
    }

    function syncCatalystTrackCoordinates() {
        const chart = _tvkChart || window._tvkChartInstance;
        const track = document.getElementById('tvk-catalyst-track');
        if (!chart || !track || track.childElementCount === 0) return;

        const timeScale = chart.timeScale();
        const trackWidth = track._cachedWidth || (track._cachedWidth = track.clientWidth || 900);
        const nodes = track.children;

        // Batch coordinate reads before style writes so zooming triggers zero layout thrash
        const updates = [];
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            const dateStr = node.dataset.date;
            if (!dateStr) continue;
            const x = typeof resolveDrawingTimeToX === 'function'
                ? resolveDrawingTimeToX(dateStr)
                : timeScale.timeToCoordinate(dateStr);
            updates.push({ node, x });
        }

        for (let i = 0; i < updates.length; i++) {
            const { node, x } = updates[i];
            if (x === null || x < 14 || x > trackWidth - 14) {
                if (node.style.display !== 'none') node.style.display = 'none';
            } else {
                if (node.style.display !== 'flex') node.style.display = 'flex';
                node.style.transform = `translate3d(${Math.round(x)}px, 0, 0)`;
            }
        }
    }

    let _rafRangePending = false;
    function ensureTimeScaleSubscription() {
        const chart = _tvkChart || window._tvkChartInstance;
        if (!chart || _timeScaleSubscribed) return;
        _timeScaleSubscribed = true;

        const refreshCachedDims = () => {
            const track = document.getElementById('tvk-catalyst-track');
            if (track) track._cachedWidth = track.clientWidth || 900;
            const svg = document.getElementById('tvk-drawings-svg');
            if (svg) {
                svg._cachedW = svg.clientWidth || 800;
                svg._cachedH = svg.clientHeight || 500;
            }
        };

        const onRangeOrResize = () => {
            if (_rafRangePending) return;
            _rafRangePending = true;
            requestAnimationFrame(() => {
                _rafRangePending = false;
                syncCatalystTrackCoordinates();
                if (_tvkActiveAlerts.length > 0) syncAlertTagsPositions();
                if (_tvkDrawings.length > 0 && typeof renderTvkDrawings === 'function') renderTvkDrawings();
                if (typeof window.renderTvkRrOverlay === 'function') window.renderTvkRrOverlay();
            });
        };

        chart.timeScale().subscribeVisibleLogicalRangeChange(onRangeOrResize);
        window.addEventListener('resize', () => {
            refreshCachedDims();
            onRangeOrResize();
        }, { passive: true });
    }

    window.onTvkCatalystHover = function (dateStr, preferType, badgeEl) {
        if (_isPopoverPinned && _pinnedDateKey !== dateStr) return;
        openCatalystPopoverCard(dateStr, preferType, badgeEl);
    };

    window.onTvkCatalystClick = function (dateStr, preferType, badgeEl, ev) {
        if (ev) ev.stopPropagation();
        if (_isPopoverPinned && _pinnedDateKey === dateStr) {
            window.closeTvkCatalystPopover(true);
            return;
        }
        _isPopoverPinned = true;
        _pinnedDateKey = dateStr;
        document.querySelectorAll('.tvk-cat-badge.pinned').forEach(b => b.classList.remove('pinned'));
        if (badgeEl) badgeEl.classList.add('pinned');
        openCatalystPopoverCard(dateStr, preferType, badgeEl);
    };

    function openCatalystPopoverCard(dateStr, preferType, badgeEl) {
        const grp = _groupedCatalystsByDate[dateStr];
        const popover = document.getElementById('tvk-catalyst-popover');
        const badgesHdr = document.getElementById('tvk-cat-pop-badges');
        const listContainer = document.getElementById('tvk-cat-pop-list');
        const stage = document.getElementById('tvk-chart-stage');
        if (!grp || !popover || !badgesHdr || !listContainer || !stage) return;

        const chg = Number(grp.day_pct_chg || 0);
        const rvol = Number(grp.day_rvol || 1);
        const sign = chg >= 0 ? '+' : '';
        const reactCls = chg >= 0 ? 'pos' : 'neg';

        badgesHdr.innerHTML = `
            <span class="tvk-cat-pop-date">${dateStr}</span>
            <span class="tvk-cat-reaction-pill ${reactCls}">
                Day Move: ${sign}${chg.toFixed(2)}% | ${rvol.toFixed(1)}x Vol
            </span>
        `;

        let earningsHtml = '';
        if (grp.E && grp.E.length > 0) {
            earningsHtml = grp.E.map(rawQ => {
                const q = normalizeQuarterRecord(rawQ);
                if (!q) return '';
                const epsVal = q.eps != null ? `₹${q.eps.toFixed(2)}` : '--';
                const epsYoy = q.eps_yoy != null ? `${q.eps_yoy >= 0 ? '+' : ''}${Math.round(q.eps_yoy)}%` : '--';
                const salesVal = q.sales_cr != null ? `₹${Math.round(q.sales_cr)} Cr` : '--';
                const salesYoy = q.sales_yoy != null ? `${q.sales_yoy >= 0 ? '+' : ''}${Math.round(q.sales_yoy)}%` : '--';
                const epsColor = (q.eps_yoy || 0) >= 0 ? '#10b981' : '#f43f5e';
                const salesColor = (q.sales_yoy || 0) >= 0 ? '#10b981' : '#f43f5e';

                return `
                    <div class="tvk-cat-item-card">
                        <div class="tvk-cat-item-meta">
                            <span class="tvk-cat-type-pill type-e">E · Earnings (${escapeHtml(q.quarter_label || 'Results')})</span>
                            <span class="tvk-cat-source-label">Quarterly Financial Results</span>
                        </div>
                        <div class="tvk-cat-headline" style="display:flex; justify-content:space-between; margin-top:6px;">
                            <span>EPS: <b>${epsVal}</b> <span style="color:${epsColor}; font-weight:700;">(${epsYoy} YoY)</span></span>
                            <span>Sales: <b>${salesVal}</b> <span style="color:${salesColor}; font-weight:700;">(${salesYoy} YoY)</span></span>
                        </div>
                        <div class="tvk-cat-summary" style="margin-top:4px;">
                            OPM: ${q.opm_pct != null ? Math.round(q.opm_pct) + '%' : '--'} | P/E: ${q.pe != null ? q.pe.toFixed(1) : '--'} | QoQ EPS: ${q.eps_qoq != null ? Math.round(q.eps_qoq) + '%' : '--'}
                        </div>
                    </div>
                `;
            }).join('');
        }

        const orderedItems = preferType === 'N'
            ? [...grp.N, ...grp.A]
            : [...grp.A, ...grp.N];

        const catalystHtml = orderedItems.map(item => {
            const isA = item.badge_type === 'A';
            const pillClass = isA ? 'type-a' : 'type-n';
            const pillLabel = escapeHtml(isA ? `A · ${item.category || ''}` : `N · ${item.category || ''}`);
            const safeUrl = sanitizeExternalUrl(item.source_url);
            const linkHtml = safeUrl
                ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="tvk-cat-link-btn">
                       Open ${isA ? 'Official Filing PDF' : escapeHtml(item.source_name || 'Source')} ↗
                   </a>`
                : '';

            return `
                <div class="tvk-cat-item-card">
                    <div class="tvk-cat-item-meta">
                        <span class="tvk-cat-type-pill ${pillClass}">${pillLabel}</span>
                        <span class="tvk-cat-source-label">${escapeHtml(item.source_name || '')} · Score ${escapeHtml(item.impact_score)}</span>
                    </div>
                    <div class="tvk-cat-headline">${escapeHtml(item.headline)}</div>
                    ${item.summary && item.summary !== item.headline
                        ? `<div class="tvk-cat-summary">${escapeHtml(item.summary)}</div>`
                        : ''}
                    ${linkHtml}
                </div>
            `;
        }).join('');

        listContainer.innerHTML = preferType === 'E'
            ? (earningsHtml + catalystHtml)
            : (catalystHtml + earningsHtml);

        popover.style.display = 'flex';

        const stageRect = stage.getBoundingClientRect();
        const badgeRect = badgeEl ? badgeEl.getBoundingClientRect() : null;
        const badgeCenterX = badgeRect
            ? (badgeRect.left - stageRect.left + badgeRect.width / 2)
            : 220;
        const stageWidth = (stage.clientWidth || 1000) - 70;
        const cardWidth = 375;
        const clampedLeft = Math.max(12, Math.min(stageWidth - cardWidth, badgeCenterX - cardWidth / 2));
        popover.style.left = `${Math.round(clampedLeft)}px`;
    }

    window.closeTvkCatalystPopover = function (forceUnpin = false) {
        if (_isPopoverPinned && !forceUnpin) return;
        _isPopoverPinned = false;
        _pinnedDateKey = null;
        document.querySelectorAll('.tvk-cat-badge.pinned').forEach(b => b.classList.remove('pinned'));
        const popover = document.getElementById('tvk-catalyst-popover');
        if (popover) popover.style.display = 'none';
    };

    window.updateTvkCatalystTrackVisibility = function () {
        buildCatalystGroupsAndRender();
    };

    // =========================================================================
    // 7. DASHBOARD WATCHLIST SYNC + CRUD + 5-COLOR TAG FLAGS
    // =========================================================================

    function sanitizeWatchlistsMapObj(obj) {
        if (!obj || typeof obj !== 'object') return false;
        let changed = false;
        Object.keys(obj).forEach(k => {
            if (!k || k === 'All Watchlist' || k.startsWith('tag:') || k.startsWith('scan:')) {
                delete obj[k];
                changed = true;
            }
        });
        return changed;
    }

    async function syncDashboardWatchlists() {
        try {
            const res = await fetch(`${API_BASE}/watchlists`);
            if (res.ok) {
                const json = await res.json();
                if (json && typeof json.watchlists === 'object') {
                    _watchlistsMap = { ..._watchlistsMap, ...json.watchlists };
                }
            }
        } catch (e) {}

        const wlState = JSON.parse(localStorage.getItem('watchlistState') || 'null');
        if (wlState && Array.isArray(wlState.groups)) {
            wlState.groups.forEach(g => {
                if (g.name && Array.isArray(g.symbols)) {
                    const existing = _watchlistsMap[g.name];
                    const existingHasSec = Array.isArray(existing) && existing.some(x => String(x).startsWith('###'));
                    if (!existingHasSec && (!Array.isArray(existing) || existing.length === 0)) {
                        _watchlistsMap[g.name] = g.symbols;
                    }
                }
            });
        }

        const removedReserved = sanitizeWatchlistsMapObj(_watchlistsMap);
        if (Object.keys(_watchlistsMap).length === 0) {
            _watchlistsMap['Core Focus'] = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK'];
        }
        if (removedReserved) {
            persistWatchlistsMap();
        }

        renderWatchlistDropdown();
    }

    function persistWatchlistsMap() {
        sanitizeWatchlistsMapObj(_watchlistsMap);
        localStorage.setItem('tvk_watchlists_map_v1', JSON.stringify(_watchlistsMap));
        localStorage.setItem('customWatchlists', JSON.stringify(_watchlistsMap));

        // Authoritatively overwrite legacy dashboard watchlistState.groups so deleted lists stay deleted
        try {
            const rawLegacy = localStorage.getItem('watchlistState');
            const wlState = rawLegacy ? JSON.parse(rawLegacy) : {};
            // dashboard.js expects `groups` to be an Array of { id, name, symbols }
            wlState.groups = Object.entries(_watchlistsMap).map(([name, syms], idx) => ({
                id: name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || `wl_${idx}`,
                name: name,
                symbols: Array.isArray(syms) ? syms.filter(s => !String(s).startsWith('###')) : []
            }));
            localStorage.setItem('watchlistState', JSON.stringify(wlState));
        } catch (e) {}

        syncTvkStateToBackend({ watchlists: _watchlistsMap });
    }

    // =========================================================================
    // DYNAMIC SCANS POPULATION & REAL-TIME INTEGRATION WITH SCANS TAB
    // =========================================================================














    function getStockMcapCr(s) {
        const raw = Number(s?.market_cap || 0);
        if (!raw || isNaN(raw)) return 0;
        return raw > 1e5 ? (raw / 1e7) : raw;
    }

    function getStockAvgTurnoverCr(s) {
        if (!s) return 0;
        if (s.avg_turnover_cr != null && Number(s.avg_turnover_cr) > 0) return Number(s.avg_turnover_cr);
        const raw = Number(s.avg_turnover || s.turnover_sma50 || s.turnover || 0);
        if (!raw || isNaN(raw)) return 0;
        return raw > 1e5 ? (raw / 1e7) : raw;
    }

    function getEffectiveDailyPct(s) {
        if (!s) return 0;
        const upperSym = (s.symbol || '').toUpperCase().trim();
        const liveTk = _latestLiveTicks[upperSym];
        const price = (liveTk && liveTk.ltp > 0) ? Number(liveTk.ltp) : (s.current_price || 0);
        const prev = (liveTk && liveTk.prev_close > 0) ? Number(liveTk.prev_close) : (s.prev_close || price);
        const diff = price - prev;
        let pct = (liveTk && liveTk.chp != null) ? Number(liveTk.chp) : (s.perf_daily != null ? Number(s.perf_daily) : (prev > 0 ? (diff / prev) * 100 : 0));
        if (Math.abs(pct) > 22.0 && prev > 0 && price > 0) {
            const recomputed = (diff / prev) * 100;
            if (Math.abs(recomputed) <= 22.0) {
                pct = recomputed;
            } else {
                pct = Math.max(-20.0, Math.min(20.0, recomputed));
            }
        }
        return pct;
    }


    function renderWatchlistDropdown() {
        const sel = document.getElementById('tvk-wl-select');
        if (!sel) return;
        const customNames = Object.keys(_watchlistsMap);
        let html = '';

        html += '<optgroup label="Flagged Lists">';
        html += `<option value="tag:red" ${_activeWatchlistName === 'tag:red' ? 'selected' : ''}>Red List</option>`;
        html += `<option value="tag:yellow" ${_activeWatchlistName === 'tag:yellow' ? 'selected' : ''}>Yellow List</option>`;
        html += `<option value="tag:blue" ${_activeWatchlistName === 'tag:blue' ? 'selected' : ''}>Blue List</option>`;
        html += `<option value="tag:green" ${_activeWatchlistName === 'tag:green' ? 'selected' : ''}>Green List</option>`;
        html += `<option value="tag:orange" ${_activeWatchlistName === 'tag:orange' ? 'selected' : ''}>Orange List</option>`;
        html += `<option value="tag:purple" ${_activeWatchlistName === 'tag:purple' ? 'selected' : ''}>Purple List</option>`;
        html += '</optgroup>';

        html += '<optgroup label="Watchlists">';
        html += `<option value="All Watchlist" ${_activeWatchlistName === 'All Watchlist' ? 'selected' : ''}>All Watchlist</option>`;
        customNames.forEach(name => {
            html += `<option value="${escapeHtml(name)}" ${name === _activeWatchlistName ? 'selected' : ''}>${escapeHtml(name)}</option>`;
        });
        html += '</optgroup>';

        sel.innerHTML = html;
    }

    window.switchTvkWatchlist = function (name) {
        _activeWatchlistName = name;
        localStorage.setItem('tvk_active_wl_name', name);
        if (name && name !== 'All Watchlist' && !name.startsWith('tag:') && !name.startsWith('scan:')) {
            _lastCustomWatchlistName = name;
            localStorage.setItem('tvk_last_custom_wl_name', name);
        }
        if (name && name.startsWith('tag:')) {
            _activeTagFilter = name.replace('tag:', '');
        } else {
            _activeTagFilter = 'all';
        }
        applyWatchlistFilterAndRender();
    };

    window.createTvkWatchlistPrompt = async function () {
        const name = await openTvkInlinePrompt('Enter new Watchlist name:', '', 1);
        if (!name || !name.trim()) return;
        const clean = name.trim();
        if (!_watchlistsMap[clean]) {
            _watchlistsMap[clean] = [];
            _activeWatchlistName = clean;
            persistWatchlistsMap();
            renderWatchlistDropdown();
            window.switchTvkWatchlist(clean);
        }
    };

    window.renameTvkWatchlistPrompt = async function () {
        if (_activeWatchlistName === 'All Watchlist' || _activeWatchlistName.startsWith('tag:') || _activeWatchlistName.startsWith('scan:')) {
            showTvkToast('Default/Flagged lists cannot be renamed.');
            return;
        }
        const newName = await openTvkInlinePrompt('Rename Watchlist:', _activeWatchlistName, 1);
        if (!newName || !newName.trim() || newName.trim() === _activeWatchlistName) return;
        const clean = newName.trim();
        _watchlistsMap[clean] = _watchlistsMap[_activeWatchlistName] || [];
        delete _watchlistsMap[_activeWatchlistName];
        _activeWatchlistName = clean;
        persistWatchlistsMap();
        renderWatchlistDropdown();
        window.switchTvkWatchlist(clean);
    };

    window.deleteTvkWatchlistPrompt = function () {
        if (_activeWatchlistName === 'All Watchlist' || _activeWatchlistName.startsWith('tag:') || _activeWatchlistName.startsWith('scan:')) {
            showTvkToast('Default/Flagged lists cannot be deleted.');
            return;
        }
        if (!confirm(`Delete watchlist "${_activeWatchlistName}"?`)) return;
        delete _watchlistsMap[_activeWatchlistName];
        _activeWatchlistName = 'All Watchlist';
        persistWatchlistsMap();
        renderWatchlistDropdown();
        window.switchTvkWatchlist('All Watchlist');
    };

    window.addSymbolToActiveTvkWatchlist = function (rawSym) {
        const sym = cleanBulkTokenToSymbol(rawSym);
        if (!sym) return;

        if (_activeWatchlistName && _activeWatchlistName.startsWith('tag:')) {
            const color = _activeWatchlistName.replace('tag:', '');
            _symbolTags[sym] = color;
            localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
            const ord = getSyncedTagOrderList(color);
            if (!ord.includes(sym)) ord.unshift(sym);
            persistTagListOrders();
            syncTvkStateToBackend({ symbol_tags: _symbolTags, tag_orders: _tagListOrders });
        } else {
            const targetWl = (_activeWatchlistName === 'All Watchlist' || _activeWatchlistName.startsWith('scan:'))
                ? (Object.keys(_watchlistsMap)[0] || 'My Watchlist')
                : _activeWatchlistName;
            if (!_watchlistsMap[targetWl]) {
                _watchlistsMap[targetWl] = [];
                renderWatchlistDropdown();
            }
            if (!_watchlistsMap[targetWl].includes(sym)) {
                _watchlistsMap[targetWl].unshift(sym);
                persistWatchlistsMap();
            }
            if (targetWl !== _activeWatchlistName) {
                _activeWatchlistName = targetWl;
                localStorage.setItem('tvk_active_wl_name', targetWl);
                renderWatchlistDropdown();
            }
        }
        const searchInput = document.getElementById('tvk-wl-search');
        if (searchInput) searchInput.value = '';
        _wlSearchQuery = '';
        window.selectTvkStock(sym);
        applyWatchlistFilterAndRender();
    };

    window.quickAddSymbolToOpenTvkWatchlist = function (rawSym) {
        const sym = cleanBulkTokenToSymbol(rawSym || _currentSymbol);
        if (!sym) return;

        const updateHeaderStar = () => {
            const starBtn = document.getElementById('tvk-header-star');
            if (starBtn && sym === _currentSymbol) {
                starBtn.textContent = '★';
                starBtn.style.color = '#fbbf24';
                starBtn.classList.add('bookmarked');
            }
        };

        if (_activeWatchlistName && _activeWatchlistName.startsWith('tag:')) {
            const color = _activeWatchlistName.replace('tag:', '');
            const tagLabel = (typeof TAG_COLORS !== 'undefined' && TAG_COLORS[color]?.label) ? TAG_COLORS[color].label : `${color.toUpperCase()} List`;
            const prevTag = _symbolTags[sym];
            const ord = getSyncedTagOrderList(color);
            const alreadyInList = prevTag === color && ord.includes(sym);
            if (!alreadyInList) {
                if (prevTag && prevTag !== color && Array.isArray(_tagListOrders[prevTag])) {
                    _tagListOrders[prevTag] = _tagListOrders[prevTag].filter(x => String(x).toUpperCase().trim() !== sym);
                }
                _symbolTags[sym] = color;
                localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
                if (!ord.includes(sym)) ord.unshift(sym);
                persistTagListOrders();
                syncTvkStateToBackend({ symbol_tags: _symbolTags, tag_orders: _tagListOrders });
                applyWatchlistFilterAndRender();
                updateHeaderStar();
                showTvkToast(`Added ${sym} to ${tagLabel}`, 1800);
            } else {
                updateHeaderStar();
                showTvkToast(`${sym} is already in ${tagLabel}`, 1500);
            }
            return;
        }

        const isOpenCustom = Boolean(
            _activeWatchlistName
            && _activeWatchlistName !== 'All Watchlist'
            && !_activeWatchlistName.startsWith('scan:')
            && !_activeWatchlistName.startsWith('tag:')
        );
        const targetWl = isOpenCustom
            ? _activeWatchlistName
            : ((_lastCustomWatchlistName && _watchlistsMap[_lastCustomWatchlistName]) ? _lastCustomWatchlistName : (Object.keys(_watchlistsMap)[0] || 'My Watchlist'));

        if (!Array.isArray(_watchlistsMap[targetWl])) {
            _watchlistsMap[targetWl] = [];
            renderWatchlistDropdown();
        }
        const alreadyInWl = _watchlistsMap[targetWl].some(x => String(x || '').toUpperCase().trim() === sym);
        if (!alreadyInWl) {
            _watchlistsMap[targetWl].unshift(sym);
            persistWatchlistsMap();
            applyWatchlistFilterAndRender();
            updateHeaderStar();
            showTvkToast(`Added ${sym} to ${targetWl}`, 1800);
        } else {
            updateHeaderStar();
            showTvkToast(`${sym} is already in ${targetWl}`, 1500);
        }
    };

    
    window.applyTvkChartTemplate = function (tpl) {
        if (!tpl) return;
        if (tpl === 'vcp_scan') {
            window.setTvkLayoutMode('1x1');
            window.setTvkTimeframe('1D');
            window.toggleTvkLogScale(true);
            window.toggleTvkRsLine(true);
            window.toggleTvkFundamentalsHUD(true);
            _customEmas = [
                { id: 'ema10', enabled: true, period: 10, color: '#3b82f6', opacity: 0.95, width: 1.5 },
                { id: 'ema20', enabled: true, period: 20, color: '#f59e0b', opacity: 0.95, width: 1.5 },
                { id: 'ema50', enabled: true, period: 50, color: '#a855f7', opacity: 0.85, width: 1.5 },
                { id: 'ema200', enabled: true, period: 200, color: '#64748b', opacity: 0.75, width: 1.5 }
            ];
            saveAndSyncCustomEmas();
        } else if (tpl === 'orh_exec') {
            window.setTvkLayoutMode('1x2');
            window.setTvkSplitTimeframe('5m');
            window.toggleTvkFundamentalsHUD(false);
            window.switchTvkRightDock('alerts');
        } else if (tpl === 'clean_pa') {
            window.setTvkLayoutMode('1x1');
            window.toggleTvkRsLine(false);
            window.toggleTvkFundamentalsHUD(false);
            _customEmas.forEach(e => { e.enabled = false; });
            saveAndSyncCustomEmas();
        }
        showTvkToast(`Template Applied: ${tpl.toUpperCase()}`);
    };









    let _wlMetricMode = 'chg'; // 'chg' | 'rvol'
    window.cycleTvkWatchlistMetricMode = function () {
        _wlMetricMode = _wlMetricMode === 'chg' ? 'rvol' : 'chg';
        const hdrEl = document.getElementById('tvk-wl-metric-hdr');
        if (hdrEl) hdrEl.textContent = _wlMetricMode === 'rvol' ? 'RVol' : 'Last / Chg';
        applyWatchlistFilterAndRender();
    };



    function formatCompactCr(cr) {
        if (!(cr > 0) || isNaN(cr)) return '--';
        if (cr >= 100000) return `${(cr / 100000).toFixed(2)}L Cr`;
        if (cr >= 1000) return `${(cr / 1000).toFixed(1)}K Cr`;
        if (cr >= 10) return `${Math.round(cr)} Cr`;
        return `${cr.toFixed(1)} Cr`;
    }

    let _dragWlCol = null;
    let _dragPopCol = null;
    let _suppressColSortUntil = 0;











    function computeWlRangeMetrics(s, liveTkOverride) {
        if (!s) return null;
        const sym = (s.symbol || '').toUpperCase().trim();
        const tk = liveTkOverride || _latestLiveTicks[sym];
        const ltp = Number((tk && tk.ltp > 0) ? tk.ltp : (s.current_price || 0));
        const hi = Number((tk && tk.high > 0) ? tk.high : (s.day_high || s.high || 0));
        const lo = Number((tk && tk.low > 0) ? tk.low : (s.day_low || s.low || 0));
        const op = Number((tk && tk.open > 0) ? tk.open : (s.day_open || s.open || s.prev_close || ltp));
        if (!(ltp > 0) || !(hi > 0) || !(lo > 0) || hi <= lo) {
            return null;
        }
        const span = hi - lo;
        const clampPct = (v) => Math.max(0, Math.min(100, v));
        const curPct = clampPct(((ltp - lo) / span) * 100);
        const openPct = clampPct(((op - lo) / span) * 100);
        const isUp = ltp >= op;
        const segLeft = Math.min(openPct, curPct);
        const segWidth = Math.abs(curPct - openPct);
        const tip = `L: ₹${lo.toFixed(2)} | O: ₹${op.toFixed(2)} | LTP: ₹${ltp.toFixed(2)} | H: ₹${hi.toFixed(2)} (${curPct.toFixed(0)}% of day range)`;
        return { curPct, openPct, segLeft, segWidth, isUp, tip };
    }

    function buildRangeSliderHtml(m) {
        if (!m) {
            return `<span class="tvk-wl-extra-cell tvk-wl-range-cell" title="No intraday range data"><span class="tvk-wl-range-track"></span></span>`;
        }
        const dirCls = m.isUp ? 'up' : 'down';
        return `<span class="tvk-wl-extra-cell tvk-wl-range-cell" title="${escapeHtml(m.tip)}"><span class="tvk-wl-range-track"><span class="tvk-wl-range-fill ${dirCls}" style="left:${m.segLeft.toFixed(2)}%;width:${m.segWidth.toFixed(2)}%;"></span><span class="tvk-wl-range-arrow ${dirCls}" style="left:${m.curPct.toFixed(2)}%;"></span></span></span>`;
    }


    function formatWatchlistMetricCell(s) {
        if (_wlMetricMode === 'rvol') {
            const rv = Number(s.volume_ratio || s.vol_ratio || 0);
            return `<span class="tvk-wl-chg ${rv >= 1.5 ? 'positive' : ''}">RVol ${rv.toFixed(1)}x</span>`;
        }
        const price = Number(s.current_price || 0);
        const chg = Number(s.perf_daily || 0);
        const cls = chg >= 0 ? 'positive' : 'negative';
        const sign = chg >= 0 ? '+' : '';
        return `<span class="tvk-wl-price">${price > 0 ? price.toFixed(2) : '--'}</span><span class="tvk-wl-chg ${cls}">${sign}${chg.toFixed(2)}%</span>`;
    }

    window.removeSymbolFromTvkWatchlist = function (sym, ev) {
        if (ev) ev.stopPropagation();
        if (_activeWatchlistName === 'All Watchlist') return;
        const list = _watchlistsMap[_activeWatchlistName] || [];
        _watchlistsMap[_activeWatchlistName] = list.filter(s => s !== sym);
        persistWatchlistsMap();
        applyWatchlistFilterAndRender();
    };

    window.cycleTvkSymbolTag = function (sym, ev) {
        if (ev) ev.stopPropagation();
        const upperSym = String(sym || '').toUpperCase().trim();
        if (!upperSym) return;
        const cur = _symbolTags[upperSym] || 'none';
        const nextIdx = (TAG_ORDER.indexOf(cur) + 1) % TAG_ORDER.length;
        const nextTag = TAG_ORDER[nextIdx];
        if (cur && cur !== 'none' && Array.isArray(_tagListOrders[cur])) {
            _tagListOrders[cur] = _tagListOrders[cur].filter(x => String(x).toUpperCase().trim() !== upperSym);
        }
        if (nextTag === 'none') {
            delete _symbolTags[upperSym];
        } else {
            _symbolTags[upperSym] = nextTag;
            const list = getSyncedTagOrderList(nextTag);
            if (!list.includes(upperSym)) list.push(upperSym);
        }
        localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
        syncTvkStateToBackend({ symbol_tags: _symbolTags });
        persistTagListOrders();
        applyWatchlistFilterAndRender();
    };

    window.filterTvkByTag = function (tag) {
        _activeTagFilter = tag;
        document.querySelectorAll('#tvk-wl-tag-filter-bar button').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tag === tag);
        });
        applyWatchlistFilterAndRender();
    };

    function renderTagIconHtml(sym) {
        const tag = _symbolTags[sym];
        const hasTag = !!(tag && TAG_COLORS[tag]);
        const fill = hasTag ? TAG_COLORS[tag] : 'none';
        const stroke = hasTag ? TAG_COLORS[tag] : '#475569';
        return `
            <button class="tvk-wl-tag-btn ${hasTag ? 'tagged' : 'untagged'}" onclick="window.cycleTvkSymbolTag('${sym}', event)" title="${hasTag ? `${tag.toUpperCase()} Flag (Click to cycle)` : 'Flag color (TradingView tag)'}">
                <svg width="10" height="12" viewBox="0 0 10 12" fill="${fill}" stroke="${stroke}" stroke-width="1.5">
                    <path d="M1 1h8v7l-4-2.5L1 8V1z"/>
                </svg>
            </button>
        `;
    }

    // =========================================================================
    // 8. CHART CREATION & CONTROLS (WITH 30% RIGHT BUFFER & AUTO-SCALE LOCK)
    // =========================================================================

    window.applyTvkCanvasThemeSync = applyChartThemeSettings;

    function createSplitPaneChart(container) {
        container.innerHTML = '';
        const isModern = true;

        _tvkChart = LightweightCharts.createChart(container, {
            width: container.clientWidth || 1000,
            height: container.clientHeight || 680,
            layout: {
                background: { type: 'solid', color: isModern ? '#0b0b0e' : '#131417' },
                textColor: isModern ? '#7e7e87' : '#8b949e',
                fontFamily: "-apple-system, BlinkMacSystemFont, 'Inter', sans-serif",
                fontSize: 11
            },
            grid: {
                vertLines: { color: 'rgba(255, 255, 255, 0.03)' },
                horzLines: { color: 'rgba(255, 255, 255, 0.03)' }
            },
            crosshair: {
                mode: LightweightCharts.CrosshairMode.Normal,
                vertLine: {
                    color: 'rgba(148, 163, 184, 0.35)',
                    width: 1,
                    style: LightweightCharts.LineStyle.Dashed,
                    labelBackgroundColor: isModern ? '#232329' : '#2962ff'
                },
                horzLine: {
                    color: 'rgba(148, 163, 184, 0.35)',
                    width: 1,
                    style: LightweightCharts.LineStyle.Dashed,
                    labelBackgroundColor: isModern ? '#232329' : '#2962ff'
                }
            },
            rightPriceScale: {
                borderColor: isModern ? 'rgba(255, 255, 255, 0.08)' : '#25262b',
                autoScale: true,
                scaleMargins: COMPRESSION_MAP[_currentCompression] || COMPRESSION_MAP.high
            },
            handleScroll: {
                mouseWheel: true,
                pressedMouseMove: true,
                horzTouchDrag: true,
                vertTouchDrag: true
            },
            handleScale: {
                axisPressedMouseMove: true,
                mouseWheel: true,
                pinch: true,
                axisDoubleClickReset: true
            },
            kineticScroll: {
                touch: true,
                mouse: true
            },
            timeScale: {
                borderColor: '#25262b',
                rightOffset: 20,
                barSpacing: 8,
                minBarSpacing: 0.5,
                timeVisible: false,
                secondsVisible: false,
                rightBarStaysOnScroll: false
            }
        });

        const addSeries = (type, opts) => {
            if (typeof window.addSeriesCompat === 'function') {
                return window.addSeriesCompat(_tvkChart, type, opts);
            }
            const fn = 'add' + type + 'Series';
            return typeof _tvkChart[fn] === 'function' ? _tvkChart[fn](opts) : null;
        };

        // 1. Candlestick Series
        _tvkCandleSeries = addSeries('Candlestick', {
            upColor: '#089981',
            downColor: '#f23645',
            borderVisible: false,
            wickUpColor: '#089981',
            wickDownColor: '#f23645',
            priceLineVisible: false,
            priceLineColor: '#f23645',
            lastValueVisible: true
        });

        // 2. Bar Series (for HLC Thick)
        try {
            _tvkHlcBarSeries = addSeries('Bar', {
                openVisible: false,
                thinBars: false,
                upColor: '#089981',
                downColor: '#f23645',
                priceLineVisible: false,
                lastValueVisible: true,
                visible: false
            });
        } catch (e) {
            _tvkHlcBarSeries = null;
        }

        // 3. Volume Histogram Series (Lower Pane)
        _tvkVolumeSeries = addSeries('Histogram', {
            priceFormat: { type: 'volume' },
            priceScaleId: 'volume_scale',
            priceLineVisible: false,
            lastValueVisible: false
        });

        // 4. Volume 20-SMA Overlay Line (White per user request)
        _tvkVolSmaSeries = addSeries('Line', {
            color: '#ffffff',
            lineWidth: 1.5,
            priceFormat: { type: 'volume' },
            priceScaleId: 'volume_scale',
            priceLineVisible: false,
            lastValueVisible: false
        });

        // Configure volume_scale with autoScale and top margin to prevent overlapping
        if (_tvkVolumeSeries && typeof _tvkVolumeSeries.priceScale === 'function') {
            _tvkVolumeSeries.priceScale().applyOptions({
                autoScale: true,
                scaleMargins: {
                    top: 0.86,
                    bottom: 0.0
                }
            });
        }
        if (_tvkChart && typeof _tvkChart.priceScale === 'function') {
            _tvkChart.priceScale('volume_scale').applyOptions({
                autoScale: true,
                scaleMargins: {
                    top: 0.86,
                    bottom: 0.0
                }
            });
        }

        window._tvkChartInstance = _tvkChart;
        window._tvkMainPriceSeries = _tvkCandleSeries;

        // ResizeObserver
        const ro = new ResizeObserver(() => {
            if (_tvkChart && container.clientWidth > 0 && container.clientHeight > 0) {
                _tvkChart.applyOptions({
                    width: container.clientWidth,
                    height: container.clientHeight
                });
                syncCatalystTrackCoordinates();
            }
        });
        ro.observe(container);

        ensureTimeScaleSubscription();
        initSingleCrosshairListener();
        bindVerticalScaleRedrawSync();
        initTvkRulerTool();
        if (_isLogScale) {
            _tvkChart.priceScale('right').applyOptions({
                mode: LightweightCharts.PriceScaleMode.Logarithmic
            });
            const btn = document.getElementById('tvk-btn-log-scale');
            if (btn) btn.classList.add('active');
            const axisLogBtn = document.getElementById('tvk-axis-btn-log');
            if (axisLogBtn) axisLogBtn.classList.add('active');
        }

        // Initialize S/L candle size buttons
        document.querySelectorAll('#tvk-size-group .tvk-size-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.size === _currentCandleSize);
        });
        applyCompressionToChart();
    }

    
    // =========================================================================
    // DRAGGABLE WATCHLIST RESIZER (Between Chart Canvas & Watchlist Rail)
    // =========================================================================
    function initWatchlistResizer() {
        const root = document.getElementById('page-tv-killer');
        const resizers = [
            document.getElementById('tvk-watchlist-resizer'),
            document.getElementById('tvk-alerts-resizer')
        ].filter(Boolean);
        if (!root || !resizers.length) return;

        const saved = parseInt(localStorage.getItem('tvk_watchlist_width'), 10);
        const initialWidth = (saved >= 240 && saved <= 920) ? saved : 320;
        root.style.setProperty('--tvk-wl-width', `${initialWidth}px`);

        resizers.forEach(resizer => {
            if (resizer._resizerBound) return;
            resizer._resizerBound = true;

            let isDragging = false;
            let startX = 0;
            let startWidth = initialWidth;

            resizer.addEventListener('pointerdown', (e) => {
                isDragging = true;
                startX = e.clientX;
                const currentStyleVal = parseInt(getComputedStyle(root).getPropertyValue('--tvk-wl-width'), 10);
                startWidth = (!isNaN(currentStyleVal) && currentStyleVal > 0) ? currentStyleVal : 320;
                document.body.classList.add('tvk-resizing-col');
                try { resizer.setPointerCapture(e.pointerId); } catch(err) {}
                e.preventDefault();
            });

            resizer.addEventListener('pointermove', (e) => {
                if (!isDragging) return;
                const dx = startX - e.clientX;
                const newWidth = Math.max(220, Math.min(920, startWidth + dx));
                root.style.setProperty('--tvk-wl-width', `${newWidth}px`);
                if (_tvkChart && typeof _tvkChart.applyOptions === 'function') {
                    const stage = document.getElementById('tvk-chart-stage');
                    if (stage) _tvkChart.applyOptions({ width: stage.clientWidth });
                }
            });

            const stopDrag = (e) => {
                if (!isDragging) return;
                isDragging = false;
                document.body.classList.remove('tvk-resizing-col');
                try { resizer.releasePointerCapture(e.pointerId); } catch(err) {}
                const finalWidth = parseInt(getComputedStyle(root).getPropertyValue('--tvk-wl-width'), 10) || 320;
                localStorage.setItem('tvk_watchlist_width', finalWidth);
                setTimeout(() => {
                    window.dispatchEvent(new Event('resize'));
                    if (_tvkChart && typeof _tvkChart.applyOptions === 'function') {
                        const stage = document.getElementById('tvk-chart-stage');
                        if (stage) _tvkChart.applyOptions({ width: stage.clientWidth });
                    }
                }, 30);
            };

            resizer.addEventListener('pointerup', stopDrag);
            resizer.addEventListener('pointercancel', stopDrag);
        });
    }
    window.initWatchlistResizer = initWatchlistResizer;

    let _hasExplicitSymbolSelection = false;

    async function initTvKillerPage(initialSymbol) {
        const container = document.getElementById('tvk-lw-chart-container');
        if (!container || !window.LightweightCharts) return;

        const prevRenderedSym = String(_currentBarsSymbol || _currentSymbol || '').toUpperCase().trim();
        const targetSym = initialSymbol || window._tvkPendingSymbol || null;
        const cleanTargetSym = targetSym ? String(targetSym).toUpperCase().trim() : '';
        if (cleanTargetSym) {
            window._tvkPendingSymbol = null;
            _currentSymbol = cleanTargetSym;
            window._currentSymbol = _currentSymbol;
            window.currentChartSymbol = _currentSymbol;
            _hasExplicitSymbolSelection = true;
            localStorage.setItem('tvk_active_symbol', _currentSymbol);
        }

        if (!_tvkChart) {
            const rootEl = document.getElementById('page-tv-killer');
            if (rootEl) rootEl.dataset.activeDock = _activeDockPanel;
            createSplitPaneChart(container);
            initTvkContextMenu();
            initSplitCrosshairSyncAndResizer();
            initWatchlistResizer();
            if (typeof bindWatchlistCsvPasteHandlers === 'function') bindWatchlistCsvPasteHandlers();
            setupKeyboardShortcuts();
            renderCustomEmaControls();
            applyTvkHudVisibility();

            const bootSym = window._currentSymbol || _currentSymbol || localStorage.getItem('tvk_active_symbol') || 'RELIANCE';
            // Paint primary candlesticks FIRST with zero HTTP contention from heavy batch scans
            const chartBootPromise = selectTvkStock(bootSym);
            await chartBootPromise;

            Promise.allSettled([
                hydrateTvkStateFromSQLite().then(() => {
                    renderCustomEmaControls();
                    return syncDashboardWatchlists();
                }),
                loadWatchlistPool(),
                typeof window.refreshTvkGlobalAlertsDock === 'function' ? window.refreshTvkGlobalAlertsDock() : Promise.resolve()
            ]).then(() => {
                renderWatchlistDropdown();
                applyWatchlistFilterAndRender();
            });

            setTimeout(() => {
                hydrateNseHolidaysFromBackend();
                startTvkLiveStream();
            }, 60);
        } else {
            hydrateNseHolidaysFromBackend();
            setTimeout(() => {
                if (_tvkChart && container.clientWidth > 0 && container.clientHeight > 0) {
                    _tvkChart.applyOptions({
                        width: container.clientWidth,
                        height: container.clientHeight
                    });
                    syncCatalystTrackCoordinates();
                }
            }, 60);
            if (cleanTargetSym && (cleanTargetSym !== prevRenderedSym || _currentBarsSymbol !== cleanTargetSym)) {
                await selectTvkStock(cleanTargetSym);
            } else if (_currentSymbol && _currentBarsSymbol !== _currentSymbol) {
                await selectTvkStock(_currentSymbol);
            }
        }
    }
    window.initTvKillerPage = initTvKillerPage;
    window.renderTvKillerPage = initTvKillerPage;
    window.renderChartsPage = initTvKillerPage;

    function aggregateBarsWeekly(bars) {
        if (!bars || bars.length < 2) return bars;
        const weeks = [];
        let currentWeek = null;

        for (let i = 0; i < bars.length; i++) {
            const b = bars[i];
            const parts = String(b.time).substring(0, 10).split('-');
            if (parts.length !== 3) continue;
            const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
            const day = dt.getUTCDay(); // 0 is Sunday
            const diff = dt.getUTCDate() - day + (day === 0 ? -6 : 1);
            dt.setUTCDate(diff);
            const monday = dt.toISOString().substring(0, 10);

            if (!currentWeek || currentWeek.weekKey !== monday) {
                if (currentWeek) weeks.push(currentWeek.bar);
                currentWeek = {
                    weekKey: monday,
                    bar: {
                        time: monday,
                        open: b.open,
                        high: b.high,
                        low: b.low,
                        close: b.close,
                        volume: b.volume
                    }
                };
            } else {
                currentWeek.bar.high = Math.max(currentWeek.bar.high, b.high);
                currentWeek.bar.low = Math.min(currentWeek.bar.low, b.low);
                currentWeek.bar.close = b.close;
                currentWeek.bar.volume += b.volume;
            }
        }
        if (currentWeek) weeks.push(currentWeek.bar);
        return weeks;
    }

    function aggregateBarsMonthly(bars) {
        if (!bars || bars.length < 2) return bars;
        const months = [];
        let currentMonth = null;

        for (let i = 0; i < bars.length; i++) {
            const b = bars[i];
            const monthKey = String(b.time).substring(0, 7) + '-01';

            if (!currentMonth || currentMonth.monthKey !== monthKey) {
                if (currentMonth) months.push(currentMonth.bar);
                currentMonth = {
                    monthKey: monthKey,
                    bar: {
                        time: monthKey,
                        open: b.open,
                        high: b.high,
                        low: b.low,
                        close: b.close,
                        volume: b.volume
                    }
                };
            } else {
                currentMonth.bar.high = Math.max(currentMonth.bar.high, b.high);
                currentMonth.bar.low = Math.min(currentMonth.bar.low, b.low);
                currentMonth.bar.close = b.close;
                currentMonth.bar.volume += b.volume;
            }
        }
        if (currentMonth) months.push(currentMonth.bar);
        return months;
    }

    // =========================================================================
    // INTERACTIVE CHART ALERTS ENGINE (DRAG, CHANGE, DELETE, INSTANT ALT+A)
    // =========================================================================

    function syncAlertTagsPositions() {
        const series = getActivePriceSeries();
        if (!series || !_tvkActiveAlerts.length) return;
        const stage = document.getElementById('tvk-chart-stage') || document.getElementById('tvk-lw-chart-container');
        const h = stage ? stage.clientHeight : 600;

        _tvkActiveAlerts.forEach(item => {
            const targetPrice = Number(item.alert.targetPrice || item.alert.price || item.alert.target_price || 0);
            const y = series.priceToCoordinate(targetPrice);
            if (y == null || isNaN(y) || y < 10 || y > h - 35) {
                if (item.tagEl) item.tagEl.style.display = 'none';
                if (item.dragLineEl) item.dragLineEl.style.display = 'none';
            } else {
                if (item.tagEl) {
                    item.tagEl.style.display = 'inline-flex';
                    item.tagEl.style.top = `${y}px`;
                }
                if (item.dragLineEl) {
                    item.dragLineEl.style.display = 'block';
                    item.dragLineEl.style.top = `${y}px`;
                }
            }
        });
    }
    // =========================================================================
    // HISTORICAL DAILY DATA REPAIR & LIVE PROGRESS BAR CONTROLLER
    // =========================================================================
    let _drPollTimer = null;
    let _drUserHidden = false;








    window.syncTvkAlertOverlayPositions = syncAlertTagsPositions;

    function syncSplitAlertTagsPositions() {
        if (_layoutMode !== '1x2' || !_splitCandleSeries || !Array.isArray(_splitAlertLines) || !_splitAlertLines.length) return;
        const stage = document.getElementById('tvk-split-stage') || document.getElementById('tvk-split-lw-container');
        const h = stage ? stage.clientHeight : 600;

        _splitAlertLines.forEach(item => {
            if (!item || !item.alert) return;
            const targetPrice = Number(item.alert.targetPrice || item.alert.price || item.alert.target_price || 0);
            const y = _splitCandleSeries.priceToCoordinate(targetPrice);
            if (y == null || isNaN(y) || y < 10 || y > h - 35) {
                if (item.tagEl) item.tagEl.style.display = 'none';
                if (item.dragLineEl) item.dragLineEl.style.display = 'none';
            } else {
                if (item.tagEl) {
                    item.tagEl.style.display = 'inline-flex';
                    item.tagEl.style.top = `${y}px`;
                }
                if (item.dragLineEl) {
                    item.dragLineEl.style.display = 'block';
                    item.dragLineEl.style.top = `${y}px`;
                }
            }
        });
    }
    window.syncTvkSplitAlertOverlayPositions = syncSplitAlertTagsPositions;

    function syncCounterpartPaneAlertLive(alertId, curPrice, isDragging, sourcePane) {
        const key = String(alertId || '');
        if (!key) return;

        const updatePeerList = (list, stageEl, showAxisLbl) => {
            if (!Array.isArray(list) || !list.length) return;
            const peer = list.find(x => x && x.alert && String(x.alert.id) === key);
            if (!peer) return;
            if (peer.alert) {
                peer.alert.targetPrice = curPrice;
                peer.alert.price = curPrice;
                peer.alert.target_price = curPrice;
            }
            if (peer.priceLine) {
                try {
                    peer.priceLine.applyOptions({
                        price: curPrice,
                        axisLabelVisible: Boolean(showAxisLbl),
                        title: ''
                    });
                } catch (e) {}
            }
            if (peer.tagEl) {
                const textEl = peer.tagEl.querySelector('.tvk-alert-pill-text');
                if (textEl) textEl.textContent = `₹${curPrice.toFixed(2)}`;
                peer.tagEl.classList.toggle('dragging', Boolean(isDragging));
            }
            if (peer.dragLineEl) {
                peer.dragLineEl.classList.toggle('dragging', Boolean(isDragging));
            }
            if (peer.series) {
                const h = stageEl ? stageEl.clientHeight : 600;
                const y = peer.series.priceToCoordinate(curPrice);
                if (y == null || isNaN(y) || y < 10 || y > h - 35) {
                    if (peer.tagEl) peer.tagEl.style.display = 'none';
                    if (peer.dragLineEl) peer.dragLineEl.style.display = 'none';
                } else {
                    if (peer.tagEl) {
                        peer.tagEl.style.display = 'inline-flex';
                        peer.tagEl.style.top = `${y}px`;
                    }
                    if (peer.dragLineEl) {
                        peer.dragLineEl.style.display = 'block';
                        peer.dragLineEl.style.top = `${y}px`;
                    }
                }
            }
        };

        if (sourcePane !== 'split' && _layoutMode === '1x2' && _splitCandleSeries) {
            const splitStage = document.getElementById('tvk-split-stage') || document.getElementById('tvk-split-lw-container');
            updatePeerList(_splitAlertLines, splitStage, true);
        }
        if (sourcePane !== 'primary') {
            const primStage = document.getElementById('tvk-chart-stage') || document.getElementById('tvk-lw-chart-container');
            updatePeerList(_tvkActiveAlerts, primStage, false);
        }
    }

    function addInteractiveAlertLine(alert) {
        const series = getActivePriceSeries();
        if (!series || typeof series.createPriceLine !== 'function') return null;

        const targetPrice = Number(alert.targetPrice || alert.price || alert.target_price || 0);
        if (!targetPrice || isNaN(targetPrice) || targetPrice <= 0) return null;

        // Clean existing line if already rendered
        const existingIdx = _tvkActiveAlerts.findIndex(i => String(i.alert.id) === String(alert.id));
        if (existingIdx >= 0) {
            const old = _tvkActiveAlerts[existingIdx];
            try { series.removePriceLine(old.priceLine); } catch (e) {}
            if (old.tagEl) old.tagEl.remove();
            if (old.dragLineEl) old.dragLineEl.remove();
            _tvkActiveAlerts.splice(existingIdx, 1);
            _activeAlertPriceLines = _activeAlertPriceLines.filter(pl => pl !== old.priceLine);
        }

        // 1. Lightweight Charts horizontal price line (Electric Blue, clean line only, no price labels)
        const priceLine = series.createPriceLine({
            price: targetPrice,
            color: '#3b82f6',
            lineWidth: 1.5,
            lineStyle: 2, // Dashed
            axisLabelVisible: false,
            axisLabelColor: 'transparent',
            axisLabelTextColor: 'transparent',
            title: ''
        });

        // 2. Interactive DOM pill tag & drag track line
        let overlay = document.getElementById('tvk-alerts-overlay');
        if (!overlay) {
            const chartStage = document.getElementById('tvk-chart-stage');
            if (chartStage) {
                overlay = document.createElement('div');
                overlay.id = 'tvk-alerts-overlay';
                overlay.className = 'tvk-alerts-overlay';
                chartStage.appendChild(overlay);
            }
        }

        let tagEl = null;
        let dragLineEl = null;
        if (overlay) {
            const y = series.priceToCoordinate(targetPrice);

            // Full-width interactive drag track across chart stage
            dragLineEl = document.createElement('div');
            dragLineEl.className = 'tvk-alert-drag-line';
            dragLineEl.dataset.alertId = alert.id;
            dragLineEl.title = `Drag to adjust Alert @ ₹${targetPrice.toFixed(2)}`;
            if (y != null && !isNaN(y)) {
                dragLineEl.style.top = `${y}px`;
            }
            overlay.appendChild(dragLineEl);

            // Slider module pill tag
            tagEl = document.createElement('div');
            tagEl.className = 'tvk-chart-alert-pill';
            tagEl.dataset.alertId = alert.id;
            tagEl.title = 'Drag to shift alert price';
            tagEl.innerHTML = `
                <span class="tvk-alert-drag-grip" title="Drag to adjust alert price">
                    <svg width="8" height="12" viewBox="0 0 8 12" fill="currentColor">
                        <circle cx="2" cy="2" r="1.2"/>
                        <circle cx="6" cy="2" r="1.2"/>
                        <circle cx="2" cy="6" r="1.2"/>
                        <circle cx="6" cy="6" r="1.2"/>
                        <circle cx="2" cy="10" r="1.2"/>
                        <circle cx="6" cy="10" r="1.2"/>
                    </svg>
                </span>
                <span class="tvk-alert-pill-text" title="Double click to edit price">₹${targetPrice.toFixed(2)}</span>
                <button class="tvk-alert-pill-btn tvk-alert-edit-btn" title="Change alert price">&#9998;</button>
                <button class="tvk-alert-pill-btn tvk-alert-del-btn" title="Delete alert">&times;</button>
            `;

            if (y != null && !isNaN(y)) {
                tagEl.style.top = `${y}px`;
            }

            // Drag behavior attached to both pill tag and the full horizontal line
            bindAlertPillDrag(tagEl, alert, priceLine, dragLineEl, 'primary');

            // Edit behavior
            const editBtn = tagEl.querySelector('.tvk-alert-edit-btn');
            const textSpan = tagEl.querySelector('.tvk-alert-pill-text');
            const onEdit = (e) => {
                e.stopPropagation();
                promptEditAlertPrice(alert, priceLine, tagEl, dragLineEl, 'primary');
            };
            if (editBtn) editBtn.addEventListener('click', onEdit);
            if (textSpan) textSpan.addEventListener('dblclick', onEdit);

            // Delete behavior
            const delBtn = tagEl.querySelector('.tvk-alert-del-btn');
            if (delBtn) {
                delBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    deleteInteractiveAlert(alert.id);
                });
            }

            overlay.appendChild(tagEl);
        }

        const item = { alert, priceLine, tagEl, dragLineEl, series };
        _tvkActiveAlerts.push(item);
        _activeAlertPriceLines.push(priceLine);
        return item;
    }

    function bindAlertPillDrag(tagEl, alert, priceLine, dragLineEl, paneCtx = 'primary') {
        const startDrag = (e) => {
            if (e.target.closest('.tvk-alert-pill-btn') || e.target.closest('input')) return;
            e.preventDefault();
            e.stopPropagation();

            const isSplit = paneCtx === 'split';
            const chartStage = isSplit
                ? (document.getElementById('tvk-split-stage') || document.getElementById('tvk-split-lw-container'))
                : (document.getElementById('tvk-chart-stage') || document.getElementById('tvk-lw-chart-container'));
            const series = isSplit ? _splitCandleSeries : getActivePriceSeries();
            if (!chartStage || !series) return;

            tagEl.classList.add('dragging');
            if (dragLineEl) dragLineEl.classList.add('dragging');
            document.body.style.cursor = 'ns-resize';
            chartStage.style.cursor = 'ns-resize';
            document.body.style.userSelect = 'none';

            let curPrice = Number(alert.targetPrice || alert.price || alert.target_price || 0);
            syncCounterpartPaneAlertLive(alert.id, curPrice, true, paneCtx);

            function onMouseMove(ev) {
                const rect = chartStage.getBoundingClientRect();
                const mouseY = ev.clientY - rect.top;
                if (mouseY < 15 || mouseY > rect.height - 35) return;

                const newPrice = series.coordinateToPrice(mouseY);
                if (newPrice != null && !isNaN(newPrice) && newPrice > 0) {
                    curPrice = snapToNseTick(newPrice);
                    priceLine.applyOptions({
                        price: curPrice,
                        axisLabelVisible: isSplit,
                        title: ''
                    });
                    tagEl.style.top = `${mouseY}px`;
                    if (dragLineEl) dragLineEl.style.top = `${mouseY}px`;
                    const textEl = tagEl.querySelector('.tvk-alert-pill-text');
                    if (textEl) textEl.textContent = `₹${curPrice.toFixed(2)}`;
                    alert.targetPrice = curPrice;
                    alert.price = curPrice;
                    alert.target_price = curPrice;
                    syncCounterpartPaneAlertLive(alert.id, curPrice, true, paneCtx);
                }
            }

            async function onMouseUp() {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
                tagEl.classList.remove('dragging');
                if (dragLineEl) dragLineEl.classList.remove('dragging');
                syncCounterpartPaneAlertLive(alert.id, curPrice, false, paneCtx);
                document.body.style.cursor = '';
                chartStage.style.cursor = '';
                document.body.style.userSelect = '';

                await commitTvkAlertPriceUpdate(alert, curPrice);
                requestAnimationFrame(() => {
                    syncAlertTagsPositions();
                    syncSplitAlertTagsPositions();
                });
            }

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        };

        tagEl.addEventListener('mousedown', startDrag);
        if (dragLineEl) dragLineEl.addEventListener('mousedown', startDrag);
    }

    function promptEditAlertPrice(alert, priceLine, tagEl, dragLineEl = null, paneCtx = 'primary') {
        const textSpan = tagEl.querySelector('.tvk-alert-pill-text');
        if (!textSpan) return;

        const currentVal = Number(alert.targetPrice || alert.price || alert.target_price || 0);
        const input = document.createElement('input');
        input.type = 'number';
        input.step = '0.05';
        input.value = currentVal.toFixed(2);
        input.className = 'tvk-alert-inline-input';

        textSpan.style.display = 'none';
        tagEl.insertBefore(input, textSpan);
        input.focus();
        input.select();

        let committed = false;
        async function commit() {
            if (committed) return;
            committed = true;
            const val = parseFloat(input.value);
            input.remove();
            textSpan.style.display = '';

            if (!isNaN(val) && val > 0) {
                const finalP = snapToNseTick(val);
                const isSplit = paneCtx === 'split';
                priceLine.applyOptions({
                    price: finalP,
                    axisLabelVisible: isSplit,
                    title: ''
                });
                textSpan.textContent = `₹${finalP.toFixed(2)}`;

                const series = isSplit ? _splitCandleSeries : getActivePriceSeries();
                if (series) {
                    const y = series.priceToCoordinate(finalP);
                    if (y != null && !isNaN(y)) {
                        tagEl.style.top = `${y}px`;
                        if (dragLineEl) dragLineEl.style.top = `${y}px`;
                    }
                }
                syncCounterpartPaneAlertLive(alert.id, finalP, false, paneCtx);

                await commitTvkAlertPriceUpdate(alert, finalP);
                requestAnimationFrame(() => {
                    syncAlertTagsPositions();
                    syncSplitAlertTagsPositions();
                });
            }
        }

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                commit();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                committed = true;
                input.remove();
                textSpan.style.display = '';
            }
        });
        input.addEventListener('blur', commit);
    }

    async function deleteInteractiveAlert(alertId) {
        const idx = _tvkActiveAlerts.findIndex(item => String(item.alert.id) === String(alertId));
        if (idx >= 0) {
            const item = _tvkActiveAlerts[idx];
            try {
                if (item.series && item.priceLine) {
                    item.series.removePriceLine(item.priceLine);
                } else if (_tvkCandleSeries && item.priceLine) {
                    _tvkCandleSeries.removePriceLine(item.priceLine);
                }
            } catch (e) {}
            if (item.tagEl) item.tagEl.remove();
            if (item.dragLineEl) item.dragLineEl.remove();
            _tvkActiveAlerts.splice(idx, 1);
            _activeAlertPriceLines = _activeAlertPriceLines.filter(pl => pl !== item.priceLine);

            try {
                await fetch(`${API_BASE}/alerts/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: alertId })
                });
                if (_layoutMode === '1x2' && typeof syncDailyAlertsToSplitPane === 'function') {
                    syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
                }
                showTvkToast(`Alert deleted`);
                if (typeof window.refreshTvkGlobalAlertsDock === 'function') window.refreshTvkGlobalAlertsDock();
            } catch (err) {
                console.warn('[TVK-Alerts] Error deleting alert:', err);
            }
        }
    }

    window.createInstantTvkAlert = async function (price, customNote = null) {
        if (!_currentSymbol || !_currentBars.length) return;
        const activeBars = (_layoutMode === '1x2' && _tvkHoverPane === 'split' && Array.isArray(_splitBars) && _splitBars.length)
            ? _splitBars
            : _currentBars;
        const lastBar = activeBars[activeBars.length - 1] || _currentBars[_currentBars.length - 1];
        const targetPrice = Number(price || _tvkHoverPrice || (lastBar ? lastBar.close : 0));
        if (!targetPrice || isNaN(targetPrice) || targetPrice <= 0) return;

        const roundPrice = snapToNseTick(targetPrice);
        const createdPrice = lastBar ? Number(lastBar.close) : roundPrice;
        const direction = roundPrice >= createdPrice ? 'above' : 'below';

        const newAlert = {
            id: 'alert_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            symbol: _currentSymbol,
            targetPrice: roundPrice,
            price: roundPrice,
            target_price: roundPrice,
            createdPrice: createdPrice,
            direction: direction,
            notes: customNote || `Crossing ₹${roundPrice.toFixed(2)}`,
            createdAt: new Date().toISOString(),
            triggered: false
        };

        addInteractiveAlertLine(newAlert);
        requestAnimationFrame(syncAlertTagsPositions);
        if (_layoutMode === '1x2' && typeof syncDailyAlertsToSplitPane === 'function') {
            syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
        }

        try {
            await fetch(`${API_BASE}/alerts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ alerts: [newAlert] })
            });
            showTvkToast(`Alert created: ${_currentSymbol} crossing ₹${roundPrice.toFixed(2)}`);
            if (typeof window.refreshTvkGlobalAlertsDock === 'function') window.refreshTvkGlobalAlertsDock();
        } catch (e) {
            console.warn('[TVK-Alerts] Error saving alert:', e);
        }
    };

    async function loadTvkAlertLinesForSymbol(symbol, expectedGen, signal) {
        _tvkActiveAlerts.forEach(item => {
            try {
                if (item.series && item.priceLine) {
                    item.series.removePriceLine(item.priceLine);
                } else if (_tvkCandleSeries && item.priceLine) {
                    _tvkCandleSeries.removePriceLine(item.priceLine);
                }
            } catch (e) {}
            if (item.tagEl) item.tagEl.remove();
            if (item.dragLineEl) item.dragLineEl.remove();
        });
        _tvkActiveAlerts = [];
        _activeAlertPriceLines = [];

        const activeSeries = getActivePriceSeries();
        if (!activeSeries || typeof activeSeries.createPriceLine !== 'function') return;

        try {
            const res = await fetch(`${API_BASE}/alerts`, signal ? { signal } : undefined);
            if (!res.ok || (expectedGen != null && expectedGen !== _renderGen)) return;
            const data = await res.json();
            if (expectedGen != null && expectedGen !== _renderGen) return;
            const list = Array.isArray(data) ? data : (data.alerts || []);
            const stockAlerts = list.filter(a => (a.symbol || '').toUpperCase() === symbol.toUpperCase() && !a.triggered);

            stockAlerts.forEach(a => {
                addInteractiveAlertLine(a);
            });
            requestAnimationFrame(syncAlertTagsPositions);
            if (_layoutMode === '1x2' && typeof syncDailyAlertsToSplitPane === 'function') {
                syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            console.warn('[TVK-Alerts] Could not load alerts:', e);
        }
    }

    // =========================================================================
    // REAL-TIME FOCUSED VIEWPORT STREAMING (1-SECOND TICK PIPE)
    // =========================================================================
    let _tvkLiveStreamSource = null;
    let _tvkLiveStreamReconnectTimer = null;

    function closeTvkLiveStream() {
        clearTimeout(_tvkLiveStreamReconnectTimer);
        _tvkLiveStreamReconnectTimer = null;
        if (_tvkLiveStreamSource) {
            try { _tvkLiveStreamSource.close(); } catch (e) {}
            _tvkLiveStreamSource = null;
        }
    }

    const _latestLiveTicks = Object.create(null);
    let _stockBySymAll = Object.create(null);
    let _stockBySymWl = Object.create(null);
    let _indexedAllStocksLen = -1;
    let _wlChgElBySym = Object.create(null);
    let _wlRangeElBySym = Object.create(null);
    let _pendingWlTickBuf = Object.create(null);
    let _wlTickRafId = 0;
    let _lastWlFlushTs = 0;
    let _hoveredWlSymbol = null;

    function rebuildStockIndexMaps() {
        const wlMap = Object.create(null);
        for (let i = 0; i < _watchlistStocks.length; i++) {
            const s = _watchlistStocks[i];
            if (s && s.symbol) wlMap[s.symbol] = s;
        }
        _stockBySymWl = wlMap;
        if (Array.isArray(window.allStocks)) {
            const allMap = Object.create(null);
            for (let i = 0; i < window.allStocks.length; i++) {
                const s = window.allStocks[i];
                if (s && s.symbol) allMap[s.symbol] = s;
            }
            _stockBySymAll = allMap;
            _indexedAllStocksLen = window.allStocks.length;
        }
    }

    function rebuildWlDomRowCache() {
        const map = Object.create(null);
        const rangeMap = Object.create(null);
        const container = document.getElementById('tvk-wl-list');
        if (container) {
            const rows = container.getElementsByClassName('tvk-wl-row');
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                const sym = r.dataset && r.dataset.symbol;
                if (!sym) continue;
                const chgEl = r.querySelector('.tvk-wl-chg');
                if (chgEl) map[sym] = chgEl;
                const rngEl = r.querySelector('.tvk-wl-range-cell');
                if (rngEl) rangeMap[sym] = rngEl;
            }
        }
        _wlChgElBySym = map;
        _wlRangeElBySym = rangeMap;
    }


    function flushWlTickBuffer() {
        _wlTickRafId = 0;
        const page = document.getElementById('page-tv-killer');
        const hasRangeCol = false;
        const peerDdOpen = false;
        if (!page || !page.classList.contains('active') || (_wlMetricMode !== 'chg' && !hasRangeCol && !peerDdOpen)) {
            _pendingWlTickBuf = Object.create(null);
            return;
        }
        const now = performance.now();
        if (now - _lastWlFlushTs < 180) {
            _wlTickRafId = requestAnimationFrame(flushWlTickBuffer);
            return;
        }
        _lastWlFlushTs = now;
        const batch = _pendingWlTickBuf;
        _pendingWlTickBuf = Object.create(null);

        for (const sym in batch) {
            const tk = batch[sym];
            const chgEl = _wlChgElBySym[sym];
            if (chgEl && _wlMetricMode === 'chg') {
                const chp = Number(tk.chp || 0);
                const isUp = chp >= 0;
                const txt = `${isUp ? '+' : ''}${chp.toFixed(2)}%`;
                if (chgEl.textContent !== txt) {
                    chgEl.textContent = txt;
                }
                const nextCls = `tvk-wl-chg ${isUp ? 'positive' : 'negative'}`;
                if (chgEl.className !== nextCls) {
                    chgEl.className = nextCls;
                }
            }
            if (peerDdOpen && tk.chp != null) {
                const chp = Number(tk.chp || 0);
                const isUp = chp >= 0;
                const txt = `${isUp ? '+' : ''}${chp.toFixed(2)}%`;
                const nextPeerCls = `tvk-peer-chg ${isUp ? 'pos' : 'neg'}`;
                document.querySelectorAll(`.tvk-peer-row[data-peer-sym="${sym}"] .tvk-peer-chg`).forEach(el => {
                    if (el.textContent !== txt) el.textContent = txt;
                    if (el.className !== nextPeerCls) el.className = nextPeerCls;
                });
            }
            const rngEl = _wlRangeElBySym[sym];
            if (rngEl && hasRangeCol) {
                const st = _stockBySymWl[sym] || _stockBySymAll[sym];
                const m = computeWlRangeMetrics(st, tk);
                if (m) {
                    rngEl.title = m.tip;
                    const fillEl = rngEl.querySelector('.tvk-wl-range-fill');
                    const arrowEl = rngEl.querySelector('.tvk-wl-range-arrow');
                    if (fillEl && arrowEl) {
                        const dirCls = m.isUp ? 'up' : 'down';
                        fillEl.className = `tvk-wl-range-fill ${dirCls}`;
                        fillEl.style.left = `${m.segLeft.toFixed(2)}%`;
                        fillEl.style.width = `${m.segWidth.toFixed(2)}%`;
                        arrowEl.className = `tvk-wl-range-arrow ${dirCls}`;
                        arrowEl.style.left = `${m.curPct.toFixed(2)}%`;
                    } else {
                        rngEl.outerHTML = buildRangeSliderHtml(m);
                        const rowEl = document.querySelector(`#tvk-wl-list .tvk-wl-row[data-symbol="${sym}"] .tvk-wl-range-cell`);
                        if (rowEl) _wlRangeElBySym[sym] = rowEl;
                    }
                }
            }
        }
    }







    function startTvkLiveStream() {
        if (_tvkLiveStreamSource) return;
        try {
            window._tvkOwnsLiveStream = true;
            if (typeof window.closeLiveStreamSSE === 'function') {
                window.closeLiveStreamSSE();
            }
            _tvkLiveStreamSource = new EventSource((window.TVK_CONFIG?.liveStreamUrl || '/api/live_stream'));
            if (!window._tvkStreamUnloadBound) {
                window._tvkStreamUnloadBound = true;
                window.addEventListener('pagehide', closeTvkLiveStream);
                window.addEventListener('beforeunload', closeTvkLiveStream);
            }
            _tvkLiveStreamSource.onopen = () => {
                console.log('[TVK-LiveStream] Connected to high-frequency tick pipe');
            };
            _tvkLiveStreamSource.onmessage = (ev) => {
                try {
                    if (!ev.data) return;
                    const payload = JSON.parse(ev.data);
                    handleTvkLiveTickPayload(payload);
                } catch (e) {}
            };
            _tvkLiveStreamSource.onerror = () => {
                if (_tvkLiveStreamSource) {
                    _tvkLiveStreamSource.close();
                    _tvkLiveStreamSource = null;
                }
                clearTimeout(_tvkLiveStreamReconnectTimer);
                _tvkLiveStreamReconnectTimer = setTimeout(startTvkLiveStream, 3000);
            };
        } catch (e) {
            console.warn('[TVK-LiveStream] Could not initialize live stream:', e);
        }
    }


    function updateTvkCountdownTimer() {
        const el = document.getElementById('tvk-bar-countdown') || document.getElementById('tvk-timeframe-countdown');
        if (!el) return;
        const nowSec = Math.floor(Date.now() / 1000);
        const bounds = getNseCandleBounds(nowSec, _currentTimeframe);
        if (!bounds || !bounds.isMarketOpen) {
            el.textContent = '';
            return;
        }
        const rem = bounds.remainingSec;
        const m = Math.floor(rem / 60);
        const s = rem % 60;
        el.textContent = `${_currentTimeframe} [${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}]`;
    }
    if (document.getElementById('tvk-bar-countdown') || document.getElementById('tvk-timeframe-countdown')) {
        setInterval(updateTvkCountdownTimer, 1000);
    }

    function playTvkAlertChime() {
        try {
            if (typeof window.playAlertChime === 'function') {
                window.playAlertChime('trigger');
                return;
            }
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.14);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.35);
        } catch (e) {}
    }

    function handleTvkSystemEvents(events) {
        if (!Array.isArray(events) || !events.length) return;
        events.forEach(ev => {
            if (!ev) return;
            if (ev.type === 'price_alert_triggered' || ev.type === 'trendline_alert_triggered') {
                if (typeof window.playAlertChime === 'function') window.playAlertChime('trigger');
                else playTvkAlertChime();

                const targetNum = Number(ev.target_price || 0);
                const targetFmt = ev.target_fmt || (targetNum % 1 === 0 ? targetNum.toFixed(0) : targetNum.toFixed(2));
                const msg = `${ev.symbol} crossing ${targetFmt}`;
                const onAlertClick = () => {
                    if (typeof window.showStockChart === 'function') window.showStockChart(ev.symbol);
                    else window.selectTvkStock(ev.symbol);
                };
                showTvkToast(msg, 4500, onAlertClick);
                if (typeof window.showToast === 'function' && !document.getElementById('page-tv-killer')?.classList.contains('active')) {
                    window.showToast(msg, 'warning', onAlertClick, 4500);
                }
                if (ev.id && typeof window.removeAlertLineFromCharts === 'function') {
                    window.removeAlertLineFromCharts(ev.id, ev.symbol);
                }
                if (typeof window.refreshTvkGlobalAlertsDock === 'function') window.refreshTvkGlobalAlertsDock();
                if (typeof window.syncAlertsWithBackend === 'function') window.syncAlertsWithBackend();
            }
        });
    }

    function updateWatchlistRowInPlace(sym, tk) {
        if (!sym || !tk || !tk.ltp || tk.ltp <= 0) return;
        const upperSym = String(sym).toUpperCase().trim();
        const ltp = Number(tk.ltp);
        const chp = Number(tk.chp || 0);
        _latestLiveTicks[upperSym] = tk;

        if (Array.isArray(window.allStocks) && window.allStocks.length !== _indexedAllStocksLen) {
            rebuildStockIndexMaps();
        }
        const stAll = _stockBySymAll[upperSym];
        if (stAll) {
            stAll.current_price = ltp;
            if (tk.prev_close > 0) stAll.prev_close = Number(tk.prev_close);
            if (tk.open > 0) stAll.day_open = Number(tk.open);
            if (tk.high > 0) stAll.day_high = Number(tk.high);
            if (tk.low > 0) stAll.day_low = Number(tk.low);
            stAll.perf_daily = chp;
            if (tk.vol > 0) stAll.volume_today = Number(tk.vol);
        }
        const stWl = _stockBySymWl[upperSym];
        if (stWl && stWl !== stAll) {
            stWl.current_price = ltp;
            if (tk.prev_close > 0) stWl.prev_close = Number(tk.prev_close);
            if (tk.open > 0) stWl.day_open = Number(tk.open);
            if (tk.high > 0) stWl.day_high = Number(tk.high);
            if (tk.low > 0) stWl.day_low = Number(tk.low);
            stWl.perf_daily = chp;
            if (tk.vol > 0) stWl.volume_today = Number(tk.vol);
        }

        const hasRangeCol = false;
        if ((_wlMetricMode === 'chg' && _wlChgElBySym[upperSym]) || (hasRangeCol && _wlRangeElBySym[upperSym])) {
            _pendingWlTickBuf[upperSym] = tk;
        }
    }

    function handleTvkLiveTickPayload(payload) {
        if (!payload) return;
        if (payload.events) handleTvkSystemEvents(payload.events);

        // 0. Queue ALL visible watchlist row updates in O(1) and flush once per animation frame
        if (payload.ticks && typeof payload.ticks === 'object') {
            for (const tSym in payload.ticks) {
                updateWatchlistRowInPlace(tSym, payload.ticks[tSym]);
            }
            if (!_wlTickRafId && (_wlMetricMode === 'chg')) {
                _wlTickRafId = requestAnimationFrame(flushWlTickBuffer);
            }
        }

        if (!payload.ticks || !_currentSymbol) return;
        const tick = payload.ticks[_currentSymbol];
        if (!tick || !tick.ltp || tick.ltp <= 0) return;

        const ltp = Number(tick.ltp);
        const op = Number(tick.open) || (tick.prev_close ? Number(tick.prev_close) : ltp);
        const ch = Number(tick.ch || 0);
        const chp = Number(tick.chp || 0);

        // Sanity guard: allow up to 45% move on F&O / No-Band stocks (circuit_limit === 100 or unset)
        const poolStock = (window.allStocks || _watchlistStocks || []).find(s => s && s.symbol === _currentSymbol);
        const circLim = poolStock?.circuit_limit ?? _cachedEventsData?.current_band;
        const maxMoveFrac = (circLim === 100 || circLim == null) ? 0.45 : 0.22;
        const prevC = Number(tick.prev_close || 0);
        if (prevC > 0 && Math.abs(ltp - prevC) / prevC > maxMoveFrac) return;
        if (op > 0 && Math.abs(ltp - op) / op > maxMoveFrac) return;
        if (Math.abs(chp) > maxMoveFrac * 100) return;

        const isCandleGreen = ltp >= op;
        const candleColor = isCandleGreen ? '#10b981' : '#f43f5e';
        const isNetUp = ch >= 0;
        const netColor = isNetUp ? '#10b981' : '#f43f5e';
        const sign = isNetUp ? '+' : '';

        // 1. Instant header update with high-frequency live pulse animation
        const hdrPrice = document.getElementById('tvk-header-price');
        const hdrChange = document.getElementById('tvk-header-change');
        const legClose = document.getElementById('tvk-c');
        const legChg = document.getElementById('tvk-leg-chg');
        const liveDot = document.getElementById('tvk-live-dot');

        if (hdrPrice) {
            hdrPrice.textContent = `₹${fmtNum(ltp)}`;
            hdrPrice.classList.remove('tvk-pulse-up', 'tvk-pulse-down', 'tvk-pulse-neutral');
            if (ch > 0) hdrPrice.classList.add('tvk-pulse-up');
            else if (ch < 0) hdrPrice.classList.add('tvk-pulse-down');
            else hdrPrice.classList.add('tvk-pulse-neutral');
        }
        if (hdrChange) {
            hdrChange.textContent = `${sign}${fmtNum(ch)} (${sign}${chp.toFixed(2)}%)`;
            hdrChange.className = `tvk-live-change ${isNetUp ? 'positive' : 'negative'}`;
            hdrChange.style.color = netColor;
        }
        if (legClose) {
            legClose.textContent = fmtNum(ltp);
            legClose.style.color = candleColor;
        }
        if (legChg) {
            legChg.textContent = `${sign}${fmtNum(ch)} (${sign}${chp.toFixed(2)}%)`;
            legChg.style.color = netColor;
        }
        if (liveDot) {
            if (!liveDot.classList.contains('tick-pulse')) {
                liveDot.classList.add('tick-pulse');
            }
        }

        // 2. Instant candle & volume update (STRICT: only if bars belong to active focus symbol)
        if (_currentBars && _currentBars.length > 0 && _currentBarsSymbol === _currentSymbol) {
            applyLiveTickToActiveChart(tick);
            if (typeof _layoutMode !== 'undefined' && _layoutMode === '1x2' && typeof _splitCandleSeries !== 'undefined' && _splitCandleSeries && _splitBars && _splitBars.length > 0) {
                const nowEpochUtc = tick.ts ? Number(tick.ts) : (Date.now() / 1000);
                const bounds = typeof getNseCandleBounds === 'function' ? getNseCandleBounds(nowEpochUtc, _splitTimeframe) : null;
                if (bounds && bounds.isMarketOpen) {
                    let lastSplit = _splitBars[_splitBars.length - 1];
                    if (typeof lastSplit.time === 'number' && bounds.barTime > lastSplit.time) {
                        lastSplit = { time: bounds.barTime, open: ltp, high: ltp, low: ltp, close: ltp, volume: 0 };
                        _splitBars.push(lastSplit);
                    } else {
                        if (ltp > lastSplit.high) lastSplit.high = ltp;
                        if (ltp < lastSplit.low) lastSplit.low = ltp;
                        lastSplit.close = ltp;
                    }
                    if (tick.vol != null && Number(tick.vol) >= 0) {
                        let priorVol = 0;
                        const curDayKey = Math.floor(Number(lastSplit.time) / 86400);
                        for (let bi = _splitBars.length - 2; bi >= 0; bi--) {
                            if (Math.floor(Number(_splitBars[bi].time) / 86400) === curDayKey) {
                                priorVol += Number(_splitBars[bi].volume || 0);
                            } else break;
                        }
                        lastSplit.volume = Math.max(0, Number(tick.vol) - priorVol);
                    }
                    _splitCandleSeries.update({
                        time: lastSplit.time, open: lastSplit.open, high: lastSplit.high,
                        low: lastSplit.low, close: lastSplit.close
                    });
                    if (_splitVolumeSeries) {
                        _splitVolumeSeries.update({
                            time: lastSplit.time, value: lastSplit.volume,
                            color: lastSplit.close >= lastSplit.open ? '#089981' : '#f23645'
                        });
                    }
                }
            }
        }

        updateTvkCountdownTimer();
    }

    // Called on background cycle / batch updates to guarantee focus lock
    window.onTvkBatchCycleUpdate = function() {
        console.log('[TVK] Background cycle update: maintaining strict focus on', _currentSymbol);
        loadWatchlistPool();
        if (_currentSymbol) {
            window.currentChartSymbol = _currentSymbol;
            window._currentSymbol = _currentSymbol;
            if (typeof currentChartSymbol !== 'undefined') {
                currentChartSymbol = _currentSymbol;
            }
        }
    };

    function clearTvkChartSeriesData() {
        _currentBars = [];
        _currentBarsSymbol = '';
        window._tvkCurrentBars = [];
        try { if (_tvkCandleSeries) _tvkCandleSeries.setData([]); } catch (e) {}
        try { if (_tvkHlcBarSeries) _tvkHlcBarSeries.setData([]); } catch (e) {}
        try { if (_tvkVolumeSeries) _tvkVolumeSeries.setData([]); } catch (e) {}
        try { if (_tvkVolSmaSeries) _tvkVolSmaSeries.setData([]); } catch (e) {}
        const priceEl = document.getElementById('tvk-header-price');
        const chgEl = document.getElementById('tvk-header-change');
        if (priceEl) priceEl.textContent = '--';
        if (chgEl) chgEl.textContent = '--';
    }

    async function selectTvkStock(symbol) {
        if (!symbol) return;
        if (typeof window.exitTvkBarReplay === 'function') window.exitTvkBarReplay();
        if (typeof window.closeTvkRrTool === 'function') window.closeTvkRrTool();
        if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
        _cachedEventsData = { earnings: [], circuit_history: [], upcoming_circuit: null };

        if (_tvkSelectAbortCtrl) {
            try { _tvkSelectAbortCtrl.abort(); } catch (e) {}
        }
        _tvkSelectAbortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const abortSignal = _tvkSelectAbortCtrl ? _tvkSelectAbortCtrl.signal : undefined;
        clearTimeout(_tvkAuxTimer);
        clearTimeout(_tvkPrefetchTimer);

        _currentSymbol = symbol.toUpperCase().trim();
        _hasExplicitSymbolSelection = true;
        window._currentSymbol = _currentSymbol;
        window.currentChartSymbol = _currentSymbol;
        if (typeof currentChartSymbol !== 'undefined') {
            currentChartSymbol = _currentSymbol;
        }
        localStorage.setItem('tvk_active_symbol', _currentSymbol);
        if (!_tvkChart) return; // Defer chart data load until initTvKillerPage builds _tvkChart
        _currentBarsSymbol = ''; // Invalidate old symbol bars immediately to prevent race mutations
        const myGen = ++_renderGen;

        // Clear event lookup maps & drawings SVG immediately so symbols never leak ghosts during fast flip
        _activeEarningsMap = Object.create(null);
        _activeIpoMap = Object.create(null);
        _tvkDrawings = [];
        _selectedDrawingId = null;
        _drawingInProgress = null;
        const _svgReset = document.getElementById('tvk-drawings-svg');
        if (_svgReset) _svgReset.innerHTML = '';
        try {
            const rows = Array.from(document.querySelectorAll('#tvk-wl-list .tvk-wl-row[data-symbol]'));
            const curIdx = rows.findIndex(r => r.dataset.symbol === _currentSymbol);
            const cntEl = document.getElementById('tvk-wl-count');
            if (cntEl && curIdx >= 0 && rows.length > 0) {
                cntEl.textContent = `${curIdx + 1} / ${rows.length}`;
            }
        } catch (e) {}

        let preservedCamera = null;
        if (_tvkChart && _currentBars.length > 0 && _lastRenderedTimeframe === _currentTimeframe && !_explicitLookbackRequested) {
            const visRange = _tvkChart.timeScale().getVisibleLogicalRange();
            if (visRange && visRange.to > visRange.from) {
                preservedCamera = {
                    spanBars: Math.max(20, visRange.to - visRange.from),
                    rightOffset: Math.max(4, visRange.to - _currentBars.length)
                };
            }
        }

        // Highlight active row in Right Watchlist
        document.querySelectorAll('.tvk-wl-row').forEach(row => {
            row.classList.toggle('active', row.dataset.symbol === _currentSymbol);
        });

        const symHeader = document.getElementById('tvk-header-symbol');
        const symLeg = document.getElementById('tvk-leg-sym');
        if (symHeader) symHeader.textContent = _currentSymbol;
        if (symLeg) symLeg.textContent = _currentSymbol;

        const starBtn = document.getElementById('tvk-header-star');
        if (starBtn) {
            const isBookmarked = (typeof isStockBookmarked === 'function' && isStockBookmarked(_currentSymbol)) ||
                (window.bookmarks && window.bookmarks[_currentSymbol]) ||
                (typeof _symbolTags !== 'undefined' && _symbolTags[_currentSymbol]);
            starBtn.textContent = isBookmarked ? '★' : '☆';
            starBtn.style.color = isBookmarked ? '#fbbf24' : '#64748b';
            starBtn.classList.toggle('bookmarked', !!isBookmarked);
        }

        updateExchangeBadge();

        try {
            const isIntraday = getIntervalSeconds(_currentTimeframe) > 0;
            const tfToInterval = {
                '1m': '1m',
                '3m': '3m',
                '5m': '5m',
                '15m': '15m',
                '30m': '30m',
                '1h': '1h',
                '60m': '1h',
                '75m': '75m',
                '125m': '125m',
                '1D': '1d',
                '1W': '1w',
                '1M': '1mo'
            };
            const tfSnapFetch = _currentTimeframe;
            const symSnapFetch = _currentSymbol;
            const intervalParam = tfToInterval[tfSnapFetch] || (tfSnapFetch.toLowerCase());

            let rawBars = getCachedChartBars(symSnapFetch, tfSnapFetch);
            let jsonInterval = intervalParam;
            if (!rawBars && tfSnapFetch === '1W') {
                const cachedDaily = getCachedChartBars(symSnapFetch, '1D');
                if (Array.isArray(cachedDaily) && cachedDaily.length >= 2) {
                    rawBars = cachedDaily;
                    jsonInterval = '1d';
                }
            }

            if (!rawBars) {
                const res = await fetch(
                    `${API_BASE}/chart_data/${encodeURIComponent(symSnapFetch)}?interval=${intervalParam}&source=unified`,
                    abortSignal ? { signal: abortSignal } : undefined
                );
                if (myGen !== _renderGen || _currentSymbol !== symSnapFetch || _currentTimeframe !== tfSnapFetch) return;
                if (!res.ok) {
                    clearTvkChartSeriesData();
                    showTvkToast(`Could not load ${symSnapFetch} (${tfSnapFetch}) data`);
                    return;
                }

                const json = await res.json();
                if (myGen !== _renderGen || _currentSymbol !== symSnapFetch || _currentTimeframe !== tfSnapFetch) return;
                rawBars = (json && Array.isArray(json.data)) ? json.data : [];
                jsonInterval = json.interval || intervalParam;
                if (rawBars.length > 0) {
                    if (!json.interval || json.interval === intervalParam) {
                        setCachedChartBars(symSnapFetch, tfSnapFetch, rawBars);
                    }
                } else {
                    clearTvkChartSeriesData();
                    showTvkToast(`No ${tfSnapFetch} bars available for ${symSnapFetch}`);
                    return;
                }
            }

            let validBars = (rawBars || []).filter(d =>
                d && (d.time || d.date) &&
                d.open != null && !isNaN(d.open) &&
                d.high != null && !isNaN(d.high) &&
                d.low != null && !isNaN(d.low) &&
                d.close != null && !isNaN(d.close)
            ).map(d => {
                let t = d.time || d.date;
                if (isIntraday) {
                    if (typeof t === 'string') {
                        t = Math.floor(new Date(t).getTime() / 1000);
                    } else if (typeof t === 'number' && t > 1e11) {
                        t = Math.floor(t / 1000);
                    }
                } else if (typeof t === 'string') {
                    t = t.substring(0, 10);
                }
                return {
                    time: t,
                    open: Number(d.open),
                    high: Number(d.high),
                    low: Number(d.low),
                    close: Number(d.close),
                    volume: Number(d.volume || 0)
                };
            });

            // Strict ascending sort + deduplication so LightweightCharts setData() never throws on out-of-order bars
            validBars.sort((a, b) => isIntraday ? (Number(a.time) - Number(b.time)) : String(a.time).localeCompare(String(b.time)));
            const seenBarTimes = new Set();
            validBars = validBars.filter(b => {
                const k = String(b.time);
                if (seenBarTimes.has(k)) return false;
                seenBarTimes.add(k);
                return true;
            });

            // Local fallback aggregation for 1W and 1M (both when server returned daily bars OR if cache held daily bars)
            const hasSubPeriodDuplicates = (barsList, mode) => {
                if (!Array.isArray(barsList) || barsList.length < 2) return false;
                const seenP = new Set();
                const lim = Math.min(barsList.length, 30);
                for (let i = barsList.length - lim; i < barsList.length; i++) {
                    const ds = String(barsList[i]?.time || '').substring(0, 10);
                    if (ds.length < 10) continue;
                    let key = ds.substring(0, 7);
                    if (mode === 'W') {
                        const p = ds.split('-');
                        if (p.length !== 3) continue;
                        const dt = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
                        const day = dt.getUTCDay();
                        dt.setUTCDate(dt.getUTCDate() - day + (day === 0 ? -6 : 1));
                        key = dt.toISOString().substring(0, 10);
                    }
                    if (seenP.has(key)) return true;
                    seenP.add(key);
                }
                return false;
            };
            if (!isIntraday && _currentTimeframe === '1W' && validBars.length >= 2 && typeof validBars[0].time === 'string' && (jsonInterval === '1d' || !jsonInterval || hasSubPeriodDuplicates(validBars, 'W'))) {
                validBars = aggregateBarsWeekly(validBars);
            } else if (!isIntraday && _currentTimeframe === '1M' && validBars.length >= 2 && typeof validBars[0].time === 'string' && (jsonInterval === '1d' || !jsonInterval || hasSubPeriodDuplicates(validBars, 'M'))) {
                validBars = aggregateBarsMonthly(validBars);
            }

            if (_currentTimeframe === '1W' || _currentTimeframe === '1M') {
                const lastAggVol = Number(validBars[validBars.length - 1]?.volume || 0);
                const todayStr = getTodayIstDateStr();
                const dailyTodayBar = (rawBars || []).find(d => String(d.time || d.date || '').substring(0, 10) === todayStr);
                const todayVol = dailyTodayBar ? Number(dailyTodayBar.volume || 0) : 0;
                _basePriorPeriodVolume = Math.max(0, lastAggVol - todayVol);
            } else {
                _basePriorPeriodVolume = 0;
            }

            if (myGen !== _renderGen) return;
            if (!validBars.length) {
                clearTvkChartSeriesData();
                return;
            }
            _currentBars = validBars;
            _currentBarsSymbol = _currentSymbol;
            window._tvkCurrentBars = validBars;

            // Rebuild single crosshair lookup maps for the active symbol
            rebuildCrosshairLookupMaps(validBars);

            // Configure timeScale options for intraday vs daily
            if (_tvkChart) {
                _tvkChart.timeScale().applyOptions({
                    timeVisible: isIntraday,
                    secondsVisible: false
                });
            }

            // Force autoscale & compression margins on right price scale
            applyCompressionToChart();

            let displayBars = validBars;
            let tvkPrep = null;
            if (typeof window.prepareChartBarsWithFutureLockins === 'function' && !isIntraday && (_currentTimeframe === '1D' || !_currentTimeframe)) {
                const pool = window.allStocks || _watchlistStocks || [];
                const stockObj = pool.find(s => s.symbol === _currentSymbol) || (window._iposData || []).find(s => s.symbol === _currentSymbol);
                const ldStr = stockObj?.listing_date || _cachedEventsData?.listing_date;
                if (ldStr) {
                    tvkPrep = window.prepareChartBarsWithFutureLockins(validBars, ldStr, _currentSymbol, false, true);
                    if (tvkPrep && tvkPrep.candles && tvkPrep.candles.length > 0) {
                        displayBars = tvkPrep.candles;
                    }
                }
            }

            // Guarantee strictly ascending unique timestamps after optional future lock-in spacers
            if (displayBars !== validBars) {
                displayBars.sort((a, b) => isIntraday ? (Number(a.time) - Number(b.time)) : String(a.time).localeCompare(String(b.time)));
                const seenDisp = new Set();
                displayBars = displayBars.filter(b => {
                    const k = String(b.time);
                    if (seenDisp.has(k)) return false;
                    seenDisp.add(k);
                    return true;
                });
            }

            if (_tvkCandleSeries) {
                _tvkCandleSeries.priceScale().applyOptions({
                    autoScale: true,
                    scaleMargins: COMPRESSION_MAP[_currentCompression] || COMPRESSION_MAP.high
                });
                _tvkCandleSeries.setData(displayBars);
            }
            if (_tvkHlcBarSeries) {
                _tvkHlcBarSeries.priceScale().applyOptions({
                    autoScale: true,
                    scaleMargins: COMPRESSION_MAP[_currentCompression] || COMPRESSION_MAP.high
                });
                _tvkHlcBarSeries.setData(displayBars);
            }
            try { applyChartThemeSettings(); } catch (e) {}
            try { applyCompressionToChart(); } catch (e) {}

            // 5. Set lookback framing immediately so chart is crisp on the very same paint frame
            try {
                if (preservedCamera && _tvkChart) {
                    _tvkChart.timeScale().applyOptions({ rightOffset: Math.round(preservedCamera.rightOffset) });
                    _tvkChart.timeScale().setVisibleLogicalRange({
                        from: validBars.length - (preservedCamera.spanBars - preservedCamera.rightOffset),
                        to: validBars.length + preservedCamera.rightOffset
                    });
                } else {
                    setTvkLookback(_currentLookback);
                }
            } catch (e) {}
            _lastRenderedTimeframe = _currentTimeframe;
            _explicitLookbackRequested = false;

            // 2. Compute & Set Verified Volume Histogram
            try { applyVolumeIndicatorToChart(validBars); } catch (e) {}

            // 3. Update EMAs
            try { window.updateTvkScripts(); } catch (e) {}

            // 4. Update Header & Legend
            try {
                const lastBar = validBars[validBars.length - 1];
                const prevBar = validBars.length > 1 ? validBars[validBars.length - 2] : lastBar;
                updateHeaderAndLegend(lastBar, prevBar);
                updateVolumeHudPills(validBars);
            } catch (e) {}
            try { updateTopRightHud(validBars, _currentSymbol); } catch (e) {}
            if (_compareSymbol) { try { mountTvkCompareOverlay(_compareSymbol); } catch (e) {} }
            try { window.refreshTvkPriceMarkers(); } catch (e) {}
            applyCompressionToChart();

            // 6. Low-latency adjacent symbol prefetch (debounced so rapid scrolling never clogs HTTP sockets)
            _tvkPrefetchTimer = setTimeout(() => {
                if (myGen === _renderGen) prefetchAdjacentWatchlistSymbols();
            }, 120);

            // 7. Load Auxiliary Metadata slightly debounced (55ms) so rapid keyboard scrolling cancels skipped stocks cleanly
            const symSnap = _currentSymbol;
            _tvkAuxTimer = setTimeout(() => {
                if (myGen !== _renderGen || _currentSymbol !== symSnap) return;

                const auxPromises = [];
                if (!isIntraday) {
                    auxPromises.push(loadTvkFundamentals(symSnap, myGen, abortSignal));
                    auxPromises.push(loadTvkCatalystsForSymbol(symSnap, myGen, abortSignal));
                } else {
                    const track = document.getElementById('tvk-catalyst-track');
                    if (track) track.innerHTML = '';
                }

                auxPromises.push(
                    loadTvkAlertLinesForSymbol(symSnap, myGen, abortSignal).then(() => {
                        if (myGen === _renderGen && _layoutMode === '1x2' && typeof syncDailyAlertsToSplitPane === 'function') {
                            syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
                        }
                    })
                );

                if (typeof loadTvkDrawingsForSymbol === 'function') {
                    auxPromises.push(
                        loadTvkDrawingsForSymbol(symSnap, myGen, abortSignal).then(() => {
                            if (myGen === _renderGen && typeof renderTvkDrawings === 'function') {
                                renderTvkDrawings();
                            }
                        })
                    );
                }

                if (typeof _layoutMode !== 'undefined' && _layoutMode === '1x2' && typeof loadTvkSplitPane === 'function') {
                    auxPromises.push(loadTvkSplitPane(symSnap, _splitTimeframe, myGen));
                }

                if (typeof _rsLineEnabled !== 'undefined' && _rsLineEnabled && typeof window.toggleTvkRsLine === 'function') {
                    window.toggleTvkRsLine(true);
                }




                Promise.allSettled(auxPromises);
            }, 55);

        } catch (err) {
            if (err && err.name === 'AbortError') return;
            console.error('[TV-Killer] Error loading stock:', err);
        }
    }
    window.selectTvkStock = selectTvkStock;
    window.selectProChartStock = selectTvkStock;
    window.selectTvStock = selectTvkStock;
    window.loadProChartStock = selectTvkStock;
    window.loadProChart = selectTvkStock;

    function applyVolumeIndicatorToChart(bars) {
        if (!_tvkVolumeSeries || !bars.length) return;

        // Ensure volume_scale autoScale is always enabled with top margin to prevent overlapping
        if (_tvkVolumeSeries && typeof _tvkVolumeSeries.priceScale === 'function') {
            _tvkVolumeSeries.priceScale().applyOptions({
                autoScale: true,
                scaleMargins: {
                    top: 0.86,
                    bottom: 0.0
                }
            });
        }
        if (_tvkChart && typeof _tvkChart.priceScale === 'function') {
            _tvkChart.priceScale('volume_scale').applyOptions({
                autoScale: true,
                scaleMargins: {
                    top: 0.86,
                    bottom: 0.0
                }
            });
        }

        const indicatorOut = _customVolumeIndicatorFn
            ? _customVolumeIndicatorFn(bars)
            : verifiedVolumeIndicator(bars);

        if (indicatorOut.histogramData) {
            _tvkVolumeSeries.setData(indicatorOut.histogramData);
        }
        if (indicatorOut.smaData && _tvkVolSmaSeries) {
            _tvkVolSmaSeries.setData(indicatorOut.smaData);
        }
        if (indicatorOut.markers) {
            setSeriesMarkersSafe(_tvkVolumeSeries, indicatorOut.markers);
        }
    }

    function updateVolumeHudPills(bars) {
        if (!bars || bars.length < 2) return;
        const n = bars.length;
        const last = bars[n - 1];
        const lookback = Math.min(20, n - 1);

        let sumVol = 0;
        let sumTurnover = 0;
        let upVol = 0;
        let downVol = 0;

        for (let i = n - lookback; i < n; i++) {
            const b = bars[i];
            const v = Number(b.volume || 0);
            sumVol += v;
            sumTurnover += v * Number(b.close || 0);
            const prevClose = i > 0 ? Number(bars[i - 1].close || 0) : Number(b.open || 0);
            const isCloseUp = prevClose > 0 ? Number(b.close) >= prevClose : Number(b.close) >= Number(b.open);
            if (isCloseUp) {
                upVol += v;
            } else {
                downVol += v;
            }
        }

        const avgVol20 = sumVol / lookback;
        const avgTurnoverCr = (sumTurnover / lookback) / 1e7;
        const rvolPct = avgVol20 > 0 ? Math.round((last.volume / avgVol20) * 100) : 0;
        const udRatio = downVol > 0 ? (upVol / downVol) : (upVol > 0 ? 9.9 : 1.0);

        const now = new Date();
        const istMinutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
        const marketOpenMin = 9 * 60 + 15;
        const marketCloseMin = 15 * 60 + 30;
        let elapsedFraction = 1.0;
        const isToday = toBarKey(last.time) === getTodayIstDateStr();
        if (isToday && istMinutes > marketOpenMin && istMinutes < marketCloseMin) {
            elapsedFraction = Math.max(0.05, (istMinutes - marketOpenMin) / 375);
        }
        const projRvol = avgVol20 > 0 ? ((last.volume / elapsedFraction) / avgVol20) : 0;

        let todayVolCr = null;
        if (_currentTimeframe === '1D') {
            todayVolCr = (Number(last.volume || 0) * Number(last.close || 0)) / 1e7;
            _dailyMetricsCache[_currentSymbol] = { ...(_dailyMetricsCache[_currentSymbol] || {}), todayVolCr };
        } else {
            todayVolCr = _dailyMetricsCache[_currentSymbol]?.todayVolCr ?? ((Number(last.volume || 0) * Number(last.close || 0)) / 1e7);
        }
        const elTodayVol = document.getElementById('tvk-pill-todayvol');
        if (elTodayVol) {
            elTodayVol.textContent = `Today Vol: ₹${todayVolCr.toFixed(1)} Cr`;
            elTodayVol.className = `tvk-hud-pill ${todayVolCr >= 10 ? 'pill-green' : 'pill-red'}`;
        }

        const elRvol = document.getElementById('tvk-pill-rvol');
        const elUd = document.getElementById('tvk-pill-udvol');

        if (elRvol) {
            elRvol.textContent = `RVol: ${rvolPct}%`;
            elRvol.className = `tvk-hud-pill ${rvolPct >= 100 ? 'pill-green' : 'pill-red'}`;
        }
        if (elUd) {
            elUd.textContent = `U/D Vol: ${udRatio.toFixed(1)}`;
            elUd.className = `tvk-hud-pill ${udRatio >= 1.2 ? 'pill-green' : 'pill-red'}`;
        }

        const volCurEl = document.getElementById('tvk-vol-cur');
        const volSmaEl = document.getElementById('tvk-vol-sma');
        if (volCurEl) volCurEl.textContent = fmtCompactVol(last.volume);
        if (volSmaEl) volSmaEl.textContent = fmtCompactVol(avgVol20);
    }

    function updateHeaderAndLegend(bar, prevBar, isCrosshair = false) {
        if (!bar) return;
        const prevClose = prevBar ? Number(prevBar.close) : Number(bar.open);
        const diff = Number(bar.close) - prevClose;
        const pct = prevClose > 0 ? (diff / prevClose) * 100 : 0;
        const isCandleGreen = Number(bar.close) >= Number(bar.open);
        const candleColor = isCandleGreen ? '#10b981' : '#f43f5e';
        const isNetUp = diff >= 0;
        const netColor = isNetUp ? '#10b981' : '#f43f5e';
        const sign = isNetUp ? '+' : '';

        const priceEl = document.getElementById('tvk-header-price');
        const chgEl = document.getElementById('tvk-header-change');
        if (priceEl) priceEl.textContent = `₹${fmtNum(bar.close)}`;
        if (chgEl) {
            chgEl.textContent = `${sign}${diff.toFixed(2)} (${sign}${pct.toFixed(2)}%)`;
            chgEl.className = `tvk-live-change ${isNetUp ? 'positive' : 'negative'}`;
            chgEl.style.color = netColor;
        }

        const elO = document.getElementById('tvk-o');
        const elH = document.getElementById('tvk-h');
        const elL = document.getElementById('tvk-l');
        const elC = document.getElementById('tvk-c');
        const elChg = document.getElementById('tvk-leg-chg');

        if (elO) { elO.textContent = fmtNum(bar.open); elO.style.color = candleColor; }
        if (elH) { elH.textContent = fmtNum(bar.high); elH.style.color = candleColor; }
        if (elL) { elL.textContent = fmtNum(bar.low); elL.style.color = candleColor; }
        if (elC) { elC.textContent = fmtNum(bar.close); elC.style.color = candleColor; }
        if (elChg) {
            elChg.textContent = '';
            elChg.style.display = 'none';
        }

        if (!isCrosshair) {
            updateExchangeBadge();
            const meta = _watchlistStocks.find(s => s.symbol === _currentSymbol);
            const badgesEl = document.getElementById('tvk-leg-scans-badges');
            const circuitEl = document.getElementById('tvk-leg-circuit');
            if (badgesEl) {
                badgesEl.innerHTML = ''; // Clear unused legend badges
            }
            if (meta && circuitEl && typeof window.getCircuitDot === 'function') {
                circuitEl.innerHTML = window.getCircuitDot(meta.circuit_limit);
            }
        }
    }

    function updateExchangeBadge() {
        const meta = (_watchlistStocks && _watchlistStocks.find(s => s.symbol === _currentSymbol)) ||
                     (window.allStocks && window.allStocks.find(s => s.symbol === _currentSymbol));
        const isBse = (meta && meta.exchange === 'BSE') || _currentSymbol.endsWith('.BO');
        const headerExch = document.getElementById('tvk-header-exchange');
        const legExch = document.getElementById('tvk-leg-exch');
        if (headerExch) {
            if (isBse) {
                headerExch.textContent = 'BSE';
                headerExch.style.display = 'inline-block';
            } else {
                headerExch.textContent = '';
                headerExch.style.display = 'none';
            }
        }
        if (legExch) {
            if (isBse) {
                legExch.textContent = 'BSE';
                legExch.style.display = 'inline-block';
            } else {
                legExch.textContent = '';
                legExch.style.display = 'none';
            }
        }
    }



    const PEER_PREFIX_STRIP = /^(BANK|HC|PHARMA|TEX|DEF|IND|AUTO_ANC|FMCG|HOSP|FIN|RE|CAPMKT|EMS|IT|B2B|LOG|NBFC|JEW|RET|FOOD|BLDG|PKG|SVC|COMM|STEEL|OG|MAT|APP|ALC|CHEM|MED|TD|TECH|AGRI|DUR|ENV|EPC|RAIL|MET|UTIL|SOLAR)_/;
    const ACRONYM_TOKENS = new Set(['PSU', 'US', 'CDMO', 'CRAMS', 'EV', 'HVDC', 'PVC', 'CPVC', 'TMT', 'PEB', 'PCB', 'ERD', 'QSR', 'CGD', 'AMC', 'B2B', 'B2C', 'EHV', '3PL', 'EPC', 'FMEG', 'HVAC', 'OEM', 'IPP', 'VFX', 'API']);



    // Shared peer list builder sorted strictly by distance from 52W High (closest to 52WH first) + 5D Flow %

    // =========================================================================
    // TOP 10 PARENT INDUSTRY PEERS (51 GROUPS) & MICRO-NICHE PEERS (126 GROUPS)
    // =========================================================================
    let _alphaPeersGen = 0;




    let _nichePeersGen = 0;


    // Close peers dropdowns & watchlist columns popover when clicking outside
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('tvk-niche-peers-dropdown');
        const wrapper = document.getElementById('tvk-chart-meta-niche-wrapper');
        if (dropdown && dropdown.style.display !== 'none') {
            if (!wrapper || !wrapper.contains(e.target)) {
                dropdown.style.display = 'none';
                const btn = document.getElementById('tvk-chart-meta-niche');
                if (btn) btn.classList.remove('expanded');
            }
        }
        const alphaDd = document.getElementById('tvk-alpha-peers-dropdown');
        const alphaWrap = document.getElementById('tvk-chart-meta-alpha-wrapper');
        if (alphaDd && alphaDd.style.display !== 'none') {
            if (!alphaWrap || !alphaWrap.contains(e.target)) {
                alphaDd.style.display = 'none';
                const btn = document.getElementById('tvk-chart-meta-alpha');
                if (btn) btn.classList.remove('expanded');
            }
        }
        const colsPop = document.getElementById('tvk-wl-cols-popover');
        const colsWrap = document.getElementById('tvk-wl-cols-wrap');
        if (colsPop && colsPop.style.display !== 'none') {
            if (!colsWrap || !colsWrap.contains(e.target)) {
                colsPop.style.display = 'none';
            }
        }
    });


    let _compareSeries = null;
    let _compareSymbol = null;

    window.openTvkComparePrompt = async function () {
        const target = await openTvkInlinePrompt('Compare Overlay Symbol (e.g. NIFTY 50, MIDCAP, TARIL — blank to clear):', _compareSymbol || 'NIFTY 50', 1);
        if (target === null) return;
        const clean = target.trim().toUpperCase();
        if (!clean) {
            if (_compareSeries) { try { _tvkChart.removeSeries(_compareSeries); } catch (e) {} _compareSeries = null; }
            _compareSymbol = null;
            if (_tvkChart && typeof _tvkChart.priceScale === 'function') {
                _tvkChart.priceScale('right').applyOptions({
                    mode: _isLogScale ? LightweightCharts.PriceScaleMode.Logarithmic : LightweightCharts.PriceScaleMode.Normal
                });
            }
            showTvkToast('Cleared Compare Overlay');
            return;
        }
        await mountTvkCompareOverlay(clean);
    };

    async function mountTvkCompareOverlay(sym) {
        if (!_tvkChart) return;
        if (getIntervalSeconds(_currentTimeframe) > 0) {
            if (_compareSeries) {
                try { _tvkChart.removeSeries(_compareSeries); } catch (e) {}
                _compareSeries = null;
            }
            return;
        }
        const symSnap = _currentSymbol;
        const genSnap = _renderGen;
        try {
            const res = await fetch(`/api/chart_compare/${encodeURIComponent(sym)}`);
            if (!res.ok || genSnap !== _renderGen || symSnap !== _currentSymbol) return;
            const json = await res.json();
            if (genSnap !== _renderGen || symSnap !== _currentSymbol) return;
            if (!Array.isArray(json.data) || !json.data.length) {
                showTvkToast(`No daily data found for ${sym}`);
                return;
            }
            if (_compareSeries) { try { _tvkChart.removeSeries(_compareSeries); } catch (e) {} }
            const addS = (type, opts) => typeof window.addSeriesCompat === 'function'
                ? window.addSeriesCompat(_tvkChart, type, opts)
                : _tvkChart['add' + type + 'Series'](opts);

            _compareSymbol = sym;
            _compareSeries = addS('Line', {
                color: '#f472b6',
                lineWidth: 1.6,
                priceLineVisible: false,
                lastValueVisible: true,
                title: sym
            });
            _compareSeries.setData(json.data);
            if (typeof _tvkChart.priceScale === 'function') {
                _tvkChart.priceScale('right').applyOptions({ mode: LightweightCharts.PriceScaleMode.Percentage });
            }
            showTvkToast(`Overlay Active: ${sym} (% Scale)`);
        } catch (err) {
            console.warn('[TV-Killer] Compare overlay error:', err);
        }
    }



    function updateTopRightHud(bars, symbol) {
        const ageEl = document.getElementById('tvk-val-age');
        if (!bars || !bars.length || !ageEl) {
            if (ageEl) ageEl.textContent = '-- Yrs';
            return;
        }
        const pool = window.allStocks || _watchlistStocks || [];
        const st = pool.find(s => s.symbol === symbol);
        let listingDateStr = st?.listing_date || _cachedEventsData?.listing_date || null;
        let listedYear = null;
        if (listingDateStr) {
            const match = String(listingDateStr).match(/^(\d{4})/);
            if (match) listedYear = parseInt(match[1], 10);
        } else if (st?.listed_year) {
            listedYear = parseInt(st.listed_year, 10);
        } else if (_cachedEventsData?.listed_year) {
            listedYear = parseInt(_cachedEventsData.listed_year, 10);
        }
        if (!listedYear && bars.length > 0) {
            const firstTime = bars[0].time || bars[0].date;
            const match = String(firstTime).match(/^(\d{4})/);
            if (match) listedYear = parseInt(match[1], 10);
        }
        if (listedYear && listedYear > 1950) {
            const years = new Date().getFullYear() - listedYear;
            ageEl.textContent = years <= 0 ? '< 1 Yr' : `${years} Yrs`;
        } else {
            ageEl.textContent = '-- Yrs';
        }
    }

    const HUD_VIS_DEFAULTS = { band: true, age: true };
    let _hudVisibility = { ...HUD_VIS_DEFAULTS };
    function applyTvkHudVisibility() {
        const elMap = { band: document.getElementById('tvk-circuit-header-strip'), age: document.getElementById('tvk-badge-age') };
        Object.keys(HUD_VIS_DEFAULTS).forEach(k => {
            if (elMap[k]) elMap[k].classList.toggle('tvk-hud-hidden', _hudVisibility[k] === false);
        });
    }

    window.toggleTvkHudBadge = function (key, visible) {
        if (!key || !(key in HUD_VIS_DEFAULTS)) return;
        _hudVisibility[key] = !!visible;
        try { localStorage.setItem('tvk_hud_vis_v1', JSON.stringify(_hudVisibility)); } catch (e) {}
        applyTvkHudVisibility();
    };

    function toBarKey(t) {
        if (!t) return '';
        if (typeof t === 'string') return t.substring(0, 10);
        if (typeof t === 'object' && t.year) {
            return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
        }
        return String(t);
    }



    // =========================================================================
    // 9. WATCHLIST DATA & RENDERING
    // =========================================================================

    async function loadWatchlistPool() {
        try {
            let rawList = [];
            if (window.allStocks && Array.isArray(window.allStocks) && window.allStocks.length > 0) {
                rawList = [...window.allStocks];
            } else {
                const res = await fetch(`${API_BASE}/stocks`);
                const data = await res.json();
                rawList = Array.isArray(data) ? data : (data.stocks || []);
            }
            const seenSyms = new Set();
            _watchlistStocks = rawList.filter(s => {
                const u = String(s?.symbol || '').toUpperCase().trim();
                if (!u || seenSyms.has(u)) return false;
                seenSyms.add(u);
                return true;
            });
            rebuildStockIndexMaps();
            applyWatchlistFilterAndRender();
        } catch (e) {
            console.error('[TV-Killer] Failed to load watchlist pool:', e);
        }
    }

    let _suppressRowClickUntil = 0;
    let _wlPointerDragInit = false;
    let _collapsedWlSections = {};
    try {
        _collapsedWlSections = JSON.parse(localStorage.getItem('tvk_wl_collapsed_sections_v1') || '{}') || {};
    } catch (e) { _collapsedWlSections = {}; }

    function cleanBulkTokenToSymbol(rawTok) {
        let s = String(rawTok || '').trim();
        // Strip wrapping quotes, brackets, or trailing punctuation
        s = s.replace(/^["'\[\(\s]+|["'\]\)\s]+$/g, '').trim();
        if (!s || s.startsWith('###')) return '';
        s = s.toUpperCase()
            .replace(/^(NSE|BSE)\s*:\s*/i, '')
            .replace(/-(EQ|BE|SM|BZ|BL)$/i, '')
            .trim();
        return /^[A-Z0-9&._-]{1,24}$/.test(s) ? s : '';
    }

    function persistTagListOrders() {
        try { localStorage.setItem('tvk_tag_orders_v1', JSON.stringify(_tagListOrders)); } catch (e) {}
        syncTvkStateToBackend({ symbol_tags: _symbolTags, tag_orders: _tagListOrders });
    }

    function getSyncedTagOrderList(color) {
        const tagColor = String(color || '').toLowerCase();
        if (!tagColor || !TAG_COLORS[tagColor]) return [];
        const taggedSet = new Set(
            Object.entries(_symbolTags || {})
                .filter(([, c]) => c === tagColor)
                .map(([sym]) => String(sym).toUpperCase().trim())
                .filter(Boolean)
        );
        const rawArr = Array.isArray(_tagListOrders[tagColor]) ? _tagListOrders[tagColor] : [];
        const next = [];
        const seen = new Set();
        rawArr.forEach(item => {
            const s = String(item || '').trim();
            if (!s) return;
            if (s.startsWith('###')) {
                next.push(s);
            } else {
                const up = s.toUpperCase();
                if (taggedSet.has(up) && !seen.has(up)) {
                    seen.add(up);
                    next.push(up);
                }
            }
        });
        taggedSet.forEach(sym => {
            if (!seen.has(sym)) {
                seen.add(sym);
                next.push(sym);
            }
        });
        _tagListOrders[tagColor] = next;
        return next;
    }

    function isFlaggedTagWatchlist() {
        return Boolean(_activeWatchlistName && _activeWatchlistName.startsWith('tag:') && TAG_COLORS[_activeWatchlistName.replace('tag:', '')]);
    }

    function isCustomEditableWatchlist() {
        return Boolean(
            _activeWatchlistName
            && _activeWatchlistName !== 'All Watchlist'
            && !_activeWatchlistName.startsWith('scan:')
            && !_activeWatchlistName.startsWith('tag:')
        );
    }

    function isEditableOrderWatchlist() {
        return isCustomEditableWatchlist() || isFlaggedTagWatchlist();
    }

    function getActiveEditableListArray() {
        if (isCustomEditableWatchlist()) {
            return _watchlistsMap[_activeWatchlistName] || (_watchlistsMap[_activeWatchlistName] = []);
        }
        if (isFlaggedTagWatchlist()) {
            const color = _activeWatchlistName.replace('tag:', '');
            return getSyncedTagOrderList(color);
        }
        return null;
    }

    function setActiveEditableListArray(arr) {
        if (isCustomEditableWatchlist()) {
            _watchlistsMap[_activeWatchlistName] = arr;
            persistWatchlistsMap();
        } else if (isFlaggedTagWatchlist()) {
            const color = _activeWatchlistName.replace('tag:', '');
            _tagListOrders[color] = arr;
            persistTagListOrders();
        }
    }

    function saveActiveEditableList() {
        if (isCustomEditableWatchlist()) persistWatchlistsMap();
        else if (isFlaggedTagWatchlist()) persistTagListOrders();
    }


    window.createTvkWlSectionPrompt = async function () {
        if (!isEditableOrderWatchlist()) {
            showTvkToast('Select a custom or color-flagged watchlist first to add sections', 2200);
            return;
        }
        const name = await openTvkInlinePrompt('New Section Name:', '', 1);
        if (!name || !name.trim()) return;
        const cleanSec = name.trim().replace(/^#+\s*/, '');
        if (!cleanSec) return;
        const arr = getActiveEditableListArray();
        arr.unshift(`### ${cleanSec}`);
        setActiveEditableListArray(arr);
        applyWatchlistFilterAndRender();
        showTvkToast(`Added section "${cleanSec}"`);
    };

    window.renameTvkWlSectionPrompt = async function (headerIdx, ev) {
        if (ev) ev.stopPropagation();
        if (!isEditableOrderWatchlist()) return;
        const arr = getActiveEditableListArray();
        if (!Array.isArray(arr) || headerIdx < 0 || headerIdx >= arr.length) return;
        const raw = String(arr[headerIdx] || '');
        if (!raw.startsWith('###')) return;
        const oldTitle = raw.replace(/^###\s*/, '').trim();
        const newName = await openTvkInlinePrompt('Rename Section:', oldTitle, 1);
        if (!newName || !newName.trim()) return;
        const cleanTitle = newName.trim().replace(/^#+\s*/, '');
        if (!cleanTitle || cleanTitle === oldTitle) return;
        arr[headerIdx] = `### ${cleanTitle}`;
        const oldKey = `${_activeWatchlistName}::${oldTitle}`;
        const newKey = `${_activeWatchlistName}::${cleanTitle}`;
        if (_collapsedWlSections[oldKey]) {
            _collapsedWlSections[newKey] = true;
            delete _collapsedWlSections[oldKey];
            localStorage.setItem('tvk_wl_collapsed_sections_v1', JSON.stringify(_collapsedWlSections));
        }
        saveActiveEditableList();
        applyWatchlistFilterAndRender();
        showTvkToast(`Renamed section to "${cleanTitle}"`);
    };

    window.deleteTvkWlSectionPrompt = function (headerIdx, ev) {
        if (ev) ev.stopPropagation();
        if (!isEditableOrderWatchlist()) return;
        const arr = getActiveEditableListArray();
        if (!Array.isArray(arr) || headerIdx < 0 || headerIdx >= arr.length) return;
        const raw = String(arr[headerIdx] || '');
        if (!raw.startsWith('###')) return;
        const title = raw.replace(/^###\s*/, '').trim();
        // Remove only the section header, safely preserving all tickers under it
        arr.splice(headerIdx, 1);
        delete _collapsedWlSections[`${_activeWatchlistName}::${title}`];
        localStorage.setItem('tvk_wl_collapsed_sections_v1', JSON.stringify(_collapsedWlSections));
        saveActiveEditableList();
        applyWatchlistFilterAndRender();
        showTvkToast(`Deleted section "${title}" (stocks preserved)`);
    };

    window.moveTvkWlSection = function (headerIdx, delta, ev) {
        if (ev) ev.stopPropagation();
        if (!isEditableOrderWatchlist()) return;
        const arr = getActiveEditableListArray();
        if (!Array.isArray(arr) || headerIdx < 0 || headerIdx >= arr.length) return;
        if (!String(arr[headerIdx] || '').startsWith('###')) return;

        // Parse contiguous section blocks so moving a section moves its owned stocks with it
        const blocks = [];
        let cur = [];
        arr.forEach((item, idx) => {
            if (typeof item === 'string' && item.startsWith('###')) {
                if (cur.length) blocks.push(cur);
                cur = [{ idx, val: item }];
            } else {
                cur.push({ idx, val: item });
            }
        });
        if (cur.length) blocks.push(cur);

        const bIdx = blocks.findIndex(b => b[0] && b[0].idx === headerIdx);
        const swapIdx = bIdx + (delta < 0 ? -1 : 1);
        if (bIdx === -1 || swapIdx < 0 || swapIdx >= blocks.length) return;

        const tmp = blocks[bIdx];
        blocks[bIdx] = blocks[swapIdx];
        blocks[swapIdx] = tmp;

        setActiveEditableListArray(blocks.flat().map(x => x.val));
        applyWatchlistFilterAndRender();
    };

    window.toggleTvkWlSectionCollapse = function (title, ev) {
        if (ev) ev.stopPropagation();
        const key = `${_activeWatchlistName}::${title}`;
        _collapsedWlSections[key] = !_collapsedWlSections[key];
        if (!_collapsedWlSections[key]) delete _collapsedWlSections[key];
        localStorage.setItem('tvk_wl_collapsed_sections_v1', JSON.stringify(_collapsedWlSections));
        applyWatchlistFilterAndRender();
    };

    function reorderCustomWatchlistSymbol(dragSym, targetSym, insertAfter, targetSectionIdx = null) {
        if (!dragSym) return false;
        if (!isEditableOrderWatchlist()) return false;
        const arr = getActiveEditableListArray();
        if (!Array.isArray(arr)) return false;

        if (targetSectionIdx != null && Number.isFinite(targetSectionIdx)) {
            const fromIdx = arr.findIndex(x => String(x).toUpperCase().trim() === dragSym);
            if (fromIdx === -1) return false;
            arr.splice(fromIdx, 1);
            let secPos = targetSectionIdx;
            if (fromIdx < targetSectionIdx) secPos -= 1;
            const insertPos = Math.max(0, Math.min(arr.length, secPos + 1));
            arr.splice(insertPos, 0, dragSym);
            saveActiveEditableList();
            applyWatchlistFilterAndRender();
            return true;
        }

        if (!targetSym || dragSym === targetSym) return false;
        const fromIdx = arr.findIndex(x => String(x).toUpperCase().trim() === dragSym);
        if (fromIdx === -1) return false;
        arr.splice(fromIdx, 1);

        let toIdx = arr.findIndex(x => String(x).toUpperCase().trim() === targetSym);
        if (toIdx === -1) {
            arr.splice(fromIdx, 0, dragSym);
            return false;
        }
        if (insertAfter) toIdx += 1;
        arr.splice(toIdx, 0, dragSym);
        saveActiveEditableList();
        applyWatchlistFilterAndRender();
        return true;
    }

    function ensureWlPointerDragBound() {
        if (_wlPointerDragInit) return;
        const container = document.getElementById('tvk-wl-list');
        if (!container) return;
        _wlPointerDragInit = true;

        let dragState = null;

        const clearIndicators = () => {
            container.querySelectorAll('.tvk-wl-row.drag-over-top, .tvk-wl-row.drag-over-bottom, .tvk-wl-row.dragging, .tvk-wl-section-hdr.drag-over-section')
                .forEach(el => el.classList.remove('drag-over-top', 'drag-over-bottom', 'dragging', 'drag-over-section'));
        };

        const cleanupDrag = () => {
            if (dragState && dragState.ghost && dragState.ghost.parentNode) {
                dragState.ghost.parentNode.removeChild(dragState.ghost);
            }
            clearIndicators();
            document.body.classList.remove('tvk-wl-dragging-active');
            dragState = null;
        };

        container.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            if (!isEditableOrderWatchlist()) return;
            if (e.target.closest('button, .tvk-wl-tag-wrap, .tvk-wl-move-btn, .tvk-sec-act-btn, .tvk-sec-collapse-btn')) return;
            const row = e.target.closest('.tvk-wl-row[data-symbol]');
            if (!row) return;

            dragState = {
                dragSym: String(row.dataset.symbol || '').toUpperCase().trim(),
                startX: e.clientX,
                startY: e.clientY,
                sourceRow: row,
                active: false,
                targetSym: null,
                targetSectionIdx: null,
                insertAfter: false,
                ghost: null
            };
        });

        window.addEventListener('pointermove', (e) => {
            if (!dragState) return;
            const dy = e.clientY - dragState.startY;
            const dx = e.clientX - dragState.startX;

            if (!dragState.active) {
                if (Math.abs(dy) < 5 && Math.abs(dx) < 5) return;
                dragState.active = true;
                _suppressRowClickUntil = Date.now() + 250;
                if (dragState.sourceRow) dragState.sourceRow.classList.add('dragging');
                document.body.classList.add('tvk-wl-dragging-active');

                const ghost = document.createElement('div');
                ghost.className = 'tvk-wl-drag-ghost';
                ghost.textContent = dragState.dragSym;
                (document.getElementById('page-tv-killer') || document.body).appendChild(ghost);
                dragState.ghost = ghost;
            }

            if (dragState.ghost) {
                dragState.ghost.style.left = `${e.clientX + 12}px`;
                dragState.ghost.style.top = `${e.clientY - 12}px`;
            }

            clearIndicators();
            if (dragState.sourceRow) dragState.sourceRow.classList.add('dragging');

            // Check if hovering directly over a section header (supports dropping into empty sections)
            const secHdrs = Array.from(container.querySelectorAll('.tvk-wl-section-hdr[data-section-idx]'));
            let matchedSec = null;
            for (const sh of secHdrs) {
                const rect = sh.getBoundingClientRect();
                if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
                    matchedSec = sh;
                    break;
                }
            }
            if (matchedSec) {
                matchedSec.classList.add('drag-over-section');
                dragState.targetSectionIdx = Number(matchedSec.dataset.sectionIdx);
                dragState.targetSym = null;
                return;
            }
            dragState.targetSectionIdx = null;

            const rows = Array.from(container.querySelectorAll('.tvk-wl-row[data-symbol]'));
            let matchedRow = null;
            let insertAfter = false;
            for (const r of rows) {
                const rect = r.getBoundingClientRect();
                if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
                    matchedRow = r;
                    insertAfter = (e.clientY - rect.top) > (rect.height / 2);
                    break;
                }
            }
            if (!matchedRow && rows.length > 0) {
                const firstRect = rows[0].getBoundingClientRect();
                const lastRect = rows[rows.length - 1].getBoundingClientRect();
                if (e.clientY < firstRect.top) {
                    matchedRow = rows[0];
                    insertAfter = false;
                } else if (e.clientY > lastRect.bottom) {
                    matchedRow = rows[rows.length - 1];
                    insertAfter = true;
                }
            }

            if (matchedRow) {
                const tSym = String(matchedRow.dataset.symbol || '').toUpperCase().trim();
                dragState.targetSym = tSym;
                dragState.insertAfter = insertAfter;
                if (tSym !== dragState.dragSym) {
                    matchedRow.classList.add(insertAfter ? 'drag-over-bottom' : 'drag-over-top');
                }
            } else {
                dragState.targetSym = null;
            }
        });

        window.addEventListener('pointerup', () => {
            if (!dragState) return;
            const wasActive = dragState.active;
            const dragSym = dragState.dragSym;
            const targetSym = dragState.targetSym;
            const targetSectionIdx = dragState.targetSectionIdx;
            const insertAfter = dragState.insertAfter;
            cleanupDrag();
            if (wasActive) {
                _suppressRowClickUntil = Date.now() + 250;
                if (targetSectionIdx != null) {
                    reorderCustomWatchlistSymbol(dragSym, null, false, targetSectionIdx);
                } else if (targetSym && targetSym !== dragSym) {
                    reorderCustomWatchlistSymbol(dragSym, targetSym, insertAfter, null);
                }
            }
        });

        window.addEventListener('pointercancel', cleanupDrag);
    }

    let _wlCtxInit = false;

    window.insertTvkWlSectionRelative = async function (anchorSym, placeBelow = true) {
        if (!isEditableOrderWatchlist()) {
            showTvkToast('Select a custom or flagged watchlist to add sections', 2000);
            return;
        }
        const upperAnchor = String(anchorSym || '').toUpperCase().trim();
        const titlePrompt = placeBelow
            ? `New Section Below ${upperAnchor}:`
            : `New Section Above ${upperAnchor}:`;
        const name = await openTvkInlinePrompt(titlePrompt, '', 1);
        if (!name || !name.trim()) return;
        const cleanSec = name.trim().replace(/^#+\s*/, '');
        if (!cleanSec) return;

        const arr = getActiveEditableListArray(_activeWatchlistName);
        if (!arr) return;
        const idx = arr.findIndex(x => String(x).toUpperCase().trim() === upperAnchor);
        if (idx === -1) {
            arr.unshift(`### ${cleanSec}`);
        } else {
            arr.splice(placeBelow ? (idx + 1) : idx, 0, `### ${cleanSec}`);
        }
        saveActiveEditableList(_activeWatchlistName);
        applyWatchlistFilterAndRender();
        showTvkToast(`Added section "${cleanSec}" ${placeBelow ? 'below' : 'above'} ${upperAnchor}`);
    };

    window.removeTvkWlItemFromList = function (sym) {
        if (!isEditableOrderWatchlist() || !sym) return;
        const upperSym = String(sym).toUpperCase().trim();
        if (isFlaggedTagWatchlist(_activeWatchlistName)) {
            const tag = _activeWatchlistName.replace('tag:', '');
            const arr = getSyncedTagOrderList(tag);
            setActiveEditableListArray(_activeWatchlistName, arr.filter(x => String(x).toUpperCase().trim() !== upperSym));
            delete _symbolTags[upperSym];
            localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
            syncTvkStateToBackend({ symbol_tags: _symbolTags });
            persistTagListOrders();
            applyWatchlistFilterAndRender();
            showTvkToast(`Unflagged ${upperSym} from ${tag.toUpperCase()} List`);
            return;
        }
        const arr = _watchlistsMap[_activeWatchlistName];
        if (!Array.isArray(arr)) return;
        const next = arr.filter(x => String(x).toUpperCase().trim() !== upperSym);
        _watchlistsMap[_activeWatchlistName] = next;
        persistWatchlistsMap();
        applyWatchlistFilterAndRender();
        showTvkToast(`Removed ${upperSym} from "${_activeWatchlistName}"`);
    };

    function closeTvkWlContextMenu() {
        const menu = document.getElementById('tvk-wl-ctx-menu');
        if (menu) menu.style.display = 'none';
    }

    function ensureWlContextMenuBound() {
        if (_wlCtxInit) return;
        const container = document.getElementById('tvk-wl-list');
        if (!container) return;
        _wlCtxInit = true;

        let menu = document.getElementById('tvk-wl-ctx-menu');
        if (!menu) {
            menu = document.createElement('div');
            menu.id = 'tvk-wl-ctx-menu';
            menu.className = 'tvk-wl-ctx-menu';
            (document.getElementById('page-tv-killer') || document.body).appendChild(menu);
        }

        container.addEventListener('mouseover', (e) => {
            const row = e.target.closest('.tvk-wl-row[data-symbol]');
            _hoveredWlSymbol = row ? String(row.dataset.symbol || '').toUpperCase().trim() : null;
        });
        container.addEventListener('mouseleave', () => {
            _hoveredWlSymbol = null;
        });

        container.addEventListener('contextmenu', (e) => {
            const row = e.target.closest('.tvk-wl-row[data-symbol]');
            if (!row) return;
            e.preventDefault();
            e.stopPropagation();

            const sym = String(row.dataset.symbol || '').toUpperCase().trim();
            if (!sym) return;
            const editable = isEditableOrderWatchlist();

            let html = '';
            if (editable) {
                html += `<div class="tvk-wl-ctx-item" data-act="sec-below"><span>Add Section Below ${escapeHtml(sym)}</span></div>`;
                html += `<div class="tvk-wl-ctx-item" data-act="sec-above"><span>Add Section Above ${escapeHtml(sym)}</span></div>`;
                html += `<div class="tvk-wl-ctx-sep"></div>`;
                html += `<div class="tvk-wl-ctx-item" data-act="move-up"><span>Move Up</span></div>`;
                html += `<div class="tvk-wl-ctx-item" data-act="move-down"><span>Move Down</span></div>`;
                html += `<div class="tvk-wl-ctx-sep"></div>`;
                html += `<div class="tvk-wl-ctx-item danger" data-act="remove"><span>Remove ${escapeHtml(sym)}</span></div>`;
            } else {
                html += `<div class="tvk-wl-ctx-item" data-act="open-chart"><span>Open ${escapeHtml(sym)} Chart</span></div>`;
                html += `<div class="tvk-wl-ctx-item" data-act="sec-disabled" style="opacity:0.65;"><span>Switch to a custom or flagged watchlist to add sections</span></div>`;
            }
            menu.innerHTML = html;
            menu.style.display = 'block';

            const mw = menu.offsetWidth || 200;
            const mh = menu.offsetHeight || 140;
            const left = Math.min(e.clientX, window.innerWidth - mw - 10);
            const top = Math.min(e.clientY, window.innerHeight - mh - 10);
            menu.style.left = `${Math.max(6, left)}px`;
            menu.style.top = `${Math.max(6, top)}px`;

            menu.querySelectorAll('.tvk-wl-ctx-item').forEach(el => {
                el.addEventListener('click', (cev) => {
                    cev.stopPropagation();
                    const act = el.dataset.act;
                    closeTvkWlContextMenu();
                    if (act === 'sec-below') window.insertTvkWlSectionRelative(sym, true);
                    else if (act === 'sec-above') window.insertTvkWlSectionRelative(sym, false);
                    else if (act === 'move-up') window.moveTvkWlItem(sym, -1);
                    else if (act === 'move-down') window.moveTvkWlItem(sym, 1);
                    else if (act === 'remove') window.removeTvkWlItemFromList(sym);
                    else if (act === 'open-chart') window.selectTvkStock(sym);
                });
            });
        });

        document.addEventListener('click', closeTvkWlContextMenu);
        window.addEventListener('blur', closeTvkWlContextMenu);
    }

    window.onTvkWlRowClick = function (sym, ev) {
        if (Date.now() < _suppressRowClickUntil) {
            if (ev) ev.preventDefault();
            return;
        }
        _lastNavContext = 'watchlist';
        window.selectTvkStock(sym);
    };

    window.moveTvkWlItem = function (sym, delta, ev) {
        if (ev) ev.stopPropagation();
        if (!sym) return;
        const upperSym = String(sym).toUpperCase().trim();
        const targetWl = _activeWatchlistName;
        if (!isEditableOrderWatchlist(targetWl)) {
            showTvkToast('Select a custom or flagged watchlist to reorder items', 1600);
            return;
        }
        let arr = getActiveEditableListArray(targetWl);
        if (!Array.isArray(arr)) return;

        const idx = arr.indexOf(upperSym);
        if (idx === -1) return;
        const step = delta < 0 ? -1 : 1;
        let nextIdx = idx + step;
        while (nextIdx >= 0 && nextIdx < arr.length && typeof arr[nextIdx] === 'string' && arr[nextIdx].startsWith('###')) {
            nextIdx += step;
        }
        if (nextIdx < 0 || nextIdx >= arr.length) return;

        arr.splice(idx, 1);
        arr.splice(nextIdx, 0, upperSym);
        saveActiveEditableList(targetWl);
        applyWatchlistFilterAndRender();
        const movedRow = document.querySelector(`.tvk-wl-row[data-symbol="${upperSym}"]`);
        if (movedRow) movedRow.scrollIntoView({ block: 'nearest' });
    };



    function buildWatchlistRowHtml(s, allowDrag, allowMoveBtns) {
        const sym = (s.symbol || '').toUpperCase().trim();
        const isActive = sym === _currentSymbol ? 'active' : '';
        const canReorderBtns = allowMoveBtns !== false && isEditableOrderWatchlist();
        return `
            <div class="tvk-wl-row ${isActive} ${canReorderBtns ? 'is-draggable' : ''}" data-symbol="${sym}"
                 onclick="window.onTvkWlRowClick('${sym}', event)">
                <div class="tvk-wl-left">
                    ${renderTagIconHtml(sym)}
                    <span class="tvk-wl-sym" title="${escapeHtml(sym)}">${sym}</span>
                </div>
                <div class="tvk-wl-right">
                    ${formatWatchlistMetricCell(s)}
                </div>
            </div>
        `;
    }

    let _wlDomGen = 0;

    function renderWatchlistRowsProgressive(container, rowsList, allowDrag) {
        const myGen = ++_wlDomGen;
        const CHUNK_FIRST = 180;
        const CHUNK_NEXT = 250;
        const total = rowsList.length;
        const headCount = Math.min(total, CHUNK_FIRST);

        let headHtml = '';
        for (let i = 0; i < headCount; i++) {
            headHtml += buildWatchlistRowHtml(rowsList[i], allowDrag);
        }
        container.innerHTML = headHtml;

        if (headCount >= total) return;

        let cursor = headCount;
        function appendNextChunk() {
            if (myGen !== _wlDomGen) return;
            const end = Math.min(total, cursor + CHUNK_NEXT);
            let chunkHtml = '';
            for (let i = cursor; i < end; i++) {
                chunkHtml += buildWatchlistRowHtml(rowsList[i], allowDrag);
            }
            if (chunkHtml) {
                container.insertAdjacentHTML('beforeend', chunkHtml);
            }
            cursor = end;
            if (cursor < total) {
                requestAnimationFrame(appendNextChunk);
            } else {
                rebuildWlDomRowCache();
            }
        }
        requestAnimationFrame(appendNextChunk);
    }

    function applyWatchlistFilterAndRender() {
        let list = [..._watchlistStocks];
        const isDynamicScan = false;
        let scanGroupedItems = null;
        if (_activeWatchlistName.startsWith('tag:')) {
            const targetTag = _activeWatchlistName.replace('tag:', '');
            list = list.filter(s => _symbolTags[s.symbol] === targetTag);
        } else if (_activeTagFilter !== 'all') {
            list = list.filter(s => _symbolTags[s.symbol] === _activeTagFilter);
        } else if (_activeWatchlistName !== 'All Watchlist') {
            const symsInWl = _watchlistsMap[_activeWatchlistName] || [];
            list = list.filter(s => symsInWl.includes(s.symbol));
        }

        if (_wlSearchQuery) {
            const q = _wlSearchQuery.toLowerCase();
            list = list.filter(s =>
                (s.symbol && s.symbol.toLowerCase().includes(q)) ||
                (s.name && s.name.toLowerCase().includes(q))
            );
        }

        // No artificial symbol limit on any watchlist
        _filteredWatchlist = list;

        const countEl = document.getElementById('tvk-wl-count');
        if (countEl) countEl.textContent = list.length;

        const container = document.getElementById('tvk-wl-list');
        if (!container) return;

        const isCustomWl = isCustomEditableWatchlist();
        const isFlaggedWl = isFlaggedTagWatchlist();
        const isEditableWl = isEditableOrderWatchlist();
        let rawWlItems = [];
        if (isCustomWl) {
            rawWlItems = _watchlistsMap[_activeWatchlistName] || [];
        } else if (isFlaggedWl) {
            rawWlItems = getSyncedTagOrderList(_activeWatchlistName.replace('tag:', ''));
        }

        // Build stock lookup map for O(1) row generation
        const stockMap = {};
        const poolForMap = (window.allStocks && window.allStocks.length > 0) ? window.allStocks : _watchlistStocks;
        poolForMap.forEach(s => { if (s && s.symbol) stockMap[s.symbol] = s; });

        const hasSectionHeaders = rawWlItems.some(x => typeof x === 'string' && x.startsWith('###'));
        const tagFilterBlocksSections = !isFlaggedWl && _activeTagFilter !== 'all';
        const usePreservedSections = isEditableWl &&
            rawWlItems.length > 0 && !tagFilterBlocksSections && !_wlSearchQuery &&
            true;

        if (usePreservedSections) {
            _wlDomGen++;
            let html = '';
            // Group by ### headers so custom sort and full section CRUD work cleanly on custom & color-flagged lists
            const sections = [];
            let curSec = { title: null, headerIdx: null, syms: [] };
            rawWlItems.forEach((item, rawIdx) => {
                if (typeof item === 'string' && item.startsWith('###')) {
                    if (curSec.title !== null || curSec.syms.length > 0) sections.push(curSec);
                    curSec = { title: item.replace(/^###\s*/, '').trim(), headerIdx: rawIdx, syms: [] };
                } else {
                    const sym = String(item).toUpperCase().trim();
                    if (sym) curSec.syms.push(sym);
                }
            });
            if (curSec.title !== null || curSec.syms.length > 0) sections.push(curSec);

            sections.forEach(sec => {
                const isCollapsed = sec.title ? !!_collapsedWlSections[`${_activeWatchlistName}::${sec.title}`] : false;
                if (sec.title) {
                    const safeTitleAttr = escapeHtml(sec.title).replace(/'/g, '&#39;');
                    if (isEditableWl && sec.headerIdx != null) {
                        html += `
                            <div class="tvk-wl-section-hdr is-editable-sec" data-section-idx="${sec.headerIdx}" data-section-title="${escapeHtml(sec.title)}"
                                 ondblclick="window.renameTvkWlSectionPrompt(${sec.headerIdx}, event)">
                                <span class="tvk-sec-collapse-btn" onclick="window.toggleTvkWlSectionCollapse('${safeTitleAttr}', event)" title="Collapse / Expand">${isCollapsed ? '&#9656;' : '&#9662;'}</span>
                                <span class="tvk-sec-title" title="Double-click to rename section">${escapeHtml(sec.title)}</span>
                                <span class="tvk-sec-count">${sec.syms.length}</span>
                                <span class="tvk-sec-actions">
                                    <button type="button" class="tvk-sec-act-btn" onclick="window.moveTvkWlSection(${sec.headerIdx}, -1, event)" title="Move Section Up">&#9650;</button>
                                    <button type="button" class="tvk-sec-act-btn" onclick="window.moveTvkWlSection(${sec.headerIdx}, 1, event)" title="Move Section Down">&#9660;</button>
                                    <button type="button" class="tvk-sec-act-btn" onclick="window.renameTvkWlSectionPrompt(${sec.headerIdx}, event)" title="Rename Section">&#9998;</button>
                                    <button type="button" class="tvk-sec-act-btn del" onclick="window.deleteTvkWlSectionPrompt(${sec.headerIdx}, event)" title="Delete Section">&#128465;</button>
                                </span>
                            </div>
                        `;
                    } else {
                        html += `<div class="tvk-wl-section-hdr">${escapeHtml(sec.title)}</div>`;
                    }
                }
                if (!isCollapsed) {
                    let secStocks = sec.syms.map(sym => stockMap[sym] || { symbol: sym, current_price: 0, prev_close: 0, perf_daily: 0 });
                    const allowDrag = !isDynamicScan;
                    secStocks.forEach(s => { html += buildWatchlistRowHtml(s, allowDrag); });
                }
            });
            container.innerHTML = html;
        } else {
            // Standard rendered list (including All Watchlist, scans, & sorted lists with no symbol cap)
            const allowDrag = isEditableWl && !isDynamicScan;
            renderWatchlistRowsProgressive(container, _filteredWatchlist, allowDrag);
        }

        ensureWlPointerDragBound();
        ensureWlContextMenuBound();
        rebuildWlDomRowCache();

        // Warm top visible rows (especially Scan Results & filtered lists) so scrolling swaps charts at 0ms
        const warmSyms = _filteredWatchlist.slice(0, 30).map(s => s && s.symbol).filter(Boolean);
        if (warmSyms.length > 0 && typeof prefetchBatchChartBars === 'function') {
            prefetchBatchChartBars(warmSyms, 30);
        }


    }

    // =========================================================================
    // 10. GOOGLE-STYLE ANIMATED AUTOCOMPLETE & CHART QUICK SEARCH
    // =========================================================================

    let _acHighlightIndex = -1;
    let _currentAcResults = [];
    let _acSearchTimer = null;
    let _acSearchGen = 0;

    window.onTvkWatchlistSearchInput = function (val) {
        const query = (val || '').trim();
        _wlSearchQuery = query;
        const acBox = document.getElementById('tvk-search-autocomplete');
        if (!acBox) return;

        clearTimeout(_acSearchTimer);
        if (!query) {
            _acSearchGen++;
            acBox.style.display = 'none';
            applyWatchlistFilterAndRender();
            return;
        }

        const pool = window.allStocks && window.allStocks.length ? window.allStocks : _watchlistStocks;
        const qLower = query.toLowerCase();

        // Google-style ranking: exact startsWith first, then includes in symbol, then in name
        const startsWith = [];
        const contains = [];
        for (let i = 0; i < pool.length; i++) {
            const s = pool[i];
            const sym = (s.symbol || '').toLowerCase();
            const name = (s.name || '').toLowerCase();
            if (sym.startsWith(qLower)) {
                startsWith.push(s);
            } else if (sym.includes(qLower) || name.includes(qLower)) {
                contains.push(s);
            }
            if (startsWith.length + contains.length >= 25) break;
        }

        _currentAcResults = [...startsWith, ...contains].slice(0, 8);
        _acHighlightIndex = 0;

        if (!_currentAcResults.length) {
            acBox.innerHTML = `<div class="tvk-ac-item" style="color:#64748b; font-size:0.75rem;">Searching symbols...</div>`;
            acBox.style.display = 'block';
        } else {
            renderAutocompleteDropdown(acBox, _currentAcResults, 'window.selectFromAutocomplete');
            acBox.style.display = 'block';
        }

        // Debounced + monotonic-gen server search fallback for newly listed IPOs
        if (query.length >= 2) {
            const searchGen = ++_acSearchGen;
            _acSearchTimer = setTimeout(() => {
                if (searchGen !== _acSearchGen) return;
                fetch(`${API_BASE}/search_symbols?q=${encodeURIComponent(query)}`)
                    .then(r => r.json())
                    .then(serverMatches => {
                        if (searchGen !== _acSearchGen) return;
                        if (!serverMatches || !serverMatches.length) {
                            if (!_currentAcResults.length) {
                                acBox.innerHTML = `<div class="tvk-ac-item" style="color:#64748b; font-size:0.75rem;">No symbols found for "${escapeHtml(query)}"</div>`;
                            }
                            return;
                        }
                        const existingSyms = new Set(_currentAcResults.map(x => (x.symbol || '').toUpperCase()));
                        let added = false;
                        serverMatches.forEach(item => {
                            const sym = (item.symbol || '').toUpperCase();
                            if (!existingSyms.has(sym)) {
                                _currentAcResults.push(item);
                                existingSyms.add(sym);
                                added = true;
                            }
                        });
                        if (added) {
                            _currentAcResults = _currentAcResults.slice(0, 8);
                            renderAutocompleteDropdown(acBox, _currentAcResults, 'window.selectFromAutocomplete');
                            acBox.style.display = 'block';
                        }
                    })
                    .catch(() => {});
            }, 180);
        }
    };

    function renderAutocompleteDropdown(container, items, selectFnName) {
        container.innerHTML = items.map((s, idx) => {
            const sym = s.symbol || '';
            const price = s.current_price || 0;
            const prev = s.prev_close || price;
            const pct = s.perf_daily != null ? Number(s.perf_daily) : (prev > 0 ? ((price - prev) / prev) * 100 : 0);
            const isPos = pct >= 0;
            const sign = isPos ? '+' : '';
            const isHl = idx === _acHighlightIndex ? 'highlighted' : '';

            return `
                <div class="tvk-ac-item ${isHl}" onclick="${selectFnName}('${sym}')">
                    <div class="tvk-ac-item-left">
                        <span class="tvk-ac-item-sym">${sym}</span>
                        <span class="tvk-ac-item-name">${s.name || s.industry || 'Equity'}</span>
                    </div>
                    <div class="tvk-ac-item-right">
                        <span class="tvk-ac-item-chg ${isPos ? 'pos' : 'neg'}">${sign}${pct.toFixed(2)}%</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    window.onTvkWatchlistSearchKeyDown = function (e) {
        const acBox = document.getElementById('tvk-search-autocomplete');
        const rawInputVal = (e.target.value || '').trim();
        if (e.key === 'Enter' && /[,\n;]/.test(rawInputVal)) {
            e.preventDefault();
            if (acBox) acBox.style.display = 'none';
            e.target.value = '';
            _wlSearchQuery = '';
            window.importBulkSymbolsIntoActiveWatchlist(rawInputVal);
            return;
        }
        if (!acBox || acBox.style.display === 'none') {
            if (e.key === 'Enter') {
                const val = rawInputVal.toUpperCase();
                if (val) window.addSymbolToActiveTvkWatchlist(val);
            }
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            _acHighlightIndex = Math.min(_currentAcResults.length - 1, _acHighlightIndex + 1);
            renderAutocompleteDropdown(acBox, _currentAcResults, 'window.selectFromAutocomplete');
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            _acHighlightIndex = Math.max(0, _acHighlightIndex - 1);
            renderAutocompleteDropdown(acBox, _currentAcResults, 'window.selectFromAutocomplete');
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (_currentAcResults[_acHighlightIndex]) {
                window.selectFromAutocomplete(_currentAcResults[_acHighlightIndex].symbol);
            } else {
                const val = rawInputVal.toUpperCase();
                if (val) window.addSymbolToActiveTvkWatchlist(val);
            }
        } else if (e.key === 'Escape') {
            acBox.style.display = 'none';
        }
    };

    window.selectFromAutocomplete = function (sym) {
        const acBox = document.getElementById('tvk-search-autocomplete');
        if (acBox) acBox.style.display = 'none';

        const input = document.getElementById('tvk-wl-search');
        if (input) input.value = '';
        _wlSearchQuery = '';

        // If in an editable custom or flagged watchlist, add/tag into active watchlist; never mutate scan/system pools
        if (typeof isEditableOrderWatchlist === 'function' && isEditableOrderWatchlist()) {
            window.addSymbolToActiveTvkWatchlist(sym);
        } else {
            window.selectTvkStock(sym);
            applyWatchlistFilterAndRender();
        }
    };

    // Chart-Centered Quick Search Box (TradingView-Style quick jump)
    let _cqsHighlightIndex = 0;
    let _cqsResults = [];
    let _cqsSearchTimer = null;
    let _cqsSearchGen = 0;

    function openTvkChartQuickSearch(initialChar) {
        const modal = document.getElementById('tvk-chart-quick-search');
        const input = document.getElementById('tvk-cqs-input');
        if (!modal || !input) return;

        modal.style.display = 'block';
        input.value = initialChar || '';
        setTimeout(() => {
            if (modal.style.display === 'none') return;
            input.focus({ preventScroll: true });
            input.setSelectionRange(input.value.length, input.value.length);
            onTvkChartQuickSearchInput(input.value);
        }, 0);
    }

    function closeTvkChartQuickSearch() {
        const modal = document.getElementById('tvk-chart-quick-search');
        if (modal) modal.style.display = 'none';
    }
    window.closeTvkChartQuickSearch = closeTvkChartQuickSearch;

    function onTvkChartQuickSearchInput(query) {
        const resBox = document.getElementById('tvk-cqs-results');
        if (!resBox) return;
        const q = (query || '').trim().toLowerCase();

        clearTimeout(_cqsSearchTimer);
        if (!q) {
            _cqsSearchGen++;
            resBox.innerHTML = '';
            return;
        }

        const pool = window.allStocks && window.allStocks.length ? window.allStocks : _watchlistStocks;
        const startsWith = [];
        const contains = [];
        for (let i = 0; i < pool.length; i++) {
            const s = pool[i];
            const sym = (s.symbol || '').toLowerCase();
            const name = (s.name || '').toLowerCase();
            if (sym.startsWith(q)) startsWith.push(s);
            else if (sym.includes(q) || name.includes(q)) contains.push(s);
            if (startsWith.length + contains.length >= 20) break;
        }

        _cqsResults = [...startsWith, ...contains].slice(0, 8);
        _cqsHighlightIndex = 0;

        if (!_cqsResults.length) {
            resBox.innerHTML = `<div class="tvk-ac-item" style="color:#64748b; font-size:0.75rem;">Searching symbols...</div>`;
        } else {
            renderAutocompleteDropdown(resBox, _cqsResults, 'window.selectFromQuickSearch');
        }

        // Debounced + monotonic-gen server search fallback for newly listed IPOs
        if (q.length >= 2) {
            const searchGen = ++_cqsSearchGen;
            _cqsSearchTimer = setTimeout(() => {
                if (searchGen !== _cqsSearchGen) return;
                fetch(`${API_BASE}/search_symbols?q=${encodeURIComponent(q)}`)
                    .then(r => r.json())
                    .then(serverMatches => {
                        if (searchGen !== _cqsSearchGen) return;
                        if (!serverMatches || !serverMatches.length) {
                            if (!_cqsResults.length) {
                                resBox.innerHTML = `<div class="tvk-ac-item" style="color:#64748b; font-size:0.75rem;">No matching symbols</div>`;
                            }
                            return;
                        }
                        const existingSyms = new Set(_cqsResults.map(x => (x.symbol || '').toUpperCase()));
                        let added = false;
                        serverMatches.forEach(item => {
                            const sym = (item.symbol || '').toUpperCase();
                            if (!existingSyms.has(sym)) {
                                _cqsResults.push(item);
                                existingSyms.add(sym);
                                added = true;
                            }
                        });
                        if (added) {
                            _cqsResults = _cqsResults.slice(0, 8);
                            renderAutocompleteDropdown(resBox, _cqsResults, 'window.selectFromQuickSearch');
                        }
                    })
                    .catch(() => {});
            }, 180);
        }
    }

    window.selectFromQuickSearch = function (sym) {
        closeTvkChartQuickSearch();
        window.selectTvkStock(sym);
    };

    // =========================================================================
    // 11. VERTICAL COMPRESSION, TIMEFRAMES, LOOKBACKS & ALERTS
    // =========================================================================

    function applyCompressionToChart() {
        if (!_tvkChart) return;
        const margins = COMPRESSION_MAP[_currentCompression] || COMPRESSION_MAP[_currentCandleSize] || COMPRESSION_MAP.S;
        if (typeof _tvkChart.priceScale === 'function') {
            _tvkChart.priceScale('right').applyOptions({
                autoScale: true,
                scaleMargins: margins
            });
        }
        if (_tvkCandleSeries && typeof _tvkCandleSeries.priceScale === 'function') {
            _tvkCandleSeries.priceScale().applyOptions({
                autoScale: true,
                scaleMargins: margins
            });
        }
        if (_tvkHlcBarSeries && typeof _tvkHlcBarSeries.priceScale === 'function') {
            _tvkHlcBarSeries.priceScale().applyOptions({
                autoScale: true,
                scaleMargins: margins
            });
        }
    }

    window.setTvkCandleSize = function (size) {
        if (size !== 'L' && size !== 'S') size = 'S';
        _currentCandleSize = size;
        _currentCompression = size;
        localStorage.setItem('tvk_candle_size', size);
        document.querySelectorAll('#tvk-size-group .tvk-size-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.size === size);
        });
        applyCompressionToChart();
        if (typeof showTvkToast === 'function') {
            showTvkToast(`Candle Size: ${size === 'L' ? 'L (Large / 78% Range)' : 'S (Compact)'}`, 1200);
        }
    };

    window.setTvkCompression = function (comp) {
        if (!COMPRESSION_MAP[comp]) comp = 'high';
        _currentCompression = comp;
        localStorage.setItem('tvk_chart_compression', comp);
        document.querySelectorAll('#tvk-compression-group .tvk-compress-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.comp === comp);
        });
        applyCompressionToChart();
    };

    window.setTvkTimeframe = function (tf) {
        const preservedSym = (_currentBarsSymbol && _currentBarsSymbol.trim())
            || (window._currentSymbol && String(window._currentSymbol).trim())
            || (_currentSymbol && _currentSymbol.trim())
            || localStorage.getItem('tvk_active_symbol')
            || 'RELIANCE';
        _currentTimeframe = tf;
        _currentSymbol = preservedSym.toUpperCase();
        window._currentSymbol = _currentSymbol;
        localStorage.setItem('tvk_active_symbol', _currentSymbol);
        document.querySelectorAll('#tvk-tf-group .tvk-tf-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tf === tf);
        });
        const legTf = document.getElementById('tvk-leg-tf');
        if (legTf) legTf.textContent = /^1([DWMh])$/i.test(tf) ? tf.slice(1) : tf;
        selectTvkStock(_currentSymbol);
    };

    window.setTvkLookback = function (range, isManual = true) {
        _currentLookback = range;
        if (isManual) _explicitLookbackRequested = true;
        document.querySelectorAll('#tvk-range-group .tvk-range-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.range === range);
        });
        if (_tvkChart && _currentBars.length > 0) {
            const isIntraday = ['1m', '3m', '5m', '15m', '30m', '1h', '60m', '75m', '125m'].includes(_currentTimeframe);
            if (isIntraday) {
                const count = Math.min(_currentBars.length, 120);
                const fromIdx = Math.max(0, _currentBars.length - count);
                const rightBufferBars = 20;
                _tvkChart.timeScale().applyOptions({ rightOffset: rightBufferBars });
                _tvkChart.timeScale().setVisibleLogicalRange({
                    from: fromIdx,
                    to: _currentBars.length + rightBufferBars
                });
            } else {
                let count;
                let rightBufferBars;
                const isWeekly = _currentTimeframe === '1W';
                const isMonthly = _currentTimeframe === '1M';

                if (isMonthly) {
                    const monthCountMap = { '3m': 12, '6m': 24, '1y': 24, '3y': 48, 'max': _currentBars.length };
                    count = Math.min(_currentBars.length, monthCountMap[range] || Math.max(60, Math.min(_currentBars.length, 120)));
                    rightBufferBars = 8;
                } else if (isWeekly) {
                    if (range === '3m') {
                        count = 36;
                    } else if (range === '1y') {
                        count = 52;
                    } else if (range === '3y') {
                        count = 156;
                    } else if (range === 'max') {
                        count = Math.max(120, _currentBars.length);
                    } else {
                        count = 120;
                    }
                    rightBufferBars = 18;
                } else {
                    const mapBars = {
                        '3m': 66,
                        '6m': 130,
                        '1y': 252,
                        '3y': 756,
                        'max': _currentBars.length
                    };
                    count = mapBars[range] || 130;
                    rightBufferBars = 26;
                }

                // IPO alignment: The latest price bar in IPO aligns with other stocks. Left space can be blank (negative logical fromIdx).
                const fromIdx = _currentBars.length - count;
                _tvkChart.timeScale().applyOptions({ rightOffset: rightBufferBars });
                _tvkChart.timeScale().setVisibleLogicalRange({
                    from: fromIdx,
                    to: _currentBars.length + rightBufferBars
                });
            }

            applyCompressionToChart();
            requestAnimationFrame(() => {
                syncCatalystTrackCoordinates();
                syncAlertTagsPositions();
            });
        }
    };

    window.openTvkAlertModal = function () {
        const modal = document.getElementById('tvk-alert-modal');
        const symEl = document.getElementById('tvk-alert-sym');
        const ltpEl = document.getElementById('tvk-alert-ltp');
        const targetInput = document.getElementById('tvk-alert-target');
        if (!modal) return;

        if (symEl) symEl.textContent = _currentSymbol;
        const lastBar = _currentBars && _currentBars.length ? _currentBars[_currentBars.length - 1] : null;
        const ltp = lastBar ? Number(lastBar.close) : 0;
        if (ltpEl) ltpEl.textContent = `₹${fmtNum(ltp)}`;
        if (targetInput) {
            targetInput.value = ltp > 0 ? ltp.toFixed(2) : '';
            setTimeout(() => targetInput.focus(), 60);
        }
        modal.style.display = 'flex';
    };

    window.closeTvkAlertModal = function () {
        const modal = document.getElementById('tvk-alert-modal');
        if (modal) modal.style.display = 'none';
    };

    window.submitTvkAlert = async function () {
        const targetInput = document.getElementById('tvk-alert-target');
        const condSelect = document.getElementById('tvk-alert-condition');
        const noteInput = document.getElementById('tvk-alert-note');
        if (!targetInput) return;

        const rawTarget = parseFloat(targetInput.value);
        if (isNaN(rawTarget) || rawTarget <= 0) {
            showTvkToast('Please enter a valid target price.');
            return;
        }
        const targetPrice = snapToNseTick(rawTarget);

        const lastBar = _currentBars && _currentBars.length ? _currentBars[_currentBars.length - 1] : null;
        const createdPrice = lastBar ? Number(lastBar.close) : targetPrice;
        const direction = condSelect ? condSelect.value : (targetPrice >= createdPrice ? 'above' : 'below');
        const notes = noteInput ? noteInput.value.trim() : '';

        const newAlert = {
            id: 'alert_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            symbol: _currentSymbol,
            targetPrice: targetPrice,
            target_price: targetPrice,
            createdPrice: createdPrice,
            direction: direction,
            notes: notes,
            createdAt: new Date().toISOString(),
            triggered: false
        };

        try {
            await fetch(`${API_BASE}/alerts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ alerts: [newAlert] })
            });

            addInteractiveAlertLine(newAlert);
            requestAnimationFrame(syncAlertTagsPositions);
            if (typeof syncDailyAlertsToSplitPane === 'function') syncDailyAlertsToSplitPane();
            if (typeof window.refreshTvkGlobalAlertsDock === 'function') window.refreshTvkGlobalAlertsDock();

            window.closeTvkAlertModal();
            window.closeTvkChartCustomModal();
            showTvkToast(`Price Alert armed for ${_currentSymbol} at Rs ${targetPrice.toFixed(2)}`);
        } catch (e) {
            showTvkToast('Failed to save alert: ' + e.message);
        }
    };

    window.toggleTvkScriptsMenu = function () {
        const pop = document.getElementById('tvk-scripts-popover');
        if (pop) {
            const nextShow = pop.style.display === 'none';
            pop.style.display = nextShow ? 'block' : 'none';
        }
    };

    window.toggleTvkFundamentalsHUD = function (show) {
        const hud = document.getElementById('tvk-fundamentals-hud');
        if (hud) hud.style.display = show ? 'block' : 'none';
    };

    window.navigateTvkWatchlist = function (step = 1) {
        // Read strictly the rendered DOM rows in exact displayed order
        const rows = Array.from(document.querySelectorAll('#tvk-wl-list .tvk-wl-row[data-symbol]'));
        if (!rows.length) return;

        const curIdx = rows.findIndex(r => r.dataset.symbol === _currentSymbol);
        let nextIdx;
        if (curIdx === -1) {
            nextIdx = step > 0 ? 0 : rows.length - 1;
        } else {
            nextIdx = curIdx + step;
            if (nextIdx < 0) nextIdx = rows.length - 1; // Wrap around to end
            if (nextIdx >= rows.length) nextIdx = 0;   // Wrap around to start
        }

        const targetRow = rows[nextIdx];
        if (targetRow && targetRow.dataset.symbol) {
            const nextSym = targetRow.dataset.symbol;
            const cntEl = document.getElementById('tvk-wl-count');
            if (cntEl) cntEl.textContent = `${nextIdx + 1} / ${rows.length}`;
            selectTvkStock(nextSym);
            targetRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    };






    function setupKeyboardShortcuts() {
        if (window._tvkKbdShortcutsBound) return;
        window._tvkKbdShortcutsBound = true;
        document.addEventListener('click', (e) => {
            const pop = document.getElementById('tvk-scripts-popover');
            const btn = document.getElementById('tvk-scripts-toggle-btn');
            if (pop && pop.style.display === 'block' && btn && !btn.contains(e.target) && !pop.contains(e.target)) {
                pop.style.display = 'none';
            }

            // Dismiss catalyst card on outside click
            const catPop = document.getElementById('tvk-catalyst-popover');
            if (catPop && catPop.style.display !== 'none') {
                if (!catPop.contains(e.target) && !e.target.closest('.tvk-cat-badge')) {
                    window.closeTvkCatalystPopover(true);
                }
            }

            // Dismiss watchlist search autocomplete on outside click
            const acBox = document.getElementById('tvk-search-autocomplete');
            const searchInput = document.getElementById('tvk-wl-search');
            if (acBox && acBox.style.display !== 'none' && !acBox.contains(e.target) && e.target !== searchInput) {
                acBox.style.display = 'none';
            }

            // Dismiss quick chart search on outside click
            const cqsBox = document.getElementById('tvk-chart-quick-search');
            if (cqsBox && cqsBox.style.display !== 'none' && !cqsBox.contains(e.target)) {
                closeTvkChartQuickSearch();
            }
        });

        // Quick chart search input listener
        const cqsInput = document.getElementById('tvk-cqs-input');
        if (cqsInput) {
            cqsInput.addEventListener('input', (e) => onTvkChartQuickSearchInput(e.target.value));
            cqsInput.addEventListener('keydown', (e) => {
                const resBox = document.getElementById('tvk-cqs-results');
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    _cqsHighlightIndex = Math.min(_cqsResults.length - 1, _cqsHighlightIndex + 1);
                    renderAutocompleteDropdown(resBox, _cqsResults, 'window.selectFromQuickSearch');
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    _cqsHighlightIndex = Math.max(0, _cqsHighlightIndex - 1);
                    renderAutocompleteDropdown(resBox, _cqsResults, 'window.selectFromQuickSearch');
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (_cqsResults[_cqsHighlightIndex]) {
                        window.selectFromQuickSearch(_cqsResults[_cqsHighlightIndex].symbol);
                    }
                } else if (e.key === 'Escape') {
                    closeTvkChartQuickSearch();
                }
            });
        }

        if (!window._tvkGlobalKeydownBound) {
            window._tvkGlobalKeydownBound = true;
            window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const peersDropdown = document.getElementById('tvk-niche-peers-dropdown');
                if (peersDropdown && peersDropdown.style.display !== 'none') {
                    peersDropdown.style.display = 'none';
                    const nicheBtn = document.getElementById('tvk-chart-meta-niche');
                    if (nicheBtn) nicheBtn.classList.remove('expanded');
                }
                window.closeTvkCatalystPopover(true);
                window.closeTvkAlertModal();
                closeTvkChartQuickSearch();
                window.closeTvkIntervalModal();
                window.cancelTvkDrawingMode();
                const acBox = document.getElementById('tvk-search-autocomplete');
                if (acBox) acBox.style.display = 'none';
            }

            const page = document.getElementById('page-tv-killer');
            if (!page || !page.classList.contains('active')) return;

            const isTextInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

            // Shift+1..6 & Shift+0 Keyboard Color Tagging during spacebar flip
            if (e.shiftKey && !e.ctrlKey && !e.altKey && ['Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(e.code) && !isTextInput) {
                e.preventDefault();
                const keyMap = { Digit0: null, Digit1: 'red', Digit2: 'blue', Digit3: 'green', Digit4: 'orange', Digit5: 'purple', Digit6: 'yellow' };
                const chosen = keyMap[e.code];
                const curTag = _symbolTags[_currentSymbol];
                if (curTag && curTag !== chosen && Array.isArray(_tagListOrders[curTag])) {
                    _tagListOrders[curTag] = _tagListOrders[curTag].filter(x => String(x).toUpperCase().trim() !== _currentSymbol);
                }
                if (chosen) {
                    _symbolTags[_currentSymbol] = chosen;
                    const tList = getSyncedTagOrderList(chosen);
                    if (!tList.includes(_currentSymbol)) tList.push(_currentSymbol);
                } else {
                    delete _symbolTags[_currentSymbol];
                }
                localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
                syncTvkStateToBackend({ symbol_tags: _symbolTags });
                persistTagListOrders();
                applyWatchlistFilterAndRender();
                showTvkToast(chosen ? `Tagged ${_currentSymbol}: ${chosen.toUpperCase()}` : `Cleared Tag on ${_currentSymbol}`, 1200);
                return;
            }

            // Shift+F: Fullscreen Entire Charting Container (Alt+F stays free for Fibonacci)
            if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'F' || e.key === 'f') && !isTextInput) {
                e.preventDefault();
                if (typeof window.toggleTvkFullScreen === 'function') {
                    window.toggleTvkFullScreen();
                }
                return;
            }

            // Shift+W: Toggle 1x2 Split Pane (W|D or D|15m)
            if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'W' || e.key === 'w') && !isTextInput) {
                e.preventDefault();
                if (typeof window.toggleTvkSplitMode === 'function') {
                    window.toggleTvkSplitMode();
                }
                return;
            }

            if (e.key === 'Escape') {
                const fsEl = document.getElementById('page-tv-killer');
                if (fsEl && fsEl.classList.contains('tvk-stage-fullscreen') && !document.fullscreenElement) {
                    e.preventDefault();
                    applyTvkFsUiState(fsEl, false);
                    return;
                }
            }

            

            // Alt+Q: Toggle Quarterly Fundamentals HUD
            if (e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && (e.key === 'q' || e.key === 'Q')) {
                e.preventDefault();
                if (typeof window.toggleTvkFundamentalsHUD === 'function') {
                    window.toggleTvkFundamentalsHUD();
                }
                return;
            }

            // Alt+Shift+H: Toggle Drawings Visibility Eye
            if (e.altKey && e.shiftKey && (e.key === 'h' || e.key === 'H')) {
                e.preventDefault();
                window.toggleAllTvkDrawingsVisibility();
                return;
            }

            // Alt+Shift+C: Compare Peer / Index Overlay
            if (e.altKey && e.shiftKey && (e.key === 'c' || e.key === 'C')) {
                e.preventDefault();
                window.openTvkComparePrompt();
                return;
            }

            // Alt+Shift+S: Open Chart Styling Modal
            if (e.altKey && e.shiftKey && !e.ctrlKey && (e.key === 's' || e.key === 'S')) {
                e.preventDefault();
                window.openTvkChartCustomModal();
                return;
            }

            // Alt+W: Directly add active symbol to currently open watchlist (no modal prompt)
            // Ctrl+W / Cmd+W: Add symbol via watchlist selector modal
            if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'w' || e.key === 'W')) {
                e.preventDefault();
                e.stopPropagation();
                const sym = document.getElementById('tvk-header-symbol')?.textContent?.trim() || _currentSymbol;
                window.quickAddSymbolToOpenTvkWatchlist(sym);
                return;
            }
            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'w' || e.key === 'W')) {
                e.preventDefault();
                e.stopPropagation();
                const sym = document.getElementById('tvk-header-symbol')?.textContent?.trim() || _currentSymbol;
                if (typeof window.openWatchlistSelectorModal === 'function') {
                    window.openWatchlistSelectorModal(sym, null, null, e);
                } else {
                    const starBtn = document.getElementById('tvk-header-star');
                    if (starBtn) starBtn.click();
                }
                return;
            }

            // Ctrl+B: Toggle Watchlist Rail Collapsible (keeps Alt+B free for Supply/Demand Box)
            if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'b' || e.key === 'B')) {
                e.preventDefault();
                window.toggleTvkWatchlistRail();
                return;
            }

            // Alt+S: Journal Snapshot Screenshot
            if (e.altKey && !e.shiftKey && !e.ctrlKey && (e.key === 's' || e.key === 'S')) {
                e.preventDefault();
                window.triggerTvkScreenshot();
                return;
            }

            // Alt+A: Instantly create an alert at cursor price
            if (e.altKey && !e.shiftKey && (e.key === 'a' || e.key === 'A')) {
                e.preventDefault();
                window.createInstantTvkAlert();
                return;
            }

            // Alt+T: Trendline
            if (e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
                e.preventDefault();
                window.setTvkDrawingTool('trendline');
                return;
            }

            // Alt+J: Horizontal Ray
            if (e.altKey && !e.shiftKey && (e.key === 'j' || e.key === 'J')) {
                e.preventDefault();
                window.setTvkDrawingTool('ray');
                return;
            }

            // Alt+H: Horizontal Line
            if (e.altKey && !e.shiftKey && (e.key === 'h' || e.key === 'H')) {
                e.preventDefault();
                window.setTvkDrawingTool('hline');
                return;
            }

            // Alt+F: Fibonacci Retracement
            if (e.altKey && !e.shiftKey && (e.key === 'f' || e.key === 'F')) {
                e.preventDefault();
                window.setTvkDrawingTool('fib');
                return;
            }

            // Alt+B: Supply / Demand Box
            if (e.altKey && !e.shiftKey && !e.ctrlKey && (e.key === 'b' || e.key === 'B')) {
                e.preventDefault();
                window.setTvkDrawingTool('box');
                return;
            }

            // Alt+C: Parallel Channel
            if (e.altKey && !e.shiftKey && (e.key === 'c' || e.key === 'C')) {
                e.preventDefault();
                window.setTvkDrawingTool('channel');
                return;
            }

            // Alt+N: Text Callout Note Box
            if (e.altKey && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {
                e.preventDefault();
                window.setTvkDrawingTool('text');
                return;
            }

            // Alt+K: Pin Note Box to Specific Candle
            if (e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
                e.preventDefault();
                window.startTvkCandleNoteMode();
                return;
            }

            // Alt+V: Anchored VWAP
            if (e.altKey && !e.shiftKey && (e.key === 'v' || e.key === 'V')) {
                e.preventDefault();
                window.armAnchoredVwapTool();
                return;
            }

            // Alt+R: Risk / Reward Position Sizer
            if (e.altKey && !e.shiftKey && (e.key === 'r' || e.key === 'R')) {
                e.preventDefault();
                window.openTvkRrTool();
                return;
            }

            // Alt+P: Daily Bar Replay Mode
            if (e.altKey && !e.shiftKey && (e.key === 'p' || e.key === 'P')) {
                e.preventDefault();
                window.toggleTvkBarReplayMode();
                return;
            }

            // Alt+M: Price & Date Range Measuring Tool (%, Range, Bars, Days)
            if (e.altKey && !e.shiftKey && !e.ctrlKey && (e.key === 'm' || e.key === 'M')) {
                e.preventDefault();
                window.toggleTvkMeasureTool();
                return;
            }

            // Escape: Clear Measure Tool overlay if active
            if (e.key === 'Escape' && (_measureArmed || _measureLocked || _measureAnchor)) {
                clearTvkMeasureOverlay(true);
            }

            // Drawing Undo (Ctrl+Z) & Redo (Ctrl+Y / Ctrl+Shift+Z)
            if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
                if (!isTextInput) {
                    e.preventDefault();
                    window.undoTvkDrawing();
                    return;
                }
            }
            if ((e.ctrlKey || e.metaKey) && !e.altKey && ((e.key === 'y' || e.key === 'Y') || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) {
                if (!isTextInput) {
                    e.preventDefault();
                    window.redoTvkDrawing();
                    return;
                }
            }

            // Replay Step Forward / Back (ArrowRight / ArrowLeft when in active Bar Replay)
            if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && typeof _replayFullBars !== 'undefined' && _replayFullBars !== null) {
                if (!isTextInput) {
                    e.preventDefault();
                    window.stepTvkReplayBar(e.key === 'ArrowRight' ? 1 : -1);
                    return;
                }
            }

            // Alt+L: Toggle Logarithmic scale
            if (e.altKey && !e.shiftKey && (e.key === 'l' || e.key === 'L')) {
                e.preventDefault();
                window.toggleTvkLogScale();
                return;
            }

            // Alt+0: Reset auto scale
            if (e.altKey && !e.shiftKey && e.key === '0') {
                e.preventDefault();
                window.resetTvkAutoScale();
                return;
            }

            // Spacebar / Shift+Spacebar: Flip stocks sequentially in watchlist
            if (e.code === 'Space' && !isTextInput) {
                e.preventDefault();
                window.navigateTvkWatchlist(e.shiftKey ? -1 : 1);
                return;
            }

            // Shift+Delete or Delete: Remove hovered/active symbol from custom or flagged watchlist (after alert/drawing delete priority)
            const deleteTargetFromWl = () => {
                if (!isEditableOrderWatchlist()) return false;
                const targetSym = String(_hoveredWlSymbol || _currentSymbol || '').toUpperCase().trim();
                if (!targetSym) return false;
                const editableArr = getActiveEditableListArray(_activeWatchlistName) || [];
                if (!editableArr.some(x => String(x).toUpperCase().trim() === targetSym)) return false;

                let nextNeighborSym = null;
                if (targetSym === _currentSymbol && Array.isArray(_filteredWatchlist) && _filteredWatchlist.length > 1) {
                    const idx = _filteredWatchlist.findIndex(s => String(s.symbol || '').toUpperCase().trim() === targetSym);
                    if (idx !== -1) {
                        const neighbor = _filteredWatchlist[idx + 1] || _filteredWatchlist[idx - 1];
                        if (neighbor && neighbor.symbol) nextNeighborSym = String(neighbor.symbol).toUpperCase().trim();
                    }
                }
                window.removeTvkWlItemFromList(targetSym);
                _hoveredWlSymbol = null;
                if (nextNeighborSym && nextNeighborSym !== targetSym) {
                    window.selectTvkStock(nextNeighborSym);
                }
                return true;
            };

            if (e.shiftKey && e.key === 'Delete' && !isTextInput) {
                if (deleteTargetFromWl()) {
                    e.preventDefault();
                    return;
                }
            }

            // Bare Delete / Backspace: Delete hovered/selected alert OR active drawing OR watchlist item (Delete key)
            if (!e.shiftKey && (e.key === 'Delete' || e.key === 'Backspace') && !isTextInput) {
                const activeEl = document.activeElement;
                const inAlertsList = activeEl && activeEl.closest('#tvk-global-alerts-list');
                const alertTarget = _hoveredGlobalAlert || ((inAlertsList || _lastNavContext === 'alerts') ? _selectedGlobalAlert : null);
                if (alertTarget && alertTarget.id && (e.key === 'Delete' || inAlertsList)) {
                    e.preventDefault();
                    e.stopPropagation();
                    window.deleteTvkGlobalAlert(alertTarget.id, alertTarget.type, alertTarget.symbol);
                    return;
                }
                if (_selectedDrawingId) {
                    e.preventDefault();
                    window.deleteActiveTvkDrawing();
                    return;
                }
                if (e.key === 'Delete' && deleteTargetFromWl()) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
            }

            // Quick type on chart stage: numbers switch timeframes, letters search symbol
            // Guard against Interval / Quick-Search modals being open so rapid typing (e.g. '1' then 'm') never leaks or duplicates
            const intModalEl = document.getElementById('tvk-interval-dialog');
            const cqsModalEl = document.getElementById('tvk-chart-quick-search');
            const intInputEl = document.getElementById('tvk-interval-input');
            const cqsInputEl = document.getElementById('tvk-cqs-input');
            const intOpen = intModalEl && intModalEl.style.display !== 'none';
            const cqsOpen = cqsModalEl && cqsModalEl.style.display !== 'none';

            if (intOpen && intInputEl && document.activeElement !== intInputEl) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    const tf = parseIntervalInput(intInputEl.value);
                    window.closeTvkIntervalModal();
                    window.setTvkTimeframe(tf);
                    return;
                }
                if (e.key === 'Backspace') {
                    e.preventDefault();
                    e.stopPropagation();
                    intInputEl.value = intInputEl.value.slice(0, -1);
                    intInputEl.focus({ preventScroll: true });
                    return;
                }
                if (e.key.length === 1 && /^[a-zA-Z0-9]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) {
                    e.preventDefault();
                    e.stopPropagation();
                    intInputEl.value += e.key;
                    intInputEl.focus({ preventScroll: true });
                    intInputEl.setSelectionRange(intInputEl.value.length, intInputEl.value.length);
                    return;
                }
            }

            if (cqsOpen && cqsInputEl && document.activeElement !== cqsInputEl) {
                if (e.key === 'Backspace') {
                    e.preventDefault();
                    e.stopPropagation();
                    cqsInputEl.value = cqsInputEl.value.slice(0, -1);
                    cqsInputEl.focus({ preventScroll: true });
                    onTvkChartQuickSearchInput(cqsInputEl.value);
                    return;
                }
                if (e.key.length === 1 && /^[a-zA-Z0-9&-]$/.test(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey) {
                    e.preventDefault();
                    e.stopPropagation();
                    cqsInputEl.value += e.key.toUpperCase();
                    cqsInputEl.focus({ preventScroll: true });
                    cqsInputEl.setSelectionRange(cqsInputEl.value.length, cqsInputEl.value.length);
                    onTvkChartQuickSearchInput(cqsInputEl.value);
                    return;
                }
            }

        if (!intOpen && !cqsOpen && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !e.ctrlKey && !e.altKey && !e.metaKey) {
            if (/[0-9]/.test(e.key)) {
                e.preventDefault();
                e.stopPropagation();
                window.openTvkIntervalModal(e.key);
                return;
            }
            if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
                e.preventDefault();
                e.stopPropagation();
                openTvkChartQuickSearch(e.key.toUpperCase());
                return;
            }
        }

            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const delta = e.key === 'ArrowDown' ? 1 : -1;
                const inAlerts = document.activeElement && document.activeElement.closest('#tvk-global-alerts-list');
                if (!e.altKey && (inAlerts || _lastNavContext === 'alerts')) {
                    if (typeof window.navigateTvkAlerts === 'function') window.navigateTvkAlerts(delta);
                } else if (e.altKey && _currentSymbol) {
                    window.moveTvkWlItem(_currentSymbol, delta);
                } else {
                    window.navigateTvkWatchlist(delta);
                }
            }
        });
        }

        // Interval input listener
        const intInput = document.getElementById('tvk-interval-input');
        if (intInput && !intInput._tvkIntBound) {
            intInput._tvkIntBound = true;
            intInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    const tf = parseIntervalInput(intInput.value);
                    window.closeTvkIntervalModal();
                    window.setTvkTimeframe(tf);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    window.closeTvkIntervalModal();
                }
            });
        }

        setupTvkDrawingEvents();
        bindWatchlistCsvPasteHandlers();
    }

    // =========================================================================
    // 10. TIMEFRAME INTERVAL SWITCHER MODAL
    // =========================================================================

    function parseIntervalInput(val) {
        const raw = (val || '').trim();
        if (!raw) return '1D';
        const clean = raw.toLowerCase();
        // '1m' / '1M' / 'M' opens 1-Month ('1M'); '1' or '1min' opens 1-Minute ('1m')
        if (clean === '1' || clean === '1min') return '1m';
        if (clean === 'm' || clean === '1m' || clean === '1mo' || clean === 'month' || clean === 'monthly') return '1M';
        if (clean === '3' || clean === '3m') return '3m';
        if (clean === '5' || clean === '5m' || clean === '5min') return '5m';
        if (clean === '15' || clean === '15m') return '15m';
        if (clean === '30' || clean === '30m') return '30m';
        if (clean === '60' || clean === '1h' || clean === '60m' || clean === 'h') return '1h';
        if (clean === '75' || clean === '75m') return '75m';
        if (clean === '125' || clean === '125m') return '125m';
        if (clean === 'd' || clean === '1d' || clean === 'day' || clean === 'daily') return '1D';
        if (clean === 'w' || clean === '1w' || clean === 'week' || clean === 'weekly') return '1W';
        if (/^\d+$/.test(clean)) {
            const num = parseInt(clean, 10);
            if (num <= 2) return '1m';
            if (num <= 4) return '3m';
            if (num <= 10) return '5m';
            if (num <= 22) return '15m';
            if (num <= 45) return '30m';
            if (num <= 67) return '1h';
            if (num <= 100) return '75m';
            if (num <= 180) return '125m';
            return '1D';
        }
        return '1D';
    }

    window.openTvkIntervalModal = function (initialKey = '') {
        const modal = document.getElementById('tvk-interval-dialog');
        const input = document.getElementById('tvk-interval-input');
        if (!modal || !input) return;
        // Close Quick Symbol Search if open so fast keystrokes cannot cross-fire
        closeTvkChartQuickSearch();
        modal.style.display = 'flex';
        input.value = initialKey;
        setTimeout(() => {
            if (modal.style.display === 'none') return;
            input.focus({ preventScroll: true });
            input.setSelectionRange(input.value.length, input.value.length);
        }, 0);
    };

    window.closeTvkIntervalModal = function () {
        const modal = document.getElementById('tvk-interval-dialog');
        if (modal) modal.style.display = 'none';
    };

    // =========================================================================
    // 11. TRADINGVIEW DRAWING TOOLS SUITE & LIVE TRENDLINE ALERTS (Task 7)
    // =========================================================================

    let _currentDrawingTool = 'cursor';
    let _tvkDrawings = [];
    let _selectedDrawingId = null;
    let _drawingInProgress = null;
    let _dragState = null;
    let _isMagnetMode = false;
    const _drawingUndoStack = [];
    const _drawingRedoStack = [];

    function pushDrawingUndoState() {
        _drawingUndoStack.push(JSON.stringify(_tvkDrawings || []));
        if (_drawingUndoStack.length > 50) _drawingUndoStack.shift();
        _drawingRedoStack.length = 0;
    }

    window.undoTvkDrawing = function () {
        if (!_drawingUndoStack.length) return;
        _drawingRedoStack.push(JSON.stringify(_tvkDrawings || []));
        _tvkDrawings = JSON.parse(_drawingUndoStack.pop());
        if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
        if (typeof mountSavedAvwaps === 'function') mountSavedAvwaps();
        saveTvkDrawingsForSymbol(_currentSymbol);
        renderTvkDrawings();
    };

    window.redoTvkDrawing = function () {
        if (!_drawingRedoStack.length) return;
        _drawingUndoStack.push(JSON.stringify(_tvkDrawings || []));
        _tvkDrawings = JSON.parse(_drawingRedoStack.pop());
        if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
        if (typeof mountSavedAvwaps === 'function') mountSavedAvwaps();
        saveTvkDrawingsForSymbol(_currentSymbol);
        renderTvkDrawings();
    };

    window.toggleTvkMagnetMode = function () {
        _isMagnetMode = !_isMagnetMode;
        const btn = document.getElementById('tvk-tool-magnet');
        if (btn) btn.classList.toggle('active', _isMagnetMode);
        if (typeof showTvkToast === 'function') {
            showTvkToast(_isMagnetMode ? 'Magnet Mode ON (Snap to OHLC Wick)' : 'Magnet Mode OFF');
        }
    };

    function applyDrawingMagnetSnap(x, y, isMagnetActive) {
        const series = getActivePriceSeries();
        if (!series || !_tvkChart) return { x, y, price: null, time: null };

        const rawPrice = series.coordinateToPrice(y);
        const rawLogical = _tvkChart.timeScale().coordinateToLogical(x);
        if (rawPrice == null || rawLogical == null || !_currentBars || !_currentBars.length) {
            return { x, y, price: rawPrice, time: null };
        }

        if (!isMagnetActive && !_isMagnetMode) {
            let t = _tvkChart.timeScale().coordinateToTime(x);
            if (!t && rawLogical != null && _currentBars.length > 0) {
                const bIdx = Math.max(0, Math.min(_currentBars.length - 1, Math.round(rawLogical)));
                t = _currentBars[bIdx] ? (_currentBars[bIdx].time || _currentBars[bIdx].date) : null;
            }
            return { x, y, price: Number(rawPrice.toFixed(2)), time: t };
        }

        const idx = Math.max(0, Math.min(_currentBars.length - 1, Math.round(rawLogical)));
        const bar = _currentBars[idx];
        if (!bar) return { x, y, price: rawPrice, time: null };

        const wickCandidates = [
            { p: bar.high, y: series.priceToCoordinate(bar.high) },
            { p: bar.low, y: series.priceToCoordinate(bar.low) },
            { p: bar.open, y: series.priceToCoordinate(bar.open) },
            { p: bar.close, y: series.priceToCoordinate(bar.close) }
        ].filter(c => c.y != null);

        let closest = wickCandidates[0];
        let minDy = Math.abs(y - closest.y);
        for (let i = 1; i < wickCandidates.length; i++) {
            const dy = Math.abs(y - wickCandidates[i].y);
            if (dy < minDy) {
                minDy = dy;
                closest = wickCandidates[i];
            }
        }

        const barX = _tvkChart.timeScale().logicalToCoordinate(idx);
        if (minDy <= 28 && barX != null) {
            return { x: barX, y: closest.y, price: Number(closest.p.toFixed(2)), time: bar.time };
        }
        return { x, y, price: Number(rawPrice.toFixed(2)), time: bar.time };
    }

    async function loadTvkDrawingsForSymbol(sym, expectedGen, signal) {
        if (!sym) return [];
        const clean = sym.toUpperCase();
        try {
            const res = await fetch(`/api/tvk/drawings/${encodeURIComponent(clean)}`, signal ? { signal } : undefined);
            if (expectedGen != null && expectedGen !== _renderGen) return _tvkDrawings;
            if (res.ok) {
                const json = await res.json();
                if (expectedGen != null && expectedGen !== _renderGen) return _tvkDrawings;
                if (Array.isArray(json.drawings)) {
                    _tvkDrawings = json.drawings;
                    localStorage.setItem(`tvk_drawings_${clean}`, JSON.stringify(_tvkDrawings));
                    _selectedDrawingId = null;
                    hideFloatingToolbar();
                    mountSavedAvwaps();
                    return _tvkDrawings;
                }
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return _tvkDrawings;
        }

        try {
            const raw = localStorage.getItem(`tvk_drawings_${clean}`);
            _tvkDrawings = raw ? JSON.parse(raw) : [];
            _selectedDrawingId = null;
            hideFloatingToolbar();
            if (_tvkDrawings.length > 0) {
                saveTvkDrawingsForSymbol(clean);
            }
        } catch (e) {
            _tvkDrawings = [];
        }
        mountSavedAvwaps();
        return _tvkDrawings;
    }
    window.loadTvkDrawingsForSymbol = loadTvkDrawingsForSymbol;

    function mountSavedAvwaps() {
        if (!Array.isArray(_tvkDrawings)) return;
        _tvkDrawings.forEach(d => {
            if (d && d.type === 'avwap' && d.t1) {
                window.addAnchoredVwapAtTime(d.t1, false);
            }
        });
    }

    function saveTvkDrawingsForSymbol(sym) {
        if (!sym) return;
        const clean = sym.toUpperCase();
        try {
            localStorage.setItem(`tvk_drawings_${clean}`, JSON.stringify(_tvkDrawings));
            fetch(`/api/tvk/drawings/${encodeURIComponent(clean)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ drawings: _tvkDrawings || [] })
            }).catch(() => {});
        } catch (e) {
            console.error('[TV-Killer] Failed to save drawings:', e);
        }
    }

    window.startTvkCandleNoteMode = function () {
        if (_currentDrawingTool === 'callout') {
            window.setTvkDrawingTool('cursor');
            return;
        }
        window.setTvkDrawingTool('callout');
        showTvkToast('Click any candle on the chart to mark it & pin a Note Box (Esc to cancel · Alt+N for free text)', 2600);
    };

    window.createTvkCandleNoteAt = async function (anchorTime, anchorPrice, rawX, rawY, pinToCandle = true) {
        if (!_tvkChart || anchorPrice == null) return;
        const labelDt = typeof anchorTime === 'number'
            ? new Date((anchorTime - IST_OFFSET_SEC) * 1000).toISOString().slice(0, 10)
            : String(anchorTime || '');
        const title = pinToCandle
            ? `Pin Note to Candle (${labelDt} @ ₹${Number(anchorPrice).toFixed(2)}):`
            : `Write Chart Note @ ₹${Number(anchorPrice).toFixed(2)}:`;
        const text = await openTvkInlinePrompt(title, '', 4);
        if (!text || !text.trim()) {
            window.setTvkDrawingTool('cursor');
            return;
        }
        let p2 = { time: anchorTime, price: Number(anchorPrice.toFixed(2)) };
        if (pinToCandle) {
            const c = coordsToPoint(Math.max(40, (rawX || 260) + 42), Math.max(28, (rawY || 220) - 62));
            if (c && c.price != null) {
                p2 = { time: c.time || anchorTime, price: c.price };
            } else {
                p2 = { time: anchorTime, price: Number((anchorPrice * 1.04).toFixed(2)) };
            }
        }
        pushDrawingUndoState();
        const newD = {
            id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            type: pinToCandle ? 'callout' : 'text',
            symbol: _currentSymbol,
            timeframe: _currentTimeframe,
            p1: { time: anchorTime, price: Number(anchorPrice.toFixed(2)) },
            p2: p2,
            text: text.trim(),
            color: pinToCandle ? '#38bdf8' : '#f8fafc',
            width: 2,
            style: 'solid'
        };
        _tvkDrawings.push(newD);
        _selectedDrawingId = newD.id;
        saveTvkDrawingsForSymbol(_currentSymbol);
        window.setTvkDrawingTool('cursor');
        renderTvkDrawings();
        showFloatingToolbarForDrawing(newD);
    };

    window.editTvkNoteById = async function (id) {
        const d = (_tvkDrawings || []).find(x => x.id === id);
        if (!d || (d.type !== 'text' && d.type !== 'callout')) return;
        const title = d.type === 'callout' ? 'Edit Candle Note Box:' : 'Edit Chart Text Box:';
        const updated = await openTvkInlinePrompt(title, d.text || '', 4);
        if (updated === null) return;
        const clean = updated.trim();
        if (!clean) return;
        pushDrawingUndoState();
        d.text = clean;
        saveTvkDrawingsForSymbol(_currentSymbol);
        renderTvkDrawings();
        showFloatingToolbarForDrawing(d);
    };

    window.editSelectedTvkNote = function () {
        if (_selectedDrawingId) window.editTvkNoteById(_selectedDrawingId);
    };

    window.setTvkDrawingTool = function (tool) {
        _currentDrawingTool = tool;
        _drawingInProgress = null;
        document.querySelectorAll('#tvk-drawing-toolbar .tvk-draw-btn').forEach(btn => {
            btn.classList.toggle('active', btn.id === `tvk-tool-${tool}`);
        });
        const pinBtn = document.getElementById('tvk-btn-pin-note');
        if (pinBtn) pinBtn.classList.toggle('active', tool === 'callout' || tool === 'text');

        const stage = document.getElementById('tvk-chart-stage');
        const svg = document.getElementById('tvk-drawings-svg');
        if (stage) {
            stage.style.cursor = (tool === 'cursor') ? 'default' : 'crosshair';
        }
        if (svg) {
            svg.style.pointerEvents = (tool === 'cursor') ? 'none' : 'all';
        }

        if (tool === 'cursor') {
            _selectedDrawingId = null;
            hideFloatingToolbar();
            renderTvkDrawings();
            return;
        }

        // Instant placement if cursor is hovering over chart
        if ((tool === 'ray' || tool === 'hline') && _tvkHoverPrice != null && _currentBars && _currentBars.length > 0) {
            pushDrawingUndoState();
            const lastBar = _currentBars[_currentBars.length - 1];
            const pTime = _tvkHoverTime || (lastBar ? (lastBar.time || lastBar.date) : null);
            const newDrawing = {
                id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                type: tool,
                symbol: _currentSymbol,
                timeframe: _currentTimeframe,
                p1: { time: pTime, price: Number(_tvkHoverPrice.toFixed(2)) },
                p2: { time: pTime, price: Number(_tvkHoverPrice.toFixed(2)) },
                color: '#2962ff',
                width: 2,
                style: 'solid',
                extended: true
            };
            _tvkDrawings.push(newDrawing);
            saveTvkDrawingsForSymbol(_currentSymbol);
            _selectedDrawingId = newDrawing.id;
            window.setTvkDrawingTool('cursor');
            renderTvkDrawings();
            showFloatingToolbarForDrawing(newDrawing);
            showTvkToast(`${tool === 'ray' ? 'Horizontal Ray' : 'Horizontal Line'} placed at cursor (₹${Number(_tvkHoverPrice.toFixed(2))})`, 1500);
        }
    };

    window.cancelTvkDrawingMode = function () {
        _drawingInProgress = null;
        _selectedDrawingId = null;
        hideFloatingToolbar();
        window.setTvkDrawingTool('cursor');
        renderTvkDrawings();
    };

    window.deleteActiveTvkDrawing = function () {
        if (!_selectedDrawingId) return;
        pushDrawingUndoState();
        _tvkDrawings = _tvkDrawings.filter(d => d.id !== _selectedDrawingId);
        _selectedDrawingId = null;
        if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
        if (typeof mountSavedAvwaps === 'function') mountSavedAvwaps();
        saveTvkDrawingsForSymbol(_currentSymbol);
        hideFloatingToolbar();
        renderTvkDrawings();
    };

    window.clearAllTvkDrawings = function () {
        if (!_tvkDrawings.length) return;
        if (confirm(`Clear all ${_tvkDrawings.length} drawing(s) on ${_currentSymbol}?`)) {
            pushDrawingUndoState();
            _tvkDrawings = [];
            _selectedDrawingId = null;
            if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
            if (typeof mountSavedAvwaps === 'function') mountSavedAvwaps();
            saveTvkDrawingsForSymbol(_currentSymbol);
            hideFloatingToolbar();
            renderTvkDrawings();
        }
    };

    window.setTvkActiveDrawingColor = function (color) {
        const d = _tvkDrawings.find(x => x.id === _selectedDrawingId);
        if (d) {
            pushDrawingUndoState();
            d.color = color;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
        }
    };

    window.setTvkActiveDrawingWidth = function (w) {
        const d = _tvkDrawings.find(x => x.id === _selectedDrawingId);
        if (d) {
            pushDrawingUndoState();
            d.width = w;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
        }
    };

    window.setTvkActiveDrawingStyle = function (style) {
        const d = _tvkDrawings.find(x => x.id === _selectedDrawingId);
        if (d) {
            pushDrawingUndoState();
            d.style = style;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
        }
    };

    window.toggleTvkActiveDrawingExtend = function () {
        const d = _tvkDrawings.find(x => x.id === _selectedDrawingId);
        if (d) {
            pushDrawingUndoState();
            d.extended = !d.extended;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
        }
    };

    window.armAlertOnSelectedTrendline = async function (drawingObj) {
        if (!drawingObj || !['trendline', 'ray', 'hline'].includes(drawingObj.type)) return;
        const isIntra = getIntervalSeconds(_currentTimeframe) > 0;
        const toUtcEpoch = (t) => {
            if (typeof t === 'number') {
                const sec = t > 1e11 ? Math.floor(t / 1000) : Math.floor(t);
                return isIntra ? (sec - IST_OFFSET_SEC) : sec;
            }
            return Math.floor(Date.parse(String(t)) / 1000) || Math.floor(Date.now() / 1000);
        };

        const t1 = toUtcEpoch(drawingObj.p1?.time);
        const p1 = Number(drawingObj.p1?.price);
        let t2 = toUtcEpoch(drawingObj.p2?.time);
        let p2 = Number(drawingObj.p2?.price);
        if (drawingObj.type === 'hline') {
            t2 = t1 + 86400;
            p2 = p1;
        } else if (drawingObj.type === 'ray') {
            t2 = t1 + 86400 * 30;
        }

        const note = await openTvkInlinePrompt(`Enter note for trendline alert on ${_currentSymbol}:`, `Breakout / Retest`, 1);
        if (note === null) return;

        const liveCmp = typeof getCurrentLiveLtp === 'function' ? getCurrentLiveLtp() : (_currentBars.length ? _currentBars[_currentBars.length - 1].close : p1);
        try {
            const res = await fetch('/api/tvk/trendline_alerts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    symbol: _currentSymbol,
                    drawing_id: drawingObj.id,
                    t1_epoch: t1,
                    p1: p1,
                    t2_epoch: t2,
                    p2: p2,
                    timeframe: _currentTimeframe,
                    is_log_scale: !!_isLogScale,
                    current_price: liveCmp,
                    note: note || `Trendline Breakout Alert (${_currentSymbol})`
                })
            });
            if (res.ok) {
                const json = await res.json();
                const created = json.alert || json;
                drawingObj.hasAlert = true;
                drawingObj.alertId = created.id || null;
                saveTvkDrawingsForSymbol(_currentSymbol);
                renderTvkDrawings();
                if (typeof window.refreshTvkGlobalAlertsDock === 'function') window.refreshTvkGlobalAlertsDock();
                showTvkToast(`Alert Armed for ${_currentSymbol} @ Rs ${Number(created.projected_price || p2).toFixed(2)}`);
            }
        } catch (e) {
            console.error('[TVK-Alert] Failed to arm trendline alert:', e);
        }
    };

    window.armAlertFromFloatingToolbar = function () {
        if (!_selectedDrawingId) return;
        const d = _tvkDrawings.find(x => x.id === _selectedDrawingId);
        if (d) window.armAlertOnSelectedTrendline(d);
    };

    function pointToCoords(pt) {
        if (!_tvkChart || !pt) return null;
        const series = getActivePriceSeries();
        if (!series) return null;
        let x = null;
        if (pt.time != null) {
            try {
                x = resolveDrawingTimeToX(pt.time);
            } catch (e) {
                x = null;
            }
        }
        let y = null;
        if (pt.price != null) {
            try {
                y = series.priceToCoordinate(pt.price);
            } catch (e) {
                y = null;
            }
        }
        return { x, y };
    }

    function coordsToPoint(x, y) {
        if (!_tvkChart) return null;
        const series = getActivePriceSeries();
        if (!series) return null;
        let time = null;
        let price = null;
        try {
            time = _tvkChart.timeScale().coordinateToTime(x);
        } catch (e) {}
        try {
            price = series.coordinateToPrice(y);
        } catch (e) {}
        if (price != null) price = Number(price.toFixed(2));
        return { time, price };
    }

    
    window.toggleAllTvkDrawingsVisibility = function () {
        _drawingsHidden = !_drawingsHidden;
        const svg = document.getElementById('tvk-drawings-svg');
        if (svg) svg.style.display = _drawingsHidden ? 'none' : 'block';
        if (Array.isArray(_avwapSeriesList)) {
            _avwapSeriesList.forEach(s => s && s.applyOptions && s.applyOptions({ visible: !_drawingsHidden }));
        }
        const btn = document.getElementById('tvk-btn-eye-drawings');
        if (btn) btn.classList.toggle('active', !_drawingsHidden);
        showTvkToast(_drawingsHidden ? 'Drawings Hidden (Alt+Shift+H to restore)' : 'Drawings Visible');
    };

    window.toggleTvkObjectTreePopover = function (forceState) {
        const pop = document.getElementById('tvk-object-tree-popover');
        if (!pop) return;
        const isShow = forceState !== undefined ? forceState : pop.style.display === 'none';
        pop.style.display = isShow ? 'block' : 'none';
        if (isShow) window.renderTvkObjectTree();
    };

    window.renderTvkObjectTree = function () {
        const listEl = document.getElementById('tvk-object-tree-list');
        if (!listEl) return;
        const items = (_tvkDrawings || []);
        if (!items.length) {
            listEl.innerHTML = `<div style="padding:10px; color:#64748b; font-size:11px; text-align:center;">No drawings on ${_currentSymbol}.</div>`;
            return;
        }
        listEl.innerHTML = items.map(d => {
            const pVal = d.p1?.price || d.p1 || 0;
            const snippet = (d.text || '').replace(/\s+/g, ' ').slice(0, 22);
            const labelType = d.type === 'callout' ? 'PIN NOTE' : (d.type === 'text' ? 'TEXT' : (d.type || '').toUpperCase());
            return `
            <div class="tvk-obj-row">
                <span class="tvk-color-dot" style="background:${d.color || '#2962ff'};"></span>
                <span style="flex:1; font-size:11.5px; color:#e2e8f0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${labelType} ${pVal ? '@ ₹' + Number(pVal).toFixed(1) : ''}${snippet ? ' · ' + escapeHtml(snippet) : ''}</span>
                ${(d.type === 'callout' || d.type === 'text') ? `<button class="tvk-wl-icon-btn" onclick="window.editTvkNoteById('${d.id}')" title="Edit Note">✎</button>` : ''}
                <button class="tvk-wl-icon-btn" onclick="window.toggleSingleDrawingLock('${d.id}')" title="${d.locked ? 'Unlock' : 'Lock'}">${d.locked ? '🔒' : '🔓'}</button>
                <button class="tvk-wl-icon-btn" onclick="window.toggleSingleDrawingHide('${d.id}')" title="${d.hidden ? 'Show' : 'Hide'}">${d.hidden ? '🚫' : '👁'}</button>
                <button class="tvk-wl-icon-btn" style="color:#f23645;" onclick="window.deleteSingleDrawing('${d.id}')" title="Delete">×</button>
            </div>
            `;
        }).join('');
    };

    window.toggleSingleDrawingLock = function (id) {
        const d = (_tvkDrawings || []).find(x => x.id === id);
        if (d) {
            d.locked = !d.locked;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
            window.renderTvkObjectTree();
        }
    };

    window.toggleSingleDrawingHide = function (id) {
        const d = (_tvkDrawings || []).find(x => x.id === id);
        if (d) {
            d.hidden = !d.hidden;
            saveTvkDrawingsForSymbol(_currentSymbol);
            renderTvkDrawings();
            window.renderTvkObjectTree();
        }
    };

    window.deleteSingleDrawing = function (id) {
        pushDrawingUndoState();
        _tvkDrawings = (_tvkDrawings || []).filter(x => x.id !== id);
        if (typeof clearAvwapSeries === 'function') clearAvwapSeries();
        if (typeof mountSavedAvwaps === 'function') mountSavedAvwaps();
        saveTvkDrawingsForSymbol(_currentSymbol);
        renderTvkDrawings();
        window.renderTvkObjectTree();
    };

    function renderTvkDrawings() {
        const svg = document.getElementById('tvk-drawings-svg');
        const series = getActivePriceSeries();
        if (!svg || !_tvkChart || !series) return;
        if ((!_tvkDrawings || _tvkDrawings.length === 0) && !_drawingInProgress) {
            if (svg.childElementCount > 0) svg.innerHTML = '';
            return;
        }

        const width = svg._cachedW || (svg._cachedW = svg.clientWidth || 800);
        const height = svg._cachedH || (svg._cachedH = svg.clientHeight || 500);
        if (svg.getAttribute('viewBox') !== `0 0 ${width} ${height}`) {
            svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        }

        let html = '';

        _tvkDrawings.forEach(d => {
            if (!d || d.type === 'avwap' || d.hidden) return; // AVWAP handled by series
            const isSel = d.id === _selectedDrawingId;
            const strokeColor = d.color || '#2962ff';
            const strokeW = d.width || 2;
            const dashStyle = (d.style === 'dashed') ? 'stroke-dasharray="6,4"' : '';

            if (d.type === 'hline') {
                const y = series.priceToCoordinate(d.p1.price);
                if (y != null && !isNaN(y)) {
                    html += `<line class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;
                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${Math.round(width / 2)}" cy="${y}" r="5" />`;
                    }
                }
            } else if (d.type === 'ray') {
                const y = series.priceToCoordinate(d.p1.price);
                if (y != null && !isNaN(y)) {
                    let startX = 0;
                    if (d.p1.time != null) {
                        const tx = resolveDrawingTimeToX(d.p1.time);
                        if (tx != null && !isNaN(tx)) startX = tx;
                    }
                    html += `<line class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x1="${startX}" y1="${y}" x2="${width}" y2="${y}" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;
                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${startX}" cy="${y}" r="5" />`;
                    }
                }
            } else if (d.type === 'fib') {
                const c1 = pointToCoords(d.p1);
                const c2 = pointToCoords(d.p2);
                if (c1 && c2 && c1.y != null && c2.y != null) {
                    const minX = Math.min(c1.x != null ? c1.x : 0, c2.x != null ? c2.x : width);
                    const maxX = Math.max(c1.x != null ? c1.x : 0, c2.x != null ? c2.x : width);
                    const xLeft = d.extended ? 0 : minX;
                    const xRight = d.extended ? width : Math.max(minX + 80, maxX);
                    const p1Price = d.p1.price;
                    const p2Price = d.p2.price;
                    const diff = p2Price - p1Price;
                    const FIB_LEVELS = [
                        { r: 0.0, clr: '#94a3b8' },
                        { r: 0.236, clr: '#f87171' },
                        { r: 0.382, clr: '#fb923c' },
                        { r: 0.5, clr: '#4ade80' },
                        { r: 0.618, clr: '#38bdf8' },
                        { r: 0.786, clr: '#a855f7' },
                        { r: 1.0, clr: '#94a3b8' }
                    ];
                    FIB_LEVELS.forEach(lvl => {
                        const lvlP = p1Price + diff * lvl.r;
                        const y = series.priceToCoordinate(lvlP);
                        if (y != null && !isNaN(y)) {
                            html += `<line class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x1="${xLeft}" y1="${y}" x2="${xRight}" y2="${y}" stroke="${lvl.clr}" stroke-width="1.2" ${dashStyle} />`;
                            html += `<text x="${xRight - 4}" y="${y - 3}" fill="${lvl.clr}" font-size="10" font-family="'JetBrains Mono', monospace" text-anchor="end">${lvl.r} (${lvlP.toFixed(2)})</text>`;
                        }
                    });
                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${c1.x != null ? c1.x : minX}" cy="${c1.y}" r="5" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p2" cx="${c2.x != null ? c2.x : maxX}" cy="${c2.y}" r="5" />`;
                    }
                }
            } else if (d.type === 'box') {
                const c1 = pointToCoords(d.p1);
                const c2 = pointToCoords(d.p2);
                if (c1 && c2 && c1.y != null && c2.y != null) {
                    const bx = Math.min(c1.x || 0, c2.x || width);
                    const by = Math.min(c1.y, c2.y);
                    const bw = Math.max(4, Math.abs((c2.x || width) - (c1.x || 0)));
                    const bh = Math.max(4, Math.abs(c2.y - c1.y));
                    html += `<rect class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="rgba(56, 189, 248, 0.12)" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;

                    // Box Depth% and N Bars auto-label
                    const p1 = Number(d.p1?.price || d.p1 || 0);
                    const p2 = Number(d.p2?.price || d.p2 || 0);
                    const maxP = Math.max(p1, p2);
                    const depthPct = maxP > 0 ? (Math.abs(p2 - p1) / maxP * 100) : 0;
                    let nBars = 0;
                    if (d.p1?.time && d.p2?.time && _currentBars.length) {
                        const t1 = String(d.p1.time).substring(0, 10);
                        const t2 = String(d.p2.time).substring(0, 10);
                        const i1 = _currentBars.findIndex(b => String(b.time || b.date).substring(0, 10) >= t1);
                        const i2 = _currentBars.findIndex(b => String(b.time || b.date).substring(0, 10) >= t2);
                        if (i1 >= 0 && i2 >= 0) nBars = Math.abs(i2 - i1) + 1;
                    }
                    const boxLabel = `Base: ${depthPct.toFixed(1)}%${nBars > 0 ? ` | ${nBars}b` : ''}`;
                    html += `<rect x="${bx + 4}" y="${by + 4}" width="${boxLabel.length * 7 + 10}" height="16" rx="3" fill="rgba(19, 23, 34, 0.85)" />`;
                    html += `<text x="${bx + 8}" y="${by + 16}" fill="#cbd5e1" font-size="10" font-family="'JetBrains Mono', monospace" font-weight="700">${boxLabel}</text>`;

                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${c1.x || bx}" cy="${c1.y}" r="5" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p2" cx="${c2.x || (bx + bw)}" cy="${c2.y}" r="5" />`;
                    }
                }
            } else if (d.type === 'channel') {
                const c1 = pointToCoords(d.p1);
                const c2 = pointToCoords(d.p2);
                if (c1 && c2 && c1.y != null && c2.y != null) {
                    const x1 = c1.x != null ? c1.x : 0;
                    const x2 = c2.x != null ? c2.x : width;
                    let y3_offset = 30;
                    if (d.p3 && d.p3.price != null) {
                        const c3 = pointToCoords(d.p3);
                        if (c3 && c3.y != null) y3_offset = c1.y - c3.y;
                    } else if (typeof d.channelOffset === 'number') {
                        y3_offset = d.channelOffset;
                    }
                    const y1_p = c1.y - y3_offset;
                    const y2_p = c2.y - y3_offset;
                    const y1_m = c1.y - y3_offset / 2;
                    const y2_m = c2.y - y3_offset / 2;

                    html += `<line class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x1="${x1}" y1="${c1.y}" x2="${x2}" y2="${c2.y}" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;
                    html += `<line class="tvk-draw-line" data-drawing-id="${d.id}" x1="${x1}" y1="${y1_p}" x2="${x2}" y2="${y2_p}" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;
                    html += `<line class="tvk-draw-line" data-drawing-id="${d.id}" x1="${x1}" y1="${y1_m}" x2="${x2}" y2="${y2_m}" stroke="${strokeColor}" stroke-width="1" stroke-dasharray="4,4" opacity="0.6" />`;
                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${x1}" cy="${c1.y}" r="5" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p2" cx="${x2}" cy="${c2.y}" r="5" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p3" cx="${(x1 + x2) / 2}" cy="${(y1_p + y2_p) / 2}" r="5" fill="#f59e0b" />`;
                    }
                }
            } else if (d.type === 'text' || d.type === 'callout') {
                const isCallout = d.type === 'callout';
                const c1 = pointToCoords(d.p1);
                const c2 = isCallout ? (pointToCoords(d.p2) || c1) : c1;
                if (c1 && c1.y != null) {
                    const wrapLines = (rawStr, maxChars = 34) => {
                        const out = [];
                        String(rawStr || 'Note').split(/\r?\n/).forEach(para => {
                            const words = para.split(/\s+/).filter(Boolean);
                            if (!words.length) { out.push(''); return; }
                            let cur = words[0];
                            for (let wi = 1; wi < words.length; wi++) {
                                if ((cur + ' ' + words[wi]).length <= maxChars) {
                                    cur += ' ' + words[wi];
                                } else {
                                    out.push(cur);
                                    cur = words[wi];
                                }
                            }
                            out.push(cur);
                        });
                        return out.slice(0, 8);
                    };

                    const lines = wrapLines(d.text || 'Note');
                    const maxLen = Math.max(8, ...lines.map(l => l.length));
                    const boxW = Math.min(290, Math.max(96, maxLen * 6.8 + 20));
                    const tagRowH = isCallout ? 15 : 0;
                    const lineH = 15;
                    const boxH = Math.max(26, tagRowH + lines.length * lineH + 12);

                    const rawBx = (c2 && c2.x != null ? c2.x : (c1.x != null ? c1.x + 40 : 120));
                    const rawBy = (c2 && c2.y != null ? c2.y : Math.max(20, c1.y - boxH - 18));
                    const bx = Math.max(8, Math.min(width - boxW - 10, rawBx));
                    const by = Math.max(8, Math.min(height - boxH - 10, rawBy));

                    const strokeCol = d.color || (isCallout ? '#38bdf8' : '#f8fafc');
                    const selCls = isSel ? 'selected' : '';
                    let candleMeta = '';
                    if (isCallout) {
                        const tRaw = d.p1?.time;
                        const dtLbl = typeof tRaw === 'number'
                            ? new Date((tRaw - IST_OFFSET_SEC) * 1000).toISOString().slice(0, 10)
                            : String(tRaw || '').slice(0, 10);
                        candleMeta = `${dtLbl ? dtLbl + ' · ' : ''}₹${Number(d.p1?.price || 0).toFixed(2)}`;
                    }

                    html += `<g class="tvk-draw-note-group ${selCls}" data-drawing-id="${d.id}">`;
                    if (isCallout && c1.x != null) {
                        // Connect candle pin (c1.x, c1.y) cleanly to nearest box perimeter center
                        const ax = (c1.x < bx) ? bx : ((c1.x > bx + boxW) ? (bx + boxW) : (bx + boxW / 2));
                        const ay = (c1.y < by) ? by : ((c1.y > by + boxH) ? (by + boxH) : (by + boxH / 2));
                        html += `<line class="tvk-draw-line" data-drawing-id="${d.id}" x1="${c1.x}" y1="${c1.y}" x2="${ax}" y2="${ay}" stroke="${strokeCol}" stroke-width="1.5" stroke-dasharray="3,2" />`;
                        html += `<circle cx="${c1.x}" cy="${c1.y}" r="8" fill="${strokeCol}" fill-opacity="0.20" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${c1.x}" cy="${c1.y}" r="4.5" style="fill:${strokeCol}; stroke:#0b0f19; stroke-width:1.6px;" />`;
                    }
                    html += `<rect class="tvk-note-rect tvk-draw-line ${selCls}" data-drawing-id="${d.id}" x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="5" fill="rgba(13, 18, 30, 0.94)" stroke="${strokeCol}" stroke-width="${isSel ? 2 : 1.25}" />`;
                    html += `<rect x="${bx}" y="${by}" width="3" height="${boxH}" rx="1.5" fill="${strokeCol}" />`;
                    if (isCallout && candleMeta) {
                        html += `<text x="${bx + 9}" y="${by + 13}" fill="${strokeCol}" font-size="9.5" font-family="'JetBrains Mono', monospace" font-weight="700" opacity="0.92">${escapeHtml(candleMeta)}</text>`;
                    }
                    lines.forEach((ln, li) => {
                        const ty = by + (isCallout ? 28 : 16) + li * lineH;
                        html += `<text x="${bx + 9}" y="${ty}" fill="#f1f5f9" font-size="11.5" font-family="'Inter', -apple-system, sans-serif" font-weight="500">${escapeHtml(ln)}</text>`;
                    });
                    if (isSel) {
                        const hKey = isCallout ? 'p2' : 'p1';
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="${hKey}" cx="${bx + boxW}" cy="${by}" r="4.5" />`;
                    }
                    html += `</g>`;
                }
            } else {
                // Trendline
                const c1 = pointToCoords(d.p1);
                const c2 = pointToCoords(d.p2);

                if (c1 && c2 && c1.y != null && c2.y != null) {
                    let x1 = c1.x != null ? c1.x : 0;
                    let x2 = c2.x != null ? c2.x : width;
                    let y1 = c1.y;
                    let y2 = c2.y;

                    if (d.extended && Math.abs(x2 - x1) > 2) {
                        const slope = (y2 - y1) / (x2 - x1);
                        if (x2 > x1) {
                            y2 = y1 + slope * (width - x1);
                            x2 = width;
                        }
                    }

                    html += `<line class="tvk-draw-line ${isSel ? 'selected' : ''}" data-drawing-id="${d.id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${strokeColor}" stroke-width="${strokeW}" ${dashStyle} />`;
                    if (isSel) {
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p1" cx="${x1}" cy="${y1}" r="5" />`;
                        html += `<circle class="tvk-draw-handle" data-drawing-id="${d.id}" data-handle="p2" cx="${x2}" cy="${y2}" r="5" />`;
                    }
                }
            }
        });

        // Drawing in progress preview
        if (_drawingInProgress) {
            const p1 = _drawingInProgress.p1;
            const p2 = _drawingInProgress.p2;
            const c1 = pointToCoords(p1);
            const c2 = pointToCoords(p2);
            if (c1 && c2 && c1.y != null && c2.y != null) {
                const x1 = c1.x != null ? c1.x : 0;
                const x2 = c2.x != null ? c2.x : width;
                if (_drawingInProgress.type === 'box') {
                    const bx = Math.min(x1, x2);
                    const by = Math.min(c1.y, c2.y);
                    const bw = Math.abs(x2 - x1);
                    const bh = Math.abs(c2.y - c1.y);
                    html += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="rgba(56, 189, 248, 0.12)" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="4,4" />`;
                } else {
                    html += `<line x1="${x1}" y1="${c1.y}" x2="${x2}" y2="${c2.y}" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4,4" />`;
                }
            }
        }

        svg.innerHTML = html;

        if (_selectedDrawingId) {
            const active = _tvkDrawings.find(d => d.id === _selectedDrawingId);
            if (active) showFloatingToolbarForDrawing(active);
        } else {
            hideFloatingToolbar();
        }
    }
    window.renderTvkDrawings = renderTvkDrawings;

    function showFloatingToolbarForDrawing(d) {
        const bar = document.getElementById('tvk-drawing-floating-toolbar');
        if (!bar) return;
        const c1 = pointToCoords(d.p1);
        const c2 = pointToCoords(d.p2);
        const midX = (c1?.x != null && c2?.x != null) ? (c1.x + c2.x) / 2 : (c1?.x || 200);
        const midY = (c1?.y != null && c2?.y != null) ? Math.min(c1.y, c2.y) : (c1?.y || 100);

        const stage = document.getElementById('tvk-chart-stage');
        const stageWidth = stage ? stage.clientWidth : 800;

        const left = Math.max(10, Math.min(stageWidth - 280, midX - 80));
        const top = Math.max(10, midY - 45);

        bar.style.left = `${left}px`;
        bar.style.top = `${top}px`;
        bar.style.display = 'flex';

        bar.querySelectorAll('.tvk-df-btn').forEach(btn => {
            if (btn.title === `${d.width}px`) btn.classList.add('active');
            else if (btn.title.includes('px')) btn.classList.remove('active');
        });
        const solidBtn = document.getElementById('tvk-df-style-solid');
        const dashBtn = document.getElementById('tvk-df-style-dashed');
        if (solidBtn) solidBtn.classList.toggle('active', d.style !== 'dashed');
        if (dashBtn) dashBtn.classList.toggle('active', d.style === 'dashed');
        const extBtn = document.getElementById('tvk-df-btn-extend');
        if (extBtn) extBtn.classList.toggle('active', !!d.extended);

        const alertBtn = document.getElementById('tvk-df-btn-alert');
        if (alertBtn) {
            alertBtn.style.display = ['trendline', 'ray', 'hline'].includes(d.type) ? 'inline-block' : 'none';
        }
        const editBtn = document.getElementById('tvk-df-btn-edit');
        if (editBtn) {
            editBtn.style.display = (d.type === 'text' || d.type === 'callout') ? 'inline-block' : 'none';
        }
    }

    function hideFloatingToolbar() {
        const bar = document.getElementById('tvk-drawing-floating-toolbar');
        if (bar) bar.style.display = 'none';
    }

    function setupTvkDrawingEvents() {
        const svg = document.getElementById('tvk-drawings-svg');
        const stage = document.getElementById('tvk-chart-stage');
        if (!svg || !stage) return;

        svg.addEventListener('pointerdown', async (e) => {
            const rect = svg.getBoundingClientRect();
            const rawX = e.clientX - rect.left;
            const rawY = e.clientY - rect.top;

            const snap = applyDrawingMagnetSnap(rawX, rawY, e.ctrlKey);
            const pt = { time: snap.time, price: snap.price };

            // 1. Check if clicked on a handle
            if (e.target.classList.contains('tvk-draw-handle')) {
                e.stopPropagation();
                const dId = e.target.dataset.drawingId;
                const d = _tvkDrawings.find(x => x.id === dId);
                if (d && d.locked) return;
                const hKey = e.target.dataset.handle;
                pushDrawingUndoState();
                _dragState = { type: 'handle', drawingId: dId, handleKey: hKey };
                return;
            }

            // 2. Check if clicked on a Note Box / Pin Callout (even in cursor mode)
            const noteGroup = e.target.closest ? e.target.closest('.tvk-draw-note-group') : null;
            if (noteGroup) {
                e.stopPropagation();
                const dId = noteGroup.dataset.drawingId;
                const d = _tvkDrawings.find(x => x.id === dId);
                if (!d) return;
                _selectedDrawingId = dId;
                showFloatingToolbarForDrawing(d);
                if (!d.locked) {
                    pushDrawingUndoState();
                    _dragState = {
                        type: 'note_move',
                        drawingId: dId,
                        moveField: (d.type === 'callout') ? 'p2' : 'p1'
                    };
                }
                renderTvkDrawings();
                return;
            }

            // 3. Check if clicked on a line
            const lineHit = e.target.classList.contains('tvk-draw-line') ? e.target : (e.target.closest ? e.target.closest('.tvk-draw-line') : null);
            if (lineHit) {
                e.stopPropagation();
                const dId = lineHit.dataset.drawingId;
                const d = _tvkDrawings.find(x => x.id === dId);
                if (d && d.locked) return;
                _selectedDrawingId = dId;
                pushDrawingUndoState();
                _dragState = {
                    type: 'line',
                    drawingId: dId,
                    startY: snap.y,
                    origP1Price: d.p1.price,
                    origP2Price: d.p2 ? d.p2.price : d.p1.price
                };
                renderTvkDrawings();
                return;
            }

            // 3. Multi-point drawing tool modes
            if (['trendline', 'fib', 'box', 'channel'].includes(_currentDrawingTool)) {
                e.stopPropagation();
                if (!_drawingInProgress) {
                    _drawingInProgress = { p1: pt, p2: pt, type: _currentDrawingTool };
                } else {
                    pushDrawingUndoState();
                    const newD = {
                        id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                        type: _currentDrawingTool,
                        symbol: _currentSymbol,
                        timeframe: _currentTimeframe,
                        p1: _drawingInProgress.p1,
                        p2: pt,
                        color: _currentDrawingTool === 'box' ? '#38bdf8' : '#2962ff',
                        width: 2,
                        style: 'solid',
                        extended: false
                    };
                    _tvkDrawings.push(newD);
                    _selectedDrawingId = newD.id;
                    _drawingInProgress = null;
                    saveTvkDrawingsForSymbol(_currentSymbol);
                    window.setTvkDrawingTool('cursor');
                    renderTvkDrawings();
                }
                return;
            }

            // 4. Text Box Note OR Pinned Candle Note Callout
            if (_currentDrawingTool === 'text' || _currentDrawingTool === 'callout') {
                e.stopPropagation();
                const isPin = _currentDrawingTool === 'callout';
                const anchorTime = pt.time || _tvkHoverTime;
                const anchorPrice = pt.price != null ? pt.price : _tvkHoverPrice;
                await window.createTvkCandleNoteAt(anchorTime, anchorPrice, rawX, rawY, isPin);
                return;
            }

            if (_currentDrawingTool === 'ray') {
                e.stopPropagation();
                pushDrawingUndoState();
                const lastBar = _currentBars.length ? _currentBars[_currentBars.length - 1] : null;
                const anchorTime = pt.time || _tvkHoverTime || (lastBar ? (lastBar.time || lastBar.date) : null);
                const anchorPrice = (pt.price != null && !isNaN(pt.price)) ? pt.price : (_tvkHoverPrice || (lastBar ? lastBar.close : 0));
                const newD = {
                    id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                    type: 'ray',
                    symbol: _currentSymbol,
                    timeframe: _currentTimeframe,
                    p1: { time: anchorTime, price: anchorPrice },
                    p2: { time: anchorTime, price: anchorPrice },
                    color: '#2962ff',
                    width: 2,
                    style: 'solid',
                    extended: true
                };
                _tvkDrawings.push(newD);
                _selectedDrawingId = newD.id;
                saveTvkDrawingsForSymbol(_currentSymbol);
                window.setTvkDrawingTool('cursor');
                renderTvkDrawings();
                return;
            }

            if (_currentDrawingTool === 'hline') {
                e.stopPropagation();
                pushDrawingUndoState();
                const newD = {
                    id: 'draw_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                    type: 'hline',
                    symbol: _currentSymbol,
                    timeframe: _currentTimeframe,
                    p1: pt,
                    p2: pt,
                    color: '#2962ff',
                    width: 2,
                    style: 'solid',
                    extended: true
                };
                _tvkDrawings.push(newD);
                _selectedDrawingId = newD.id;
                saveTvkDrawingsForSymbol(_currentSymbol);
                window.setTvkDrawingTool('cursor');
                renderTvkDrawings();
                return;
            }

            // Clicked background in cursor mode -> deselect
            _selectedDrawingId = null;
            hideFloatingToolbar();
            renderTvkDrawings();
        });

        window.addEventListener('pointermove', (e) => {
            if (!_dragState && !_drawingInProgress) return;
            const rect = svg.getBoundingClientRect();
            const rawX = e.clientX - rect.left;
            const rawY = e.clientY - rect.top;
            const snap = applyDrawingMagnetSnap(rawX, rawY, e.ctrlKey);
            const pt = { time: snap.time, price: snap.price };

            if (_dragState) {
                const d = _tvkDrawings.find(x => x.id === _dragState.drawingId);
                if (!d) return;

                if (_dragState.type === 'note_move') {
                    const freePt = coordsToPoint(rawX, rawY);
                    if (freePt && freePt.price != null) {
                        const fld = _dragState.moveField || 'p2';
                        d[fld] = { time: freePt.time || d[fld]?.time || d.p1?.time, price: freePt.price };
                        renderTvkDrawings();
                    }
                } else if (_dragState.type === 'handle') {
                    if (_dragState.handleKey === 'p1') {
                        d.p1 = pt;
                    } else if (_dragState.handleKey === 'p2') {
                        d.p2 = pt;
                    } else if (_dragState.handleKey === 'p3') {
                        d.p3 = pt;
                    }
                    renderTvkDrawings();
                } else if (_dragState.type === 'line') {
                    const series = getActivePriceSeries();
                    const priceY = series ? series.coordinateToPrice(snap.y) : null;
                    const startPriceY = series ? series.coordinateToPrice(_dragState.startY) : null;
                    if (priceY != null && startPriceY != null) {
                        if (_isLogScale && startPriceY > 0 && priceY > 0) {
                            const factor = priceY / startPriceY;
                            d.p1.price = Number((_dragState.origP1Price * factor).toFixed(2));
                            if (d.p2) d.p2.price = Number((_dragState.origP2Price * factor).toFixed(2));
                        } else {
                            const deltaPrice = priceY - startPriceY;
                            d.p1.price = Number((_dragState.origP1Price + deltaPrice).toFixed(2));
                            if (d.p2) d.p2.price = Number((_dragState.origP2Price + deltaPrice).toFixed(2));
                        }
                        renderTvkDrawings();
                    }
                }
            } else if (_drawingInProgress) {
                _drawingInProgress.p2 = pt;
                renderTvkDrawings();
            }
        });

        window.addEventListener('pointerup', () => {
            if (_dragState) {
                const draggedId = _dragState.drawingId;
                const d = _tvkDrawings.find(x => x.id === draggedId);
                _dragState = null;
                saveTvkDrawingsForSymbol(_currentSymbol);
                if (d && d.hasAlert && d.alertId && d.p1 && d.p2) {
                    const isIntra = getIntervalSeconds(_currentTimeframe) > 0;
                    const toUtcEpoch = (t) => {
                        if (!t) return null;
                        if (typeof t === 'number') {
                            const sec = t > 1e11 ? Math.floor(t / 1000) : Math.floor(t);
                            return isIntra ? (sec - IST_OFFSET_SEC) : sec;
                        }
                        if (typeof t === 'string') return Math.floor(new Date(t).getTime() / 1000);
                        if (t && t.year) return Math.floor(new Date(Date.UTC(t.year, t.month - 1, t.day)).getTime() / 1000);
                        return null;
                    };
                    fetch(`/api/tvk/trendline_alerts/${encodeURIComponent(d.alertId)}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            t1_epoch: toUtcEpoch(d.p1.time),
                            p1: d.p1.price,
                            t2_epoch: toUtcEpoch(d.p2.time),
                            p2: d.p2.price,
                            timeframe: _currentTimeframe,
                            is_log_scale: !!_isLogScale
                        })
                    }).catch(() => {});
                }
            }
        });

        svg.addEventListener('dblclick', (e) => {
            const noteGroup = e.target.closest ? e.target.closest('.tvk-draw-note-group') : null;
            if (noteGroup && noteGroup.dataset.drawingId) {
                e.stopPropagation();
                e.preventDefault();
                window.editTvkNoteById && window.editTvkNoteById(noteGroup.dataset.drawingId);
            }
        });

        window.redrawTvkDrawings = renderTvkDrawings;
        window.renderTvkDrawings = renderTvkDrawings;
    }

    // =========================================================================
    // 12. NATIVE 1x2 MULTI-TIMEFRAME SPLIT LAYOUT (Sprint 2: Task 8)
    // Daily Left + Intraday (15m/5m/1h) Right with Session VWAP & Today's ORH
    // =========================================================================

    let _layoutMode = '1x1';
    let _splitTimeframe = '15m';
    let _splitChart = null;
    let _splitCandleSeries = null;
    let _splitVolumeSeries = null;
    let _splitVwapSeries = null;
    let _splitOrhLine = null;
    let _splitBars = [];

    window.setTvkLayoutMode = function (mode) {
        _layoutMode = mode === '1x2' ? '1x2' : '1x1';
        const wrap = document.getElementById('tvk-stages-wrapper');
        const splitStage = document.getElementById('tvk-split-stage');
        if (wrap) {
            wrap.classList.toggle('mode-1x1', _layoutMode === '1x1');
            wrap.classList.toggle('mode-1x2', _layoutMode === '1x2');
        }
        if (splitStage) splitStage.style.display = _layoutMode === '1x2' ? 'block' : 'none';
        const gutter = document.getElementById('tvk-split-gutter');
        if (gutter) gutter.style.display = _layoutMode === '1x2' ? 'block' : 'none';
        document.querySelectorAll('#tvk-layout-group .tvk-type-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.layout === _layoutMode);
        });

        const splitBtn = document.getElementById('tvk-btn-split-layout');
        if (splitBtn) splitBtn.classList.toggle('active', _layoutMode === '1x2');

        if (_layoutMode === '1x2') {
            ensureSplitChartInitialized();
            initSplitCrosshairSyncAndResizer();
            loadTvkSplitPane(_currentSymbol, _splitTimeframe, _renderGen);
        }
        setTimeout(() => window.dispatchEvent(new Event('resize')), 40);
    };

    window.toggleTvkSplitMode = function () {
        window.setTvkLayoutMode(_layoutMode === '1x2' ? '1x1' : '1x2');
    };

    window.setTvkSplitTimeframe = function (tf) {
        _splitTimeframe = tf;
        document.querySelectorAll('#tvk-split-stage [data-stf]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.stf === tf);
        });
        if (_layoutMode === '1x2') {
            loadTvkSplitPane(_currentSymbol, _splitTimeframe);
        }
    };

    
    let _splitAlertLines = [];
    let _splitBarDayMap = new Map();

    function initSplitCrosshairSyncAndResizer() {
        if (_tvkChart && _splitChart && !_tvkChart._splitSyncBound) {
            _tvkChart._splitSyncBound = true;
            _tvkChart.subscribeCrosshairMove(param => {
                if (_layoutMode !== '1x2' || !_splitChart || !_splitCandleSeries || !_splitBars.length) return;
                if (!param.time) { _splitChart.clearCrosshairPosition?.(); return; }
                const targetDay = String(param.time).substring(0, 10);
                const match = _splitBarDayMap.get(targetDay);
                if (match && typeof _splitChart.setCrosshairPosition === 'function') {
                    _splitChart.setCrosshairPosition(match.close, match.time, _splitCandleSeries);
                }
            });
        }

        const gutter = document.getElementById('tvk-split-gutter');
        const wrap = document.getElementById('tvk-stages-wrapper');
        if (gutter && wrap && !gutter._dragBound) {
            gutter._dragBound = true;
            let dragging = false;
            gutter.addEventListener('mousedown', (e) => { e.preventDefault(); dragging = true; });
            window.addEventListener('mousemove', (e) => {
                if (!dragging || _layoutMode !== '1x2') return;
                const rect = wrap.getBoundingClientRect();
                const pct = Math.max(35, Math.min(75, ((e.clientX - rect.left) / rect.width) * 100));
                wrap.style.gridTemplateColumns = `${pct.toFixed(1)}% 5px minmax(0, 1fr)`;
                window.dispatchEvent(new Event('resize'));
            });
            window.addEventListener('mouseup', () => { dragging = false; });
        }
    }

    function syncDailyAlertsToSplitPane(activeAlerts) {
        if (Array.isArray(_splitAlertLines)) {
            _splitAlertLines.forEach(item => {
                const pl = (item && item.priceLine) ? item.priceLine : item;
                if (_splitCandleSeries && pl) {
                    try { _splitCandleSeries.removePriceLine(pl); } catch (e) {}
                }
                if (item && item.tagEl) item.tagEl.remove();
                if (item && item.dragLineEl) item.dragLineEl.remove();
            });
        }
        _splitAlertLines = [];

        const splitStage = document.getElementById('tvk-split-stage');
        let splitOverlay = document.getElementById('tvk-split-alerts-overlay');
        if (splitOverlay) splitOverlay.innerHTML = '';

        if (!_splitCandleSeries || _layoutMode !== '1x2' || !Array.isArray(activeAlerts)) return;

        if (!splitOverlay && splitStage) {
            splitOverlay = document.createElement('div');
            splitOverlay.id = 'tvk-split-alerts-overlay';
            splitOverlay.className = 'tvk-alerts-overlay';
            splitStage.appendChild(splitOverlay);
        }

        activeAlerts.forEach(a => {
            const rawP = Number(a.target_price ?? a.targetPrice ?? a.price ?? a.target ?? 0);
            const p = snapToNseTick(rawP);
            if (p <= 0) return;
            const line = _splitCandleSeries.createPriceLine({
                price: p,
                color: a.direction === 'below' ? '#f23645' : '#38bdf8',
                lineWidth: 1.5,
                lineStyle: LightweightCharts.LineStyle.Dashed,
                axisLabelVisible: true,
                axisLabelColor: a.direction === 'below' ? '#be123c' : '#1d4ed8',
                axisLabelTextColor: '#ffffff',
                title: ''
            });

            let tagEl = null;
            let dragLineEl = null;
            if (splitOverlay) {
                const y = _splitCandleSeries.priceToCoordinate(p);
                dragLineEl = document.createElement('div');
                dragLineEl.className = 'tvk-alert-drag-line';
                dragLineEl.dataset.alertId = a.id;
                dragLineEl.title = `Drag to adjust Alert @ ₹${p.toFixed(2)}`;
                if (y != null && !isNaN(y)) dragLineEl.style.top = `${y}px`;
                splitOverlay.appendChild(dragLineEl);

                tagEl = document.createElement('div');
                tagEl.className = 'tvk-chart-alert-pill';
                tagEl.dataset.alertId = a.id;
                tagEl.title = 'Drag to shift alert price across both charts';
                tagEl.innerHTML = `
                    <span class="tvk-alert-drag-grip" title="Drag to adjust alert price">
                        <svg width="8" height="12" viewBox="0 0 8 12" fill="currentColor">
                            <circle cx="2" cy="2" r="1.2"/>
                            <circle cx="6" cy="2" r="1.2"/>
                            <circle cx="2" cy="6" r="1.2"/>
                            <circle cx="6" cy="6" r="1.2"/>
                            <circle cx="2" cy="10" r="1.2"/>
                            <circle cx="6" cy="10" r="1.2"/>
                        </svg>
                    </span>
                    <span class="tvk-alert-pill-text" title="Double click to edit price">₹${p.toFixed(2)}</span>
                    <button class="tvk-alert-pill-btn tvk-alert-edit-btn" title="Change alert price">&#9998;</button>
                    <button class="tvk-alert-pill-btn tvk-alert-del-btn" title="Delete alert">&times;</button>
                `;
                if (y != null && !isNaN(y)) tagEl.style.top = `${y}px`;

                bindAlertPillDrag(tagEl, a, line, dragLineEl, 'split');

                const editBtn = tagEl.querySelector('.tvk-alert-edit-btn');
                const textSpan = tagEl.querySelector('.tvk-alert-pill-text');
                const onEdit = (e) => {
                    e.stopPropagation();
                    promptEditAlertPrice(a, line, tagEl, dragLineEl, 'split');
                };
                if (editBtn) editBtn.addEventListener('click', onEdit);
                if (textSpan) textSpan.addEventListener('dblclick', onEdit);

                const delBtn = tagEl.querySelector('.tvk-alert-del-btn');
                if (delBtn) {
                    delBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        deleteInteractiveAlert(a.id);
                    });
                }

                splitOverlay.appendChild(tagEl);
            }

            _splitAlertLines.push({ alert: a, priceLine: line, tagEl, dragLineEl, series: _splitCandleSeries });
        });

        requestAnimationFrame(syncSplitAlertTagsPositions);
    }

    function ensureSplitChartInitialized() {
        const container = document.getElementById('tvk-split-lw-container');
        if (!container || _splitChart || !window.LightweightCharts) return;

        const splitBg = (_chartThemeSettings?.bgTheme === 'jet_black') ? '#090a0c' : '#131417';
        const splitBorder = (_chartThemeSettings?.bgTheme === 'jet_black') ? '#1c1d22' : '#25262b';
        const upCol = _chartThemeSettings?.upColor || '#089981';
        const dnCol = _chartThemeSettings?.downColor || '#f23645';
        const wUpCol = _chartThemeSettings?.wickUpColor || upCol;
        const wDnCol = _chartThemeSettings?.wickDownColor || dnCol;

        _splitChart = LightweightCharts.createChart(container, {
            width: container.clientWidth || 500,
            height: container.clientHeight || 600,
            layout: { background: { type: 'solid', color: splitBg }, textColor: '#8b949e', fontSize: 11 },
            grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.03)' } },
            rightPriceScale: {
                borderColor: splitBorder,
                scaleMargins: { top: 0.08, bottom: 0.24 },
                mode: _isLogScale ? LightweightCharts.PriceScaleMode.Logarithmic : LightweightCharts.PriceScaleMode.Normal
            },
            timeScale: { borderColor: splitBorder, timeVisible: true, secondsVisible: false, rightOffset: 6 }
        });

        const addS = (type, opts) => typeof window.addSeriesCompat === 'function'
            ? window.addSeriesCompat(_splitChart, type, opts)
            : _splitChart['add' + type + 'Series'](opts);

        _splitCandleSeries = addS('Candlestick', {
            upColor: upCol, downColor: dnCol, borderVisible: false,
            wickUpColor: wUpCol, wickDownColor: wDnCol
        });
        _splitVolumeSeries = addS('Histogram', {
            priceFormat: { type: 'volume' }, priceScaleId: 'split_vol', priceLineVisible: false, lastValueVisible: false
        });
        if (_splitVolumeSeries && typeof _splitVolumeSeries.priceScale === 'function') {
            _splitVolumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });
        }

        // Intraday Session VWAP Line (Purple)
        _splitVwapSeries = addS('Line', {
            color: '#a855f7', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true
        });

        // Track accurate lower-TF hover price for Alt+A instant alerts & context menu
        _splitChart.subscribeCrosshairMove(param => {
            if (_layoutMode !== '1x2' || !_splitCandleSeries) return;
            if (param && param.point && param.point.y != null) {
                const p = _splitCandleSeries.coordinateToPrice(param.point.y);
                if (p != null && !isNaN(p) && p > 0) {
                    _tvkHoverPrice = snapToNseTick(p);
                    _tvkHoverPane = 'split';
                    window._activeChartHoverInfo = null;
                }
            }
            if (param && param.time != null) _tvkHoverTime = param.time;
        });

        if (!container._splitHoverBound) {
            container._splitHoverBound = true;
            container.addEventListener('mousemove', (e) => {
                if (_layoutMode !== '1x2' || !_splitCandleSeries) return;
                const rect = container.getBoundingClientRect();
                const y = e.clientY - rect.top;
                if (y < 0 || y > rect.height) return;
                const p = _splitCandleSeries.coordinateToPrice(y);
                if (p != null && !isNaN(p) && p > 0) {
                    _tvkHoverPrice = snapToNseTick(p);
                    _tvkHoverPane = 'split';
                    window._activeChartHoverInfo = null;
                }
            }, { passive: true });
        }

        _splitChart.timeScale().subscribeVisibleLogicalRangeChange(() => {
            requestAnimationFrame(syncSplitAlertTagsPositions);
        });

        new ResizeObserver(() => {
            if (_splitChart && container.clientWidth > 0 && container.clientHeight > 0) {
                _splitChart.applyOptions({ width: container.clientWidth, height: container.clientHeight });
                requestAnimationFrame(syncSplitAlertTagsPositions);
            }
        }).observe(container);
    }

    async function loadTvkSplitPane(symbol, tf, expectedGen) {
        if (!_splitChart || !symbol) return;
        const titleEl = document.getElementById('tvk-split-title');
        if (titleEl) titleEl.textContent = `${symbol} · ${tf}`;
        const isSplitIntraday = getIntervalSeconds(tf) > 0;
        if (_splitChart) {
            _splitChart.timeScale().applyOptions({
                timeVisible: isSplitIntraday,
                secondsVisible: false
            });
            _splitChart.priceScale('right').applyOptions({
                mode: _isLogScale ? LightweightCharts.PriceScaleMode.Logarithmic : LightweightCharts.PriceScaleMode.Normal
            });
        }

        try {
            const tfParamMap = { '1D': '1d', '1W': '1w', '1M': '1mo' };
            const tfParam = tfParamMap[tf] || tf;
            const unifiedQ = isSplitIntraday ? '' : '&source=unified';
            const res = await fetch(`/api/chart_data/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(tfParam)}${unifiedQ}`);
            if (!res.ok || (expectedGen != null && expectedGen !== _renderGen)) return;
            const json = await res.json();
            if (expectedGen != null && expectedGen !== _renderGen) return;
            let rawList = (json.data || []).filter(d =>
                d && (d.time || d.date) && d.close != null && !isNaN(d.close)
            ).map(d => {
                let t = d.time || d.date;
                if (isSplitIntraday) {
                    if (typeof t === 'string') {
                        t = Math.floor(new Date(t).getTime() / 1000);
                    } else if (typeof t === 'number' && t > 1e11) {
                        t = Math.floor(t / 1000);
                    }
                } else if (typeof t === 'string') {
                    t = t.substring(0, 10);
                }
                return {
                    time: t,
                    open: Number(d.open), high: Number(d.high),
                    low: Number(d.low), close: Number(d.close),
                    volume: Number(d.volume || 0)
                };
            });
            rawList.sort((a, b) => isSplitIntraday ? (Number(a.time) - Number(b.time)) : String(a.time).localeCompare(String(b.time)));
            const seenSplitTimes = new Set();
            let bars = rawList.filter(b => {
                const k = String(b.time);
                if (seenSplitTimes.has(k)) return false;
                seenSplitTimes.add(k);
                return true;
            });

            if (!isSplitIntraday && tf === '1W' && bars.length >= 2 && (json.interval === '1d' || !json.interval) && typeof aggregateBarsWeekly === 'function') {
                bars = aggregateBarsWeekly(bars);
            } else if (!isSplitIntraday && tf === '1M' && bars.length >= 2 && (json.interval === '1d' || !json.interval) && typeof aggregateBarsMonthly === 'function') {
                bars = aggregateBarsMonthly(bars);
            }

            if (!bars.length) return;
            _splitBars = bars;
            _splitBarDayMap.clear();
            for (let i = 0; i < bars.length; i++) {
                const b = bars[i];
                let ds = null;
                if (typeof b.time === 'string') {
                    ds = b.time.substring(0, 10);
                } else if (typeof b.time === 'number') {
                    ds = new Date((b.time - IST_OFFSET_SEC) * 1000).toISOString().substring(0, 10);
                }
                if (ds && !_splitBarDayMap.has(ds)) {
                    _splitBarDayMap.set(ds, b);
                }
            }
            _splitCandleSeries.setData(bars);
            _splitVolumeSeries.setData(bars.map(b => ({
                time: b.time, value: b.volume,
                color: b.close >= b.open ? '#089981' : '#f23645'
            })));

            if (_splitOrhLine) {
                try { _splitCandleSeries.removePriceLine(_splitOrhLine); } catch (e) {}
                _splitOrhLine = null;
            }
            const orhBadge = document.getElementById('tvk-split-orh-badge');
            if (isSplitIntraday) {
                const { vwapData, todayOrh } = computeSessionVwapAndOrh(bars);
                _splitVwapSeries.setData(vwapData);
                if (orhBadge) orhBadge.style.display = 'inline-flex';
                if (todayOrh != null) {
                    _splitOrhLine = _splitCandleSeries.createPriceLine({
                        price: todayOrh,
                        color: '#f59e0b',
                        lineWidth: 1,
                        lineStyle: LightweightCharts.LineStyle.Dashed,
                        axisLabelVisible: true,
                        title: `ORH (${tf})`
                    });
                    if (orhBadge) orhBadge.textContent = `ORH: ₹${todayOrh.toFixed(2)}`;
                } else if (orhBadge) {
                    orhBadge.textContent = 'ORH: --';
                }
            } else {
                _splitVwapSeries.setData([]);
                if (orhBadge) orhBadge.style.display = 'none';
            }
            syncDailyAlertsToSplitPane((_tvkActiveAlerts || []).map(x => x.alert));
            if (_currentSymbol) applyPreMarketPriceLine(_currentSymbol);
            _splitChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - 85), to: bars.length + 5 });
            requestAnimationFrame(syncSplitAlertTagsPositions);
        } catch (err) {
            console.warn('[TVK-Split] Intraday pane load error:', err);
        }
    }

    function computeSessionVwapAndOrh(bars) {
        const vwapData = [];
        let curDayKey = null;
        let cumPV = 0;
        let cumV = 0;
        let todayOrh = null;
        const lastDayKey = bars.length ? Math.floor(Number(bars[bars.length - 1].time) / 86400) : null;

        for (let i = 0; i < bars.length; i++) {
            const b = bars[i];
            const dayKey = Math.floor(Number(b.time) / 86400);
            if (dayKey !== curDayKey) {
                curDayKey = dayKey;
                cumPV = 0;
                cumV = 0;
                if (dayKey === lastDayKey) todayOrh = b.high;
            }
            const tp = (b.high + b.low + b.close) / 3.0;
            cumPV += tp * b.volume;
            cumV += b.volume;
            vwapData.push({ time: b.time, value: cumV > 0 ? cumPV / cumV : tp });
        }
        return { vwapData, todayOrh };
    }

    // =========================================================================
    // 13. INSTITUTIONAL MOMENTUM INDICATORS (Sprint 2: Task 9)
    // Relative Strength vs Nifty 50 + 52W High Blue Dots & Anchored VWAP (Alt+V)
    // =========================================================================

    let _rsLineSeries = null;
    let _rsLineEnabled = false;
    let _avwapSeriesList = [];
    let _avwapArmed = false;

    window.toggleTvkRsLineButton = function () {
        _rsLineEnabled = !_rsLineEnabled;
        const btn = document.getElementById('tvk-btn-rs-line');
        if (btn) btn.classList.toggle('active', _rsLineEnabled);
        const chk = document.getElementById('tvk-chk-rs-line');
        if (chk && chk.checked !== _rsLineEnabled) chk.checked = _rsLineEnabled;
        window.toggleTvkRsLine(_rsLineEnabled);
        showTvkToast(_rsLineEnabled ? 'RS Line & Blue Dots Enabled' : 'RS Line Disabled', 1200);
    };

    window.toggleTvkRsLine = async function (enabled) {
        if (!_tvkChart) return;
        _rsLineEnabled = !!enabled;
        const btn = document.getElementById('tvk-btn-rs-line');
        if (btn) btn.classList.toggle('active', _rsLineEnabled);
        const chk = document.getElementById('tvk-chk-rs-line');
        if (chk && chk.checked !== _rsLineEnabled) chk.checked = _rsLineEnabled;

        if (!enabled || getIntervalSeconds(_currentTimeframe) > 0) {
            if (_rsLineSeries) {
                _rsLineSeries.setData([]);
                setSeriesMarkersSafe(_rsLineSeries, []);
            }
            return;
        }

        if (!_rsLineSeries) {
            const addS = (type, opts) => typeof window.addSeriesCompat === 'function'
                ? window.addSeriesCompat(_tvkChart, type, opts)
                : _tvkChart['add' + type + 'Series'](opts);
            _rsLineSeries = addS('Line', {
                color: '#00e5ff',
                lineWidth: 1.5,
                priceScaleId: 'rs_scale',
                priceLineVisible: false,
                lastValueVisible: false,
                crosshairMarkerVisible: true
            });
            if (_rsLineSeries && typeof _rsLineSeries.priceScale === 'function') {
                _rsLineSeries.priceScale().applyOptions({
                    autoScale: true,
                    scaleMargins: { top: 0.60, bottom: 0.08 }
                });
            }
        }

        const symSnap = _currentSymbol;
        const genSnap = _renderGen;
        try {
            const res = await fetch(`/api/chart_rs/${encodeURIComponent(symSnap)}`);
            if (!res.ok || genSnap !== _renderGen || symSnap !== _currentSymbol) return;
            const json = await res.json();
            if (genSnap !== _renderGen || symSnap !== _currentSymbol) return;
            const pts = Array.isArray(json.rs_line) ? json.rs_line
                      : (Array.isArray(json.data) ? json.data : []);

            if (pts.length > 0 && _rsLineSeries) {
                _rsLineSeries.setData(pts);
                const rawDots = Array.isArray(json.blue_dot_dates) ? json.blue_dot_dates
                              : (Array.isArray(json.blue_dots) ? json.blue_dots : []);
                const markers = rawDots.slice(-25).map(d => ({
                    time: typeof d === 'string' ? d.substring(0, 10) : (d.time || d.date),
                    position: 'aboveBar',
                    color: '#2962ff',
                    shape: 'circle',
                    text: '●',
                    size: 1
                })).filter(m => m.time);

                setSeriesMarkersSafe(_rsLineSeries, markers);
            }
        } catch (e) {
            console.warn('[TVK-RS] Failed to load RS line:', e);
        }
    };

    window.armAnchoredVwapTool = function () {
        _avwapArmed = true;
        const stage = document.getElementById('tvk-chart-stage');
        if (stage) stage.style.cursor = 'cell';
        if (typeof showTvkToast === 'function') showTvkToast('Click any candle to anchor VWAP (Alt+V)');
    };

    function computeAnchoredVwapFromIndex(bars, startIdx) {
        const out = [];
        let cumPV = 0, cumV = 0;
        for (let i = startIdx; i < bars.length; i++) {
            const b = bars[i];
            const tp = (b.high + b.low + b.close) / 3.0;
            const v = Math.max(1, Number(b.volume || 0));
            cumPV += tp * v;
            cumV += v;
            out.push({ time: b.time, value: cumPV / cumV });
        }
        return out;
    }

    window.addAnchoredVwapAtTime = function (anchorTime, persist = true) {
        if (!_currentBars || !_currentBars.length || !_tvkChart) return;
        const idx = _currentBars.findIndex(b => String(b.time) === String(anchorTime));
        if (idx === -1) return;

        const data = computeAnchoredVwapFromIndex(_currentBars, idx);
        const addS = (type, opts) => typeof window.addSeriesCompat === 'function'
            ? window.addSeriesCompat(_tvkChart, type, opts)
            : _tvkChart['add' + type + 'Series'](opts);

        const line = addS('Line', {
            color: '#c084fc',
            lineWidth: 1.5,
            priceLineVisible: false,
            lastValueVisible: true
        });
        line.setData(data);
        _avwapSeriesList.push(line);

        if (persist) {
            pushDrawingUndoState();
            _tvkDrawings.push({
                id: `avwap_${Date.now()}`,
                type: 'avwap',
                t1: anchorTime,
                p1: _currentBars[idx].low,
                color: '#c084fc'
            });
            saveTvkDrawingsForSymbol(_currentSymbol);
        }
    };

    function clearAvwapSeries() {
        _avwapSeriesList.forEach(s => { try { _tvkChart.removeSeries(s); } catch (e) {} });
        _avwapSeriesList = [];
    }

    // =========================================================================
    // 14. 36px RIGHT ICON DOCK, PRO WATCHLIST ENGINE & ALERTS (Sprint 3: Task 10)
    // =========================================================================

    let _activeDockPanel = 'watchlist';
    let _alertsSubtab = 'active';
    let _alertsSortCol = 'time';
    let _alertsSortDir = 'desc';
    let _selectedGlobalAlert = null;
    let _hoveredGlobalAlert = null;
    let _lastNavContext = 'watchlist';
    let _cachedCombinedAlerts = [];

    window.switchTvkRightDock = function (panel) {
        const root = document.getElementById('page-tv-killer');
        const isCollapsed = root ? root.classList.contains('rail-collapsed') : false;

        // If clicking currently active dock icon while rail is visible, collapse rail
        if (_activeDockPanel === panel && !isCollapsed) {
            window.toggleTvkWatchlistRail(false);
            return;
        }

        // If rail was collapsed, expand it
        if (isCollapsed) {
            window.toggleTvkWatchlistRail(true);
        }

        _activeDockPanel = panel;
        if (root) root.dataset.activeDock = panel;
        if (panel === 'alerts') _lastNavContext = 'alerts';
        else if (panel === 'watchlist') _lastNavContext = 'watchlist';

        const wlRail = document.querySelector('.tvk-watchlist-rail:not(#tvk-alerts-rail):not(#tvk-feed-rail)');
        const alRail = document.getElementById('tvk-alerts-rail');
        const fdRail = document.getElementById('tvk-feed-rail');

        if (wlRail) wlRail.style.display = panel === 'watchlist' ? 'flex' : 'none';
        if (alRail) alRail.style.display = panel === 'alerts' ? 'flex' : 'none';
        if (fdRail) fdRail.style.display = panel === 'feed' ? 'flex' : 'none';

        document.querySelectorAll('.tvk-right-icon-dock .tvk-dock-btn[data-dock]').forEach(b => {
            b.classList.toggle('active', b.dataset.dock === panel);
        });

        setTimeout(() => window.dispatchEvent(new Event('resize')), 20);
        if (panel === 'alerts') window.refreshTvkGlobalAlertsDock();
        if (panel === 'feed') window.refreshTvkWatchlistCatalystFeed();
    };

    window.switchTvkAlertsSubtab = function (tab) {
        _alertsSubtab = tab;
        _selectedGlobalAlert = null;
        _hoveredGlobalAlert = null;
        const btnAct = document.getElementById('tvk-al-tab-active');
        const btnLog = document.getElementById('tvk-al-tab-log');
        if (btnAct) btnAct.classList.toggle('active', tab === 'active');
        if (btnLog) btnLog.classList.toggle('active', tab === 'triggered');
        window.refreshTvkGlobalAlertsDock();
    };

    window.setTvkAlertsSort = function (col) {
        if (_alertsSortCol === col) {
            _alertsSortDir = _alertsSortDir === 'asc' ? 'desc' : 'asc';
        } else {
            _alertsSortCol = col;
            _alertsSortDir = col === 'symbol' ? 'asc' : 'desc';
        }
        renderTvkAlertsViews();
    };

    function parseAlertTimeMs(raw) {
        if (!raw) return 0;
        const ms = Date.parse(String(raw).replace(' ', 'T'));
        return Number.isFinite(ms) ? ms : 0;
    }

    function formatTvkAlertTimeCell(ms) {
        if (!ms) return '--';
        try {
            const d = new Date(ms);
            const now = new Date();
            const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
            const tStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
            if (sameDay) return tStr;
            const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
            return `${String(d.getDate()).padStart(2, '0')} ${mon} ${tStr.slice(0, 5)}`;
        } catch (e) {
            return '--';
        }
    }

    function getSortedCombinedAlerts() {
        const items = [..._cachedCombinedAlerts];
        const mul = _alertsSortDir === 'asc' ? 1 : -1;
        items.sort((a, b) => {
            if (_alertsSortCol === 'symbol') {
                return mul * String(a.symbol || '').localeCompare(String(b.symbol || ''));
            }
            if (_alertsSortCol === 'price') {
                return mul * ((Number(a.target) || 0) - (Number(b.target) || 0));
            }
            return mul * ((Number(a.timeMs) || 0) - (Number(b.timeMs) || 0));
        });
        return items;
    }

    function buildAlertColHeadersHtml() {
        const timeLabel = _alertsSubtab === 'triggered' ? 'Triggered' : 'Time';
        const arrow = (col) => _alertsSortCol === col ? (_alertsSortDir === 'asc' ? ' ▲' : ' ▼') : '';
        return `
            <button type="button" class="tvk-al-hdr-btn ${_alertsSortCol === 'symbol' ? 'active' : ''}" onclick="window.setTvkAlertsSort('symbol')">Symbol${arrow('symbol')}</button>
            <button type="button" class="tvk-al-hdr-btn right ${_alertsSortCol === 'price' ? 'active' : ''}" onclick="window.setTvkAlertsSort('price')">Price${arrow('price')}</button>
            <button type="button" class="tvk-al-hdr-btn right ${_alertsSortCol === 'time' ? 'active' : ''}" onclick="window.setTvkAlertsSort('time')">${timeLabel}${arrow('time')}</button>
        `;
    }

    window.onTvkAlertRowClick = function (id, type, sym, ev) {
        if (ev) ev.stopPropagation();
        _lastNavContext = 'alerts';
        _selectedGlobalAlert = { id: String(id), type: String(type), symbol: String(sym) };
        document.querySelectorAll('.tvk-al-row').forEach(el => {
            el.classList.toggle('selected', String(el.dataset.alertId) === String(id) && String(el.dataset.alertType) === String(type));
        });
        window.selectTvkStock(sym);
    };

    window.onTvkAlertRowHover = function (id, type, sym, entering) {
        if (entering) {
            _hoveredGlobalAlert = { id: String(id), type: String(type), symbol: String(sym) };
        } else if (_hoveredGlobalAlert && String(_hoveredGlobalAlert.id) === String(id)) {
            _hoveredGlobalAlert = null;
        }
    };

    window.navigateTvkAlerts = function (step = 1) {
        const container = document.getElementById('tvk-global-alerts-list');
        if (!container) return;
        const rows = Array.from(container.querySelectorAll('.tvk-al-row[data-alert-id]'));
        if (!rows.length) return;

        let curIdx = _selectedGlobalAlert
            ? rows.findIndex(r => String(r.dataset.alertId) === String(_selectedGlobalAlert.id) && String(r.dataset.alertType) === String(_selectedGlobalAlert.type))
            : -1;
        if (curIdx === -1) curIdx = step > 0 ? 0 : rows.length - 1;
        else {
            curIdx += step;
            if (curIdx < 0) curIdx = rows.length - 1;
            if (curIdx >= rows.length) curIdx = 0;
        }
        const target = rows[curIdx];
        if (!target) return;
        const id = target.dataset.alertId;
        const type = target.dataset.alertType;
        const sym = target.dataset.symbol;
        _selectedGlobalAlert = { id, type, symbol: sym };
        _lastNavContext = 'alerts';
        document.querySelectorAll('.tvk-al-row').forEach(el => {
            el.classList.toggle('selected', String(el.dataset.alertId) === String(id) && String(el.dataset.alertType) === String(type));
        });
        target.scrollIntoView({ block: 'nearest' });
        if (sym) window.selectTvkStock(sym);
    };

    function renderTvkAlertsViews() {
        const items = getSortedCombinedAlerts();
        const hdrHtml = buildAlertColHeadersHtml();
        const rowsHtml = !items.length
            ? `<div style="padding:18px 12px; font-size:11px; color:#64748b; text-align:center;">No ${_alertsSubtab === 'triggered' ? 'triggered log' : 'active'} alerts found.</div>`
            : items.map(al => {
                const isTrig = al.status === 'triggered';
                const dirSign = al.direction === 'below' ? '↓' : '↑';
                const dirCls = al.direction === 'below' ? 'down' : 'up';
                const isSel = _selectedGlobalAlert && String(_selectedGlobalAlert.id) === String(al.id) && String(_selectedGlobalAlert.type) === String(al.type);
                const priceNum = Number(al.target || 0);
                const priceTxt = priceNum >= 1000
                    ? priceNum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : priceNum.toFixed(2);
                const timeTxt = formatTvkAlertTimeCell(al.timeMs);
                const safeId = escapeHtml(al.id).replace(/'/g, '&#39;');
                const safeType = escapeHtml(al.type).replace(/'/g, '&#39;');
                const safeSym = escapeHtml(al.symbol).replace(/'/g, '&#39;');

                return `
                    <div class="tvk-al-row ${isSel ? 'selected' : ''}"
                         tabindex="0"
                         data-alert-id="${escapeHtml(al.id)}"
                         data-alert-type="${escapeHtml(al.type)}"
                         data-symbol="${escapeHtml(al.symbol)}"
                         title="Click to open ${escapeHtml(al.symbol)} chart · Press Delete to remove"
                         onclick="window.onTvkAlertRowClick('${safeId}', '${safeType}', '${safeSym}', event)"
                         onmouseenter="window.onTvkAlertRowHover('${safeId}', '${safeType}', '${safeSym}', true)"
                         onmouseleave="window.onTvkAlertRowHover('${safeId}', '${safeType}', '${safeSym}', false)">
                        <div class="tvk-al-cell-sym">
                            <span class="tvk-al-dir ${dirCls}">${dirSign}</span>
                            <span class="tvk-al-sym-name">${escapeHtml(al.symbol)}</span>
                            <span class="tvk-al-type">${al.type === 'trendline' ? 'TL' : 'P'}</span>
                        </div>
                        <div class="tvk-al-cell-price">₹${priceTxt}</div>
                        <div class="tvk-al-cell-time ${isTrig ? 'triggered' : ''}" title="${escapeHtml(al.rawTimeStr || '')}">${escapeHtml(timeTxt)}</div>
                    </div>
                `;
            }).join('');

        const lEl = document.getElementById('tvk-global-alerts-list');
        const cEl = document.getElementById('tvk-global-alerts-count');
        const hEl = document.getElementById('tvk-global-alerts-colhdr');
        if (cEl) cEl.textContent = items.length;
        if (hEl) hEl.innerHTML = hdrHtml;
        if (lEl) lEl.innerHTML = rowsHtml;
    }

    window.refreshTvkGlobalAlertsDock = async function () {
        try {
            const [priceRes, tlRes] = await Promise.all([
                fetch('/api/alerts').catch(() => null),
                fetch(`/api/tvk/trendline_alerts?status=${_alertsSubtab}`).catch(() => null)
            ]);

            const priceRaw = priceRes?.ok ? (await priceRes.json()) : [];
            const priceAlerts = Array.isArray(priceRaw) ? priceRaw : (priceRaw.alerts || []);
            const tlJson = tlRes?.ok ? (await tlRes.json()) : {};
            const tlAlerts = Array.isArray(tlJson.alerts) ? tlJson.alerts : (Array.isArray(tlJson) ? tlJson : []);

            const stockMap = {};
            _watchlistStocks.forEach(s => { if (s?.symbol) stockMap[s.symbol] = s; });

            const combined = [];
            priceAlerts.forEach(a => {
                const isTrig = !!a.triggered || String(a.status || '').toLowerCase() === 'triggered';
                if (_alertsSubtab === 'triggered' && !isTrig) return;
                if (_alertsSubtab !== 'triggered' && isTrig) return;
                const tgt = Number(isTrig && a.triggerPrice != null ? a.triggerPrice : (a.target_price ?? a.targetPrice ?? a.price ?? 0));
                const cmp = Number(stockMap[a.symbol]?.current_price || tgt || 0);
                const distPct = (cmp > 0 && tgt > 0) ? ((Math.abs(tgt - cmp) / cmp) * 100) : 999;
                const rawTs = isTrig ? (a.triggeredAt || a.triggered_at || a.createdAt || a.created_at) : (a.createdAt || a.created_at);
                combined.push({
                    id: String(a.id),
                    type: 'price',
                    symbol: String(a.symbol || '').toUpperCase(),
                    target: tgt,
                    cmp: cmp,
                    distPct: distPct,
                    direction: a.direction || a.condition || 'above',
                    note: a.notes || '',
                    status: isTrig ? 'triggered' : 'active',
                    rawTimeStr: rawTs || '',
                    timeMs: parseAlertTimeMs(rawTs)
                });
            });

            tlAlerts.forEach(a => {
                const isTrig = String(a.status || '').toLowerCase() === 'triggered';
                const cmp = Number(stockMap[a.symbol]?.current_price || a.p2 || 0);
                const proj = Number(isTrig && a.triggered_price != null ? a.triggered_price : (a.projected_price || a.p2 || 0));
                const distPct = cmp > 0 ? ((Math.abs(proj - cmp) / cmp) * 100) : 999;
                const rawTs = isTrig ? (a.triggered_at || a.created_at) : a.created_at;
                combined.push({
                    id: String(a.id),
                    type: 'trendline',
                    symbol: String(a.symbol || '').toUpperCase(),
                    target: proj,
                    cmp: cmp,
                    distPct: distPct,
                    direction: a.direction || 'above',
                    note: a.note || '',
                    status: a.status || 'active',
                    rawTimeStr: rawTs || '',
                    timeMs: parseAlertTimeMs(rawTs)
                });
            });

            _cachedCombinedAlerts = combined;
            renderTvkAlertsViews();

            // Batch-warm chart bars for displayed alert rows so scrolling Alert Logs / Active alerts renders charts instantly
            const alertSyms = combined.slice(0, 35).map(x => x.symbol).filter(Boolean);
            if (alertSyms.length > 0 && typeof prefetchBatchChartBars === 'function') {
                prefetchBatchChartBars(alertSyms, 35);
            }
        } catch (e) {
            console.warn('[TVK-Alerts] Failed to load alerts dock:', e);
        }
    };

    window.deleteTvkGlobalAlert = async function (id, type, sym, event) {
        if (event) event.stopPropagation();
        if (!id) return;
        const orderedBefore = getSortedCombinedAlerts();
        const delIdx = orderedBefore.findIndex(x => String(x.id) === String(id) && String(x.type) === String(type));
        try {
            if (type === 'trendline' || type === 'TRENDLINE') {
                await fetch(`/api/tvk/trendline_alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
            } else {
                await fetch('/api/alerts/delete', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id })
                });
            }
            if (_hoveredGlobalAlert && String(_hoveredGlobalAlert.id) === String(id)) {
                _hoveredGlobalAlert = null;
            }
            if (delIdx !== -1) {
                const nextCandidate = orderedBefore[delIdx + 1] || orderedBefore[delIdx - 1] || null;
                _selectedGlobalAlert = nextCandidate
                    ? { id: String(nextCandidate.id), type: String(nextCandidate.type), symbol: String(nextCandidate.symbol) }
                    : null;
            }
            // Keep localStorage desktop price alerts synchronized too
            try {
                if (type !== 'trendline' && type !== 'TRENDLINE' && typeof getSavedPriceAlerts === 'function' && typeof savePriceAlerts === 'function') {
                    const localAlerts = getSavedPriceAlerts().filter(a => String(a.id) !== String(id));
                    localStorage.setItem('desktop_price_alerts_v1', JSON.stringify(localAlerts));
                    if (typeof updateAlertsBadge === 'function') updateAlertsBadge();
                }
            } catch (syncErr) {}

            showTvkToast(`Deleted ${sym ? sym + ' ' : ''}alert`, 1400);
            await window.refreshTvkGlobalAlertsDock();
            if (typeof loadTvkAlertLinesForSymbol === 'function') loadTvkAlertLinesForSymbol(_currentSymbol);
        } catch (e) {
            console.error('[TVK-Alerts] Failed to delete alert:', e);
        }
    };
    window.deleteTvkDockAlert = window.deleteTvkGlobalAlert;

    window.refreshTvkWatchlistCatalystFeed = async function () {
        const feedList = document.getElementById('tvk-global-feed-list');
        if (!feedList) return;
        feedList.innerHTML = `<div style="padding:14px; font-size:11px; color:#64748b; text-align:center;">Loading watchlist catalysts...</div>`;
        try {
            const syms = _watchlistsMap[_activeWatchlistName] || _watchlistStocks.slice(0, 40).map(s => s.symbol);
            const cleanSyms = syms.filter(s => typeof s === 'string' && !s.startsWith('###')).slice(0, 80);
            const res = await fetch('/api/chart_catalysts/batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ symbols: cleanSyms })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            const feedItems = Array.isArray(json.items) ? json.items : [];
            if (!feedItems.length) {
                feedList.innerHTML = `<div style="padding:14px; font-size:11px; color:#64748b; text-align:center;">No recent catalysts found for active watchlist.</div>`;
                return;
            }
            feedList.innerHTML = feedItems.slice(0, 40).map(item => `
                <div class="tvk-wl-row" style="cursor:pointer; flex-direction:column; align-items:flex-start; padding:8px 10px; gap:4px;" onclick="window.selectTvkStock('${escapeHtml(item.symbol)}')">
                    <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
                        <span style="font-weight:800; font-size:11px; color:#38bdf8;">${escapeHtml(item.symbol)}</span>
                        <span style="font-size:9.5px; font-weight:700; color:${item.badge_type === 'A' ? '#f59e0b' : '#38bdf8'};">${escapeHtml(item.category || 'Catalyst')} · ${escapeHtml(item.event_date || '')}</span>
                    </div>
                    <div style="font-size:10px; color:#cbd5e1; line-height:1.3; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;">
                        ${escapeHtml(item.headline || '')}
                    </div>
                </div>
            `).join('');
        } catch (e) {
            feedList.innerHTML = `<div style="padding:14px; font-size:11px; color:#64748b; text-align:center;">Failed to load catalyst feed.</div>`;
        }
    };

    window.openTvkBulkPasteModal = function () {
        const modal = document.getElementById('tvk-bulk-paste-modal');
        const input = document.getElementById('tvk-bulk-paste-input');
        if (modal) modal.style.display = 'flex';
        if (input) { input.value = ''; input.focus(); }
    };

    window.closeTvkBulkPasteModal = function () {
        const modal = document.getElementById('tvk-bulk-paste-modal');
        if (modal) modal.style.display = 'none';
    };

    window.submitTvkBulkPaste = function () {
        const input = document.getElementById('tvk-bulk-paste-input');
        const rawText = input ? input.value : '';
        window.importBulkSymbolsIntoActiveWatchlist(rawText);
        window.closeTvkBulkPasteModal();
    };

    function getActiveWatchlistExportText(includeSections = false) {
        let items = [];
        if (isCustomEditableWatchlist()) {
            items = _watchlistsMap[_activeWatchlistName] || [];
        } else if (isFlaggedTagWatchlist()) {
            items = getSyncedTagOrderList(_activeWatchlistName.replace('tag:', ''));
        } else {
            items = (_filteredWatchlist || []).map(s => s && s.symbol).filter(Boolean);
        }

        if (!includeSections) {
            const syms = items
                .filter(x => x && !String(x).startsWith('###'))
                .map(x => {
                    const u = String(x).toUpperCase().trim();
                    return (u.startsWith('NSE:') || u.startsWith('BSE:')) ? u : `NSE:${u}`;
                });
            return { text: syms.join(','), count: syms.length };
        }

        const lines = [];
        let curRow = [];
        let symCount = 0;
        items.forEach(x => {
            const s = String(x || '').trim();
            if (!s) return;
            if (s.startsWith('###')) {
                if (curRow.length) {
                    lines.push(curRow.join(','));
                    curRow = [];
                }
                lines.push(s);
            } else {
                const u = s.toUpperCase();
                curRow.push((u.startsWith('NSE:') || u.startsWith('BSE:')) ? u : `NSE:${u}`);
                symCount++;
            }
        });
        if (curRow.length) lines.push(curRow.join(','));
        return { text: lines.join('\n'), count: symCount };
    }

    function getActiveWatchlistDisplayLabel() {
        if (isFlaggedTagWatchlist()) {
            const c = _activeWatchlistName.replace('tag:', '');
            return `${c.charAt(0).toUpperCase() + c.slice(1)} List`;
        }
        return _activeWatchlistName || 'Watchlist';
    }

    window.refreshTvkExportPreview = function () {
        const cb = document.getElementById('tvk-export-include-sections');
        const preview = document.getElementById('tvk-export-preview');
        const countEl = document.getElementById('tvk-export-count');
        const titleEl = document.getElementById('tvk-export-wl-name');
        const { text, count } = getActiveWatchlistExportText(Boolean(cb && cb.checked));
        if (preview) preview.value = text;
        if (countEl) countEl.textContent = `${count} symbol${count === 1 ? '' : 's'}`;
        if (titleEl) titleEl.textContent = getActiveWatchlistDisplayLabel();
    };

    window.openTvkExportModal = function () {
        const modal = document.getElementById('tvk-export-modal');
        window.refreshTvkExportPreview();
        if (modal) modal.style.display = 'flex';
    };

    window.closeTvkExportModal = function () {
        const modal = document.getElementById('tvk-export-modal');
        if (modal) modal.style.display = 'none';
    };

    window.copyTvkExportCsv = async function () {
        const preview = document.getElementById('tvk-export-preview');
        const cb = document.getElementById('tvk-export-include-sections');
        const { text, count } = getActiveWatchlistExportText(Boolean(cb && cb.checked));
        if (!text) {
            showTvkToast('Watchlist is empty', 1600);
            return;
        }
        try {
            await navigator.clipboard.writeText(text);
        } catch (e) {
            if (preview) {
                preview.focus();
                preview.select();
                document.execCommand('copy');
            }
        }
        showTvkToast(`Copied ${count} symbols (CSV) to clipboard`, 2200);
    };

    window.downloadTvkExportTxt = function () {
        const cb = document.getElementById('tvk-export-include-sections');
        const { text } = getActiveWatchlistExportText(Boolean(cb && cb.checked));
        if (!text) {
            showTvkToast('Watchlist is empty', 1600);
            return;
        }
        const slug = getActiveWatchlistDisplayLabel().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'watchlist';
        const dateStr = new Date().toISOString().slice(0, 10);
        const filename = `${slug}_${dateStr}.txt`;
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showTvkToast(`Downloaded ${filename}`, 2200);
    };

    window.importBulkSymbolsIntoActiveWatchlist = function (rawText) {
        if (!rawText) return 0;
        const raw = String(rawText).trim();
        if (!raw) return 0;

        // Split on commas, newlines, semicolons, or whitespace outside ### sections
        const tokens = raw.split(/[\n,;]+/).map(t => t.trim()).filter(Boolean);
        if (!tokens.length) return 0;

        // Determine target watchlist (custom list, color-flagged list, or auto-created custom list from All/Scan)
        let targetWl = _activeWatchlistName;
        if (isFlaggedTagWatchlist(targetWl)) {
            const tag = targetWl.replace('tag:', '');
            const list = getSyncedTagOrderList(tag);
            let addedCount = 0;
            tokens.forEach(tok => {
                const unquoted = tok.replace(/^["'\s]+|["'\s]+$/g, '').trim();
                if (!unquoted) return;
                if (unquoted.startsWith('###')) {
                    list.push(unquoted);
                    addedCount++;
                } else {
                    const clean = cleanBulkTokenToSymbol(unquoted);
                    if (clean) {
                        const prevTag = _symbolTags[clean];
                        if (prevTag && prevTag !== tag && Array.isArray(_tagListOrders[prevTag])) {
                            _tagListOrders[prevTag] = _tagListOrders[prevTag].filter(x => String(x).toUpperCase().trim() !== clean);
                        }
                        _symbolTags[clean] = tag;
                        if (!list.includes(clean)) list.push(clean);
                        addedCount++;
                    }
                }
            });
            localStorage.setItem('tvk_symbol_tags_v1', JSON.stringify(_symbolTags));
            syncTvkStateToBackend({ symbol_tags: _symbolTags });
            persistTagListOrders();
            applyWatchlistFilterAndRender();
            showTvkToast(`Imported ${addedCount} items into ${tag.toUpperCase()} List`, 2000);
            return addedCount;
        }

        if (!isCustomEditableWatchlist(targetWl)) {
            targetWl = Object.keys(_watchlistsMap)[0] || 'My Watchlist';
        }
        if (!Array.isArray(_watchlistsMap[targetWl])) _watchlistsMap[targetWl] = [];

        let addedCount = 0;
        let firstImportedSym = null;
        tokens.forEach(tok => {
            const unquoted = tok.replace(/^["'\s]+|["'\s]+$/g, '').trim();
            if (!unquoted) return;
            if (unquoted.startsWith('###')) {
                _watchlistsMap[targetWl].push(unquoted);
                addedCount++;
            } else {
                const clean = cleanBulkTokenToSymbol(unquoted);
                if (clean) {
                    if (!firstImportedSym) firstImportedSym = clean;
                    if (!_watchlistsMap[targetWl].includes(clean)) {
                        _watchlistsMap[targetWl].push(clean);
                        addedCount++;
                    }
                }
            }
        });
        persistWatchlistsMap();
        if (_activeWatchlistName !== targetWl) {
            window.switchTvkWatchlist(targetWl);
        } else {
            applyWatchlistFilterAndRender();
        }
        if (firstImportedSym && addedCount > 0) {
            showTvkToast(`Imported ${addedCount} symbol${addedCount === 1 ? '' : 's'} into "${targetWl}"`, 2200);
        } else {
            showTvkToast(`Symbols already present in "${targetWl}"`, 1800);
        }
        return addedCount;
    };

    function bindWatchlistCsvPasteHandlers() {
        const searchInput = document.getElementById('tvk-wl-search');
        if (searchInput && !searchInput._csvPasteBound) {
            searchInput._csvPasteBound = true;
            searchInput.addEventListener('paste', (e) => {
                const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
                if (/[,\n;]|NSE:|BSE:/i.test(pasted)) {
                    e.preventDefault();
                    e.stopPropagation();
                    searchInput.value = '';
                    _wlSearchQuery = '';
                    const acBox = document.getElementById('tvk-search-autocomplete');
                    if (acBox) acBox.style.display = 'none';
                    window.importBulkSymbolsIntoActiveWatchlist(pasted);
                }
            });
        }

        const rail = document.getElementById('tvk-watchlist-rail');
        if (rail && !rail._csvPasteBound) {
            rail._csvPasteBound = true;
            rail.addEventListener('paste', (e) => {
                if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && e.target.id !== 'tvk-wl-search') return;
                const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
                if (!pasted.trim()) return;
                if (/[,\n;]|NSE:|BSE:/i.test(pasted)) {
                    e.preventDefault();
                    e.stopPropagation();
                    window.importBulkSymbolsIntoActiveWatchlist(pasted);
                }
            });
        }

        // Also allow Ctrl+V directly anywhere on the Charting page when focused on watchlist or non-input chart area
        if (!document._tvkWlGlobalPasteBound) {
            document._tvkWlGlobalPasteBound = true;
            document.addEventListener('paste', (e) => {
                const page = document.getElementById('page-tv-killer');
                if (!page || !page.classList.contains('active')) return;
                if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
                const modalOpen = Array.from(document.querySelectorAll('.tvk-modal-overlay, #tvk-bulk-paste-modal, #tvk-inline-dialog'))
                    .some(el => el && el.style.display && el.style.display !== 'none');
                if (modalOpen) return;
                const pasted = (e.clipboardData || window.clipboardData)?.getData('text') || '';
                if (/[,\n;]|NSE:|BSE:/i.test(pasted)) {
                    e.preventDefault();
                    window.importBulkSymbolsIntoActiveWatchlist(pasted);
                }
            });
        }
    }

    window.sendSymbolsToTvkWatchlist = function (listName, symbolsArray) {
        if (!listName || !Array.isArray(symbolsArray) || !symbolsArray.length) return;
        _watchlistsMap[listName] = [...new Set(symbolsArray.map(s => String(s).toUpperCase().trim()))];
        _activeWatchlistName = listName;
        persistWatchlistsMap();
        renderWatchlistDropdown();
        window.switchTvkWatchlist(listName);
        if (typeof window.showPage === 'function') window.showPage('tv-killer');
        window.selectTvkStock(_watchlistsMap[listName][0]);
    };

    // =========================================================================
    // 15. DRAGGABLE RISK/REWARD POSITION SIZING TOOL (Sprint 4: Task 12)
    // =========================================================================

    let _rrState = null;
    let _accountEquity = Number(localStorage.getItem('tvk_account_equity') || 1000000);
    let _riskPctPerTrade = Number(localStorage.getItem('tvk_risk_pct') || 0.50);

    window.openTvkRrTool = function (entryPrice) {
        if (!_currentBars || !_currentBars.length) return;
        const last = _currentBars[_currentBars.length - 1];
        const entry = Number(entryPrice || last.high);
        const recent3 = _currentBars.slice(-3);
        const structLow = Math.min(...recent3.map(b => b.low));
        const stop = structLow < entry ? structLow : Number((entry * 0.96).toFixed(2));
        const riskPerSh = Math.max(0.05, entry - stop);
        const target = Number((entry + riskPerSh * 3.0).toFixed(2));

        const stage = document.getElementById('tvk-chart-stage');
        const leftPx = Math.max(40, (stage?.clientWidth || 900) - 380);
        _rrState = { entry, stop, target, leftPx };
        renderTvkRrOverlay();
        bindTvkRrDragHandlers();
    };

    window.closeTvkRrTool = function () {
        _rrState = null;
        const ov = document.getElementById('tvk-rr-overlay');
        if (ov) ov.style.display = 'none';
    };

    function renderTvkRrOverlay() {
        const ov = document.getElementById('tvk-rr-overlay');
        const series = getActivePriceSeries();
        if (!ov || !series || !_rrState) {
            if (ov && !_rrState) ov.style.display = 'none';
            return;
        }

        const yEntry = series.priceToCoordinate(_rrState.entry);
        const yStop = series.priceToCoordinate(_rrState.stop);
        const yTarget = series.priceToCoordinate(_rrState.target);
        if (yEntry === null || yStop === null || yTarget === null) return;

        const riskPerSh = Math.max(0.05, _rrState.entry - _rrState.stop);
        const rewardPerSh = Math.max(0, _rrState.target - _rrState.entry);
        const rrMult = rewardPerSh / riskPerSh;
        const slPct = (riskPerSh / _rrState.entry) * 100;
        const riskRupees = _accountEquity * (_riskPctPerTrade / 100.0);
        const qty = Math.max(1, Math.floor(riskRupees / riskPerSh));
        const posVal = qty * _rrState.entry;
        const eqAllocPct = (posVal / _accountEquity) * 100;

        _rrState.computedQty = qty;
        ov.style.display = 'block';
        ov.style.left = `${_rrState.leftPx}px`;
        ov.style.top = `${Math.min(yTarget, yEntry)}px`;

        const pZone = document.getElementById('tvk-rr-profit-zone');
        const lZone = document.getElementById('tvk-rr-loss-zone');
        if (pZone) pZone.style.height = `${Math.max(18, Math.abs(yEntry - yTarget))}px`;
        if (lZone) lZone.style.height = `${Math.max(18, Math.abs(yStop - yEntry))}px`;

        const tLabel = document.getElementById('tvk-rr-target-label');
        const sLabel = document.getElementById('tvk-rr-sl-label');
        const sumText = document.getElementById('tvk-rr-summary-text');

        let riskWarning = '';


        if (tLabel) tLabel.textContent = `Target: ₹${_rrState.target.toFixed(2)} (+${((rewardPerSh / _rrState.entry) * 100).toFixed(1)}% | ${rrMult.toFixed(1)}R)`;
        if (sLabel) sLabel.textContent = `SL: ₹${_rrState.stop.toFixed(2)} (-${slPct.toFixed(2)}% | Risk ₹${Math.round(riskRupees).toLocaleString('en-IN')}${riskWarning})`;
        if (sumText) sumText.textContent = `E: ₹${_rrState.entry.toFixed(2)} | Qty: ${qty} (₹${(posVal / 1e5).toFixed(2)}L / ${eqAllocPct.toFixed(1)}% Eq)`;
    }
    window.renderTvkRrOverlay = renderTvkRrOverlay;

    window.snapTvkRrStop = function (preset) {
        if (!_rrState || !_currentBars || !_currentBars.length) return;
        const n = _currentBars.length;
        const last = _currentBars[n - 1];
        let nextSl = null;
        if (preset === 'lod') {
            nextSl = Number(last.low || 0);
        } else if (preset === 'pdl' && n >= 2) {
            nextSl = Number(_currentBars[n - 2].low || 0);
        } else if (preset === 'atr') {
            let atr = Number(_dailyMetricsCache[_currentSymbol]?.atr14 || 0);
            if (!atr && n >= 15) {
                let s = 0;
                for (let i = n - 14; i < n; i++) {
                    const b = _currentBars[i], p = _currentBars[i - 1];
                    s += Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close));
                }
                atr = s / 14;
            }
            if (atr > 0) nextSl = _rrState.entry - atr;
        }
        if (nextSl != null && nextSl > 0 && nextSl < _rrState.entry) {
            _rrState.stop = snapToNseTick(nextSl);
            const rps = Math.max(0.05, _rrState.entry - _rrState.stop);
            _rrState.target = snapToNseTick(_rrState.entry + rps * 3.0);
            renderTvkRrOverlay();
        } else {
            showTvkToast(`Preset ${String(preset).toUpperCase()} is not below entry ₹${_rrState.entry.toFixed(2)}`, 1400);
        }
    };

    window.editTvkRrRiskParams = async function () {
        const capStr = await openTvkInlinePrompt('Account Capital (₹):', String(_accountEquity), 1);
        if (capStr !== null) {
            const cap = Number(String(capStr).replace(/,/g, ''));
            if (cap > 0) {
                _accountEquity = cap;
                localStorage.setItem('tvk_account_equity', String(_accountEquity));
            }
        }
        const riskStr = await openTvkInlinePrompt('Risk % per Trade:', String(_riskPctPerTrade), 1);
        if (riskStr !== null) {
            const rp = Number(riskStr);
            if (rp > 0 && rp <= 10) {
                _riskPctPerTrade = rp;
                localStorage.setItem('tvk_risk_pct', String(_riskPctPerTrade));
            }
        }
        if (_rrState) renderTvkRrOverlay();
    };

    function bindTvkRrDragHandlers() {
        const ov = document.getElementById('tvk-rr-overlay');
        if (!ov || ov._rrDragBound) return;
        ov._rrDragBound = true;

        let activeHandle = null;
        ov.addEventListener('mousedown', (e) => {
            const h = e.target.closest('[data-rr-handle]');
            if (!h) return;
            e.preventDefault();
            e.stopPropagation();
            activeHandle = h.dataset.rrHandle;
        });

        window.addEventListener('mousemove', (e) => {
            if (!activeHandle || !_rrState) return;
            const stage = document.getElementById('tvk-chart-stage');
            const series = getActivePriceSeries();
            if (!stage || !series) return;
            const y = e.clientY - stage.getBoundingClientRect().top;
            const p = series.coordinateToPrice(y);
            if (p == null || p <= 0) return;

            if (activeHandle === 'target' && p > _rrState.entry) _rrState.target = p;
            else if (activeHandle === 'stop' && p < _rrState.entry) _rrState.stop = p;
            else if (activeHandle === 'entry' && p > _rrState.stop && p < _rrState.target) _rrState.entry = p;
            renderTvkRrOverlay();
        });

        window.addEventListener('mouseup', () => { activeHandle = null; });
    }

    window.armAlertAndCopyRrQty = async function () {
        if (!_rrState) return;
        const note = `Pivot Entry (${_rrState.computedQty} sh | SL ₹${_rrState.stop.toFixed(2)} | 3R ₹${_rrState.target.toFixed(2)})`;
        const copyStr = `${_currentSymbol} | Entry: ${_rrState.entry.toFixed(2)} | SL: ${_rrState.stop.toFixed(2)} | Qty: ${_rrState.computedQty}`;
        try { await navigator.clipboard.writeText(copyStr); } catch (e) {}
        if (typeof window.createInstantTvkAlert === 'function') {
            await window.createInstantTvkAlert(_rrState.entry, note);
        }
        showTvkToast(`Copied ${copyStr} & Armed Alert @ ₹${_rrState.entry.toFixed(2)}`);
    };

    // =========================================================================
    // 16. JOURNAL SCREENSHOT & DAILY BAR REPLAY ENGINE (Sprint 4: Task 13)
    // =========================================================================

    window.triggerTvkScreenshot = async function () {
        if (!_tvkChart || typeof _tvkChart.takeScreenshot !== 'function') return;
        try {
            const baseCanvas = _tvkChart.takeScreenshot();
            const outCanvas = document.createElement('canvas');
            outCanvas.width = baseCanvas.width;
            outCanvas.height = baseCanvas.height;
            const ctx = outCanvas.getContext('2d');

            // 1. Base LightweightCharts Canvas
            ctx.drawImage(baseCanvas, 0, 0);

            // 2. Composite SVG Drawings Layer (Trendlines, Fibs, Boxes, Channels)
            const svgEl = document.getElementById('tvk-drawings-svg');
            if (svgEl && !_drawingsHidden) {
                try {
                    const clone = svgEl.cloneNode(true);
                    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
                    clone.setAttribute('width', baseCanvas.width);
                    clone.setAttribute('height', baseCanvas.height);
                    const svgBlob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
                    const url = URL.createObjectURL(svgBlob);
                    await new Promise((resolve) => {
                        const img = new Image();
                        img.onload = () => { ctx.drawImage(img, 0, 0, baseCanvas.width, baseCanvas.height); URL.revokeObjectURL(url); resolve(); };
                        img.onerror = () => { URL.revokeObjectURL(url); resolve(); };
                        img.src = url;
                    });
                } catch (e_svg) {}
            }

            // 3. Stamp Clean Trade Journal Watermark
            const last = _currentBars[_currentBars.length - 1];
            const stamp = `${_currentSymbol} · ${_currentTimeframe} · ₹${last ? last.close.toFixed(2) : '--'} · ${new Date().toLocaleString('en-IN')}`;
            ctx.font = '700 12px "JetBrains Mono", monospace';
            ctx.fillStyle = 'rgba(13, 17, 23, 0.85)';
            ctx.fillRect(12, 10, ctx.measureText(stamp).width + 80, 24);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText(stamp, 20, 26);

            const dataUrl = outCanvas.toDataURL('image/png');
            outCanvas.toBlob(async (blob) => {
                if (blob && navigator.clipboard && window.ClipboardItem) {
                    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch (e) {}
                }
            });

            const res = await fetch('/api/tvk/journal/screenshot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ symbol: _currentSymbol, image_data_url: dataUrl })
            });
            if (res.ok) {
                const json = await res.json();
                showTvkToast(`Copied & Saved: ${json.path}`);
            }
        } catch (err) {
            console.error('[TV-Killer] Composite screenshot failed:', err);
        }
    };

    let _replayFullBars = null;
    let _replayCursorIdx = -1;
    let _replayTimer = null;
    let _replayWaitingForCut = false;

    window.toggleTvkBarReplayMode = function () {
        if (_replayFullBars) {
            window.exitTvkBarReplay();
            return;
        }
        _replayWaitingForCut = true;
        const bar = document.getElementById('tvk-replay-bar');
        const dtEl = document.getElementById('tvk-replay-date');
        if (bar) bar.style.display = 'flex';
        if (dtEl) dtEl.textContent = 'Click any candle to start replay...';
        const stage = document.getElementById('tvk-chart-stage');
        if (stage) stage.style.cursor = 'crosshair';
    };

    window.startTvkReplayAtIndex = function (cutIdx) {
        if (!_currentBars || !_currentBars.length) return;
        _replayWaitingForCut = false;
        _replayFullBars = [..._currentBars];
        _replayCursorIdx = Math.max(15, Math.min(_replayFullBars.length - 1, cutIdx));
        const stage = document.getElementById('tvk-chart-stage');
        if (stage) stage.style.cursor = 'default';
        renderReplaySlice();
    };

    function renderReplaySlice() {
        if (!_replayFullBars) return;
        const slice = _replayFullBars.slice(0, _replayCursorIdx + 1);
        _currentBars = slice;

        const priceSeries = getActivePriceSeries();
        if (priceSeries) priceSeries.setData(slice);
        applyVolumeIndicatorToChart(slice);
        updateTvkScripts();
        updateVolumeHudPills(slice);
        rebuildCrosshairLookupMaps(slice);

        const last = slice[slice.length - 1];
        const prev = slice.length > 1 ? slice[slice.length - 2] : last;
        updateHeaderAndLegend(last, prev, false);

        const dtEl = document.getElementById('tvk-replay-date');
        if (dtEl) dtEl.textContent = String(last.time);
    }

    window.stepTvkReplayBar = function (step = 1) {
        if (!_replayFullBars) return;
        const nextIdx = _replayCursorIdx + step;
        if (nextIdx >= _replayFullBars.length) {
            window.exitTvkBarReplay();
            return;
        }
        if (nextIdx < 15) return;
        _replayCursorIdx = nextIdx;
        renderReplaySlice();
    };

    window.toggleTvkReplayPlay = function () {
        const btn = document.getElementById('tvk-replay-play-btn');
        if (_replayTimer) {
            clearInterval(_replayTimer);
            _replayTimer = null;
            if (btn) btn.textContent = 'Play';
            return;
        }
        const ms = Number(document.getElementById('tvk-replay-speed')?.value || 450);
        if (btn) btn.textContent = 'Pause';
        _replayTimer = setInterval(() => window.stepTvkReplayBar(1), ms);
    };

    window.exitTvkBarReplay = function () {
        if (_replayTimer) { clearInterval(_replayTimer); _replayTimer = null; }
        _replayWaitingForCut = false;
        const bar = document.getElementById('tvk-replay-bar');
        if (bar) bar.style.display = 'none';
        const btn = document.getElementById('tvk-replay-play-btn');
        if (btn) btn.textContent = 'Play';
        if (_replayFullBars) {
            _currentBars = _replayFullBars;
            _replayFullBars = null;
            _replayCursorIdx = -1;
            const priceSeries = getActivePriceSeries();
            if (priceSeries) priceSeries.setData(_currentBars);
            applyVolumeIndicatorToChart(_currentBars);
            updateTvkScripts();
            updateVolumeHudPills(_currentBars);
            rebuildCrosshairLookupMaps(_currentBars);
        }
    };

    // Chart click listener for Anchored VWAP arming & Bar Replay cutting
    const chartStage = document.getElementById('tvk-chart-stage');
    if (chartStage) {
        chartStage.addEventListener('click', (e) => {
            if (_avwapArmed && _tvkChart && _currentBars && _currentBars.length > 0) {
                const rect = chartStage.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const logical = _tvkChart.timeScale().coordinateToLogical(x);
                if (logical != null) {
                    const idx = Math.max(0, Math.min(_currentBars.length - 1, Math.round(logical)));
                    const bar = _currentBars[idx];
                    if (bar) {
                        window.addAnchoredVwapAtTime(bar.time, true);
                    }
                }
                _avwapArmed = false;
                chartStage.style.cursor = 'default';
                return;
            }

            if (_replayWaitingForCut && _tvkChart && _currentBars && _currentBars.length > 0) {
                const rect = chartStage.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const logical = _tvkChart.timeScale().coordinateToLogical(x);
                if (logical != null) {
                    window.startTvkReplayAtIndex(Math.round(logical));
                }
                return;
            }
        });
    }



    // Expose sync & render helpers cleanly inside closure
    window.syncDashboardWatchlists = syncDashboardWatchlists;
    window.applyWatchlistFilterAndRender = applyWatchlistFilterAndRender;
})();
