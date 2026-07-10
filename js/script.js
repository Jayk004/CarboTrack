const factors = {
    transport: 0.2,
    // electricity factor (kg CO₂ per unit). 1 unit = 1 kWh
    // standard factor: ~0.5 kg CO₂ per kWh
    electricity: 0.5,
    meat: 1.8,
    flights: 250,
    waste: 0.9,
    water: 0.002,
    shopping: 0.5
};

const apiBaseUrl = (window.CARBOTRACK_API_BASE_URL || "").replace(/\/$/, "");
const apiUrl = (path) => `${apiBaseUrl}${path}`;

// Fallbacks (kg per year)
let worldAveragePerYearKg = 4700; // fallback: ~4.7 tCO₂ per person per year -> 4700 kg/year
let recommendedPerYearKg = 2300; // fallback recommended annual budget ~2300 kg/year (configurable)

// Helper to convert a per-year value into the selected reporting period
function perYearToPeriod(valuePerYearKg, period) {
    switch (period) {
        case "daily": return valuePerYearKg / 365;
        case "weekly": return (valuePerYearKg / 365) * 7;
        case "monthly": return (valuePerYearKg / 365) * 30;
        case "yearly": return valuePerYearKg;
        default: return valuePerYearKg / 365;
    }
}

// IDs in the hero section to show live values
const worldAverageLabelEl = document.getElementById("worldAverageLabel");
const worldAverageValueEl = document.getElementById("worldAverageValue");
const recommendedLabelEl = document.getElementById("recommendedLabel");
const recommendedValueEl = document.getElementById("recommendedValue");

// Try to fetch a live world average from Our World in Data (co2 per capita), fallback to default
async function fetchWorldAverage() {
    try {
        const resp = await fetch(apiUrl('/api/world-average'));
        if (!resp.ok) throw new Error('world average proxy failed');
        const data = await resp.json();
        if (data.worldAverageTonsPerYear && typeof data.worldAverageTonsPerYear === 'number') {
            worldAveragePerYearKg = data.worldAverageTonsPerYear * 1000;
        }
    } catch (e) {
        // keep fallback
        console.warn('Could not fetch world average, using fallback', e);
    }
}

// Attempt to fetch a recommended limit from a configurable endpoint (optional). If not present, use fallback.
// To provide a remote recommended limit, set `RECOMMENDED_LIMIT_URL` to a JSON URL returning { "kg_per_year": 2300 }
const RECOMMENDED_LIMIT_URL = "";
async function fetchRecommendedLimit() {
    if (!RECOMMENDED_LIMIT_URL) return;
    try {
        const resp = await fetch(RECOMMENDED_LIMIT_URL);
        if (!resp.ok) throw new Error('network');
        const j = await resp.json();
        if (j && typeof j.kg_per_year === 'number') {
            recommendedPerYearKg = j.kg_per_year;
        }
    } catch (e) {
        console.warn('Could not fetch recommended limit, using fallback', e);
    }
}

const inputs = ["transport", "electricity", "meat", "flights", "waste", "water", "shopping"];
const resultText = document.getElementById("result");
const tipsText = document.getElementById("tips");
const periodInput = document.getElementById("period");
const summaryCtx = document.getElementById("summaryChart").getContext("2d");
const breakdownCtx = document.getElementById("breakdownChart").getContext("2d");
let summaryChart = null;
let breakdownChart = null;

function getValue(id) {
    return Math.max(0, parseFloat(document.getElementById(id).value) || 0);
}

function getFactor(period) {
    switch (period) {
        case "daily": return 1;
        case "weekly": return 7;
        case "monthly": return 30;
        case "yearly": return 365;
        default: return 1;
    }
}

function formatLabel(key) {
    const labels = {
        transport: "Transport",
        electricity: "Electricity",
        meat: "Meat",
        flights: "Flights",
        waste: "Waste",
        water: "Water",
        shopping: "Shopping"
    };
    return labels[key] || key;
}

function calculateFootprint() {
    const period = periodInput.value;
    const factor = getFactor(period);

    const breakdown = inputs.reduce((acc, id) => {
        const val = getValue(id);
        // electricity input is in 'units' (1 unit = 1000 kWh); factor is per unit
        acc[id] = val * factors[id] * factor;
        return acc;
    }, {});

    const totalCarbon = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
    displayResult(totalCarbon, period);
    displayTips(totalCarbon, period, breakdown);
    updateCharts(totalCarbon, period, breakdown);
}

function displayResult(totalCarbon, period) {
    resultText.innerHTML = `Your estimated <strong>${period}</strong> carbon footprint is <strong>${totalCarbon.toFixed(2)}</strong> kg CO₂.`;
}

function displayTips(totalCarbon, period, breakdown) {
    const average = perYearToPeriod(worldAveragePerYearKg, period);
    let message = "Keep using this tool to improve your footprint over time.";

    if (totalCarbon > average) {
        message = `⚠️ Your impact is above the world average ${period} footprint. Focus on reducing flights, electricity and meat intake.`;
    } else if (totalCarbon > average * 0.75) {
        message = `🔸 You are near the world average. Small changes like biking and waste reduction can lower your footprint.`;
    } else if (totalCarbon > average * 0.5) {
        message = `✅ Good job! You are below the world average. Keep trimming energy use and food waste for even better results.`;
    } else {
        message = `🌟 Excellent! Your footprint is well below the world average. Continue your sustainable habits.`;
    }

    const highestSource = Object.entries(breakdown).reduce((max, entry) => {
        return entry[1] > max[1] ? entry : max;
    }, ["none", 0])[0];

    const sourceMessage = highestSource !== "none" ? ` Highest contribution: ${formatLabel(highestSource)}.` : "";
    tipsText.innerHTML = `${message}${sourceMessage}`;
}

function updateCharts(totalCarbon, period, breakdown) {
    const average = perYearToPeriod(worldAveragePerYearKg, period);

    if (summaryChart) {
        summaryChart.destroy();
    }
    summaryChart = new Chart(summaryCtx, {
        type: "bar",
        data: {
                labels: ["Your Footprint", "World Average"],
            datasets: [{
                label: `kg CO₂ (${period})`,
                data: [Number(totalCarbon.toFixed(2)), average],
                backgroundColor: ["#22c55e", "#64748b"],
                borderRadius: 12,
                maxBarThickness: 48
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (context) => `${context.formattedValue} kg CO₂`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: "#cbd5e1" }
                },
                x: {
                    ticks: { color: "#cbd5e1" }
                }
            }
        }
    });

    if (breakdownChart) {
        breakdownChart.destroy();
    }
    breakdownChart = new Chart(breakdownCtx, {
        type: "doughnut",
        data: {
            labels: Object.keys(breakdown).map(formatLabel),
            datasets: [{
                data: Object.values(breakdown).map((value) => Number(value.toFixed(2))),
                backgroundColor: [
                    "#22c55e",
                    "#06b6d4",
                    "#f97316",
                    "#8b5cf6",
                    "#eab308",
                    "#38bdf8",
                    "#f43f5e"
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: "bottom",
                    labels: { color: "#cbd5e1" }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => `${context.label}: ${context.formattedValue} kg CO₂`
                    }
                }
            }
        }
    });
}

function resetForm() {
    periodInput.value = "daily";
    inputs.forEach((id) => document.getElementById(id).value = "");
    // electricity input is units only; nothing to reset beyond clearing the value
    resultText.textContent = "Enter values and click Calculate to see your result.";
    tipsText.textContent = "Smart changes can reduce your carbon output by up to 30%.";

    if (summaryChart) summaryChart.destroy();
    if (breakdownChart) breakdownChart.destroy();
}

document.getElementById("calculateBtn").addEventListener("click", calculateFootprint);
document.getElementById("resetBtn").addEventListener("click", resetForm);

// Gemini chat helpers
const geminiMessages = document.getElementById('assistantMessages');
const geminiInput = document.getElementById('assistantInput');
const geminiSend = document.getElementById('assistantSend');

function addGeminiMessage(role, text) {
    if (!geminiMessages) return;
    const message = document.createElement('div');
    message.className = `assistant-message ${role}`;
    message.textContent = text;
    geminiMessages.appendChild(message);
    geminiMessages.scrollTop = geminiMessages.scrollHeight;
}

async function sendToGemini(prompt) {
    const response = await fetch(apiUrl('/api/gemini'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error || 'Gemini request failed');
    }

    const data = await response.json();
    return data.reply || 'No Gemini response available.';
}

let geminiCooldown = false;

function setGeminiBusy(busy) {
    if (!geminiSend) return;
    geminiSend.disabled = busy;
    geminiSend.textContent = busy ? 'Waiting...' : 'Ask Gemini';
}

async function handleGeminiSend() {
    if (geminiCooldown) return;
    const prompt = geminiInput?.value?.trim();
    if (!prompt) return;

    addGeminiMessage('user', prompt);
    if (geminiInput) geminiInput.value = '';

    setGeminiBusy(true);
    addGeminiMessage('assistant', '⏳ Analyzing...');
    const lastMessage = geminiMessages?.lastElementChild;

    try {
        const reply = await sendToGemini(prompt);
        if (lastMessage) lastMessage.textContent = reply;
    } catch (error) {
        if (lastMessage) {
            // Friendly message for rate limit errors
            const isRateLimit = error.message?.toLowerCase().includes('rate') ||
                                error.message?.includes('429') ||
                                error.message?.toLowerCase().includes('too many');
            lastMessage.textContent = isRateLimit
                ? '⚠️ Rate limit reached on Gemini. Please wait 30–60 seconds and try again.'
                : `❌ Error: ${error.message}`;
            lastMessage.classList.add('assistant-error');
        }
    } finally {
        // 5 second cooldown between requests to avoid rate limits
        geminiCooldown = true;
        setTimeout(() => {
            geminiCooldown = false;
            setGeminiBusy(false);
        }, 5000);
    }
}

if (geminiSend) {
    geminiSend.addEventListener('click', handleGeminiSend);
}

// Also allow sending with Enter key (Shift+Enter for new line)
if (geminiInput) {
    geminiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleGeminiSend();
        }
    });
}

// Update the hero stat cards based on selected period
function updateHeroStats(period) {
    const worldVal = perYearToPeriod(worldAveragePerYearKg, period);
    const recVal = perYearToPeriod(recommendedPerYearKg, period);

    // Update labels to include period wording
    const periodText = period === 'daily' ? 'daily' : period === 'weekly' ? 'weekly' : period === 'monthly' ? 'monthly' : 'yearly';
    if (worldAverageLabelEl) worldAverageLabelEl.textContent = `World average (${periodText})`;
    if (worldAverageValueEl) worldAverageValueEl.textContent = `${worldVal.toFixed(2)} kg CO₂`;
    if (recommendedLabelEl) recommendedLabelEl.textContent = `Recommended (${periodText})`;
    if (recommendedValueEl) recommendedValueEl.textContent = `${recVal.toFixed(2)} kg CO₂`;
}

// React to period selection changes immediately
periodInput.addEventListener('change', () => updateHeroStats(periodInput.value));

// On load: fetch live world average + optional recommended, then update the hero stats
(async function initLiveData() {
    await Promise.all([fetchWorldAverage(), fetchRecommendedLimit()]);
    updateHeroStats(periodInput.value || 'daily');
})();
