// PWA Install prompt
let deferredPrompt;
let currentFCUCount = 1;
const maxFCUs = 10;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('installPrompt').style.display = 'block';
});

function installApp() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') {
                console.log('User accepted the install prompt');
            }
            deferredPrompt = null;
            document.getElementById('installPrompt').style.display = 'none';
        });
    }
}

// Register service worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
        .then(reg => console.log('Service Worker registered'))
        .catch(err => console.log('Service Worker registration failed'));
}

// Set current date and time on load
window.addEventListener('load', function() {
    const now = new Date();
    const date = now.toLocaleDateString('en-GB');
    const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('date').value = date;
    document.getElementById('time').value = time;
    
    loadSavedList();
    setupAutoSave();
    setupCalculations();
    setupCheckboxes();
});

// Tab switching
function switchTab(tab) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
    
    if (tab === 'form') {
        document.getElementById('formTab').classList.add('active');
        document.querySelectorAll('.nav-tab')[0].classList.add('active');
    } else {
        document.getElementById('savedTab').classList.add('active');
        document.querySelectorAll('.nav-tab')[1].classList.add('active');
        loadSavedList();
    }
}

// Auto-save functionality
let autoSaveTimer;
function setupAutoSave() {
    const inputs = document.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('input', () => {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = setTimeout(() => {
                autoSave();
            }, 2000);
        });
    });
}

function autoSave() {
    const data = collectFormData();
    if (data.site || data.locations) {
        localStorage.setItem('fcu_autosave', JSON.stringify(data));
        showAutoSaveIndicator();
    }
}

function showAutoSaveIndicator() {
    const indicator = document.getElementById('autoSaveIndicator');
    indicator.style.display = 'block';
    setTimeout(() => {
        indicator.style.display = 'none';
    }, 2000);
}

// Setup auto-calculations
function setupCalculations() {
    // Boiler delta T
    document.getElementById('boiler-flow').addEventListener('input', updateBoilerDelta);
    document.getElementById('boiler-return').addEventListener('input', updateBoilerDelta);
    
    // Setup FCU1 calculations
    setupFCUCalculations(1);
}

function updateBoilerDelta() {
    const flow = parseFloat(document.getElementById('boiler-flow').value) || 0;
    const returnTemp = parseFloat(document.getElementById('boiler-return').value) || 0;
    const delta = flow - returnTemp;
    document.getElementById('boiler-delta').value = delta > 0 ? delta.toFixed(1) : '';
}

function updateFCU1AirDelta() {
    const supply = parseFloat(document.getElementById('fcu1-supply-temp').value) || 0;
    const returnTemp = parseFloat(document.getElementById('fcu1-return-temp').value) || 0;
    const delta = supply - returnTemp;
    document.getElementById('fcu1-air-delta').value = delta !== 0 ? delta.toFixed(1) : '';
}

function updateFCU1WaterDelta() {
    const flow = parseFloat(document.getElementById('fcu1-water-flow').value) || 0;
    const returnTemp = parseFloat(document.getElementById('fcu1-water-return').value) || 0;
    const delta = flow - returnTemp;
    document.getElementById('fcu1-water-delta').value = delta > 0 ? delta.toFixed(1) : '';
}

function updateFCU1Airflow() {
    const width = parseFloat(document.getElementById('fcu1-grille-width').value) || 0;
    const height = parseFloat(document.getElementById('fcu1-grille-height').value) || 0;
    
    const tl = parseFloat(document.getElementById('fcu1-vel-tl').value) || 0;
    const tr = parseFloat(document.getElementById('fcu1-vel-tr').value) || 0;
    const c = parseFloat(document.getElementById('fcu1-vel-c').value) || 0;
    const bl = parseFloat(document.getElementById('fcu1-vel-bl').value) || 0;
    const br = parseFloat(document.getElementById('fcu1-vel-br').value) || 0;
    
    const avgVel = (tl + tr + c + bl + br) / 5;
    document.getElementById('fcu1-avg-vel').textContent = avgVel > 0 ? avgVel.toFixed(2) : '0.0';
    
    if (width > 0 && height > 0 && avgVel > 0) {
        const areaM2 = (width / 100) * (height / 100);
        const flowM3s = areaM2 * avgVel;
        const flowLs = Math.round(flowM3s * 1000);
        document.getElementById('fcu1-airflow').textContent = flowLs;
    } else {
        document.getElementById('fcu1-airflow').textContent = '0';
    }
}

// Setup checkbox groups
function setupCheckboxes() {
    document.querySelectorAll('.checkbox-group').forEach(group => {
        const checkboxes = group.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            // Visual feedback
            checkbox.addEventListener('change', function() {
                const item = this.closest('.checkbox-item');
                if (this.checked) {
                    item.classList.add('checked');
                    // Uncheck others in group
                    checkboxes.forEach(cb => {
                        if (cb !== this) {
                            cb.checked = false;
                            cb.closest('.checkbox-item').classList.remove('checked');
                        }
                    });
                } else {
                    item.classList.remove('checked');
                }
            });
        });
    });
}

// Add new FCU section
function addFCU() {
    if (currentFCUCount >= maxFCUs) {
        showToast('Maximum 10 FCUs reached', 'error');
        return;
    }
    
    currentFCUCount++;
    const fcuNumber = currentFCUCount;
    
    // Clone the first FCU section
    const template = document.getElementById('fcu1');
    const newFCU = template.cloneNode(true);
    
    // Update IDs and attributes
    newFCU.id = `fcu${fcuNumber}`;
    newFCU.setAttribute('data-fcu-number', fcuNumber);
    
    // Update all IDs in the cloned section
    updateFCUIds(newFCU, fcuNumber);
    
    // Clear all values
    clearFCUValues(newFCU);
    
    // Update number displays
    newFCU.querySelector('.fcu-number').textContent = fcuNumber;
    
    // Show remove button
    const removeBtn = newFCU.querySelector('.remove-fcu-btn');
    removeBtn.style.display = 'block';
    removeBtn.setAttribute('onclick', `removeFCU(${fcuNumber})`);
    
    // Add to container
    document.getElementById('fcu-container').appendChild(newFCU);
    
    // Update count display
    document.getElementById('fcu-count').textContent = currentFCUCount;
    
    // Show/hide add button
    if (currentFCUCount >= maxFCUs) {
        document.getElementById('add-fcu-btn').style.display = 'none';
    }
    
    // Setup event listeners for new FCU
    setupFCUCalculations(fcuNumber);
    setupCheckboxes();
    
    // Scroll to new FCU
    newFCU.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
    showToast(`FCU ${fcuNumber} added`);
}

// Remove FCU section
function removeFCU(fcuNumber) {
    if (currentFCUCount <= 1) {
        showToast('Cannot remove last FCU', 'error');
        return;
    }
    
    if (!confirm(`Remove FCU ${fcuNumber}?`)) return;
    
    const fcuElement = document.getElementById(`fcu${fcuNumber}`);
    if (fcuElement) {
        fcuElement.remove();
        currentFCUCount--;
        document.getElementById('fcu-count').textContent = currentFCUCount;
        document.getElementById('add-fcu-btn').style.display = 'block';
        
        // Renumber remaining FCUs
        renumberFCUs();
        
        showToast(`FCU ${fcuNumber} removed`);
    }
}

// Update all IDs in a cloned FCU section
function updateFCUIds(element, fcuNumber) {
    const elementsWithIds = element.querySelectorAll('[id]');
    elementsWithIds.forEach(el => {
        const oldId = el.id;
        const newId = oldId.replace(/fcu\d+/, `fcu${fcuNumber}`);
        el.id = newId;
        
        // Update associated labels
        const labels = element.querySelectorAll(`label[for="${oldId}"]`);
        labels.forEach(label => {
            label.setAttribute('for', newId);
        });
    });
}

// Clear all values in an FCU section
function clearFCUValues(element) {
    element.querySelectorAll('input[type="text"], input[type="number"]').forEach(input => {
        input.value = '';
    });
    
    element.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        cb.closest('.checkbox-item')?.classList.remove('checked');
    });
    
    // Reset calculated values
    const avgVel = element.querySelector('[id$="-avg-vel"]');
    const airflow = element.querySelector('[id$="-airflow"]');
    if (avgVel) avgVel.textContent = '0.0';
    if (airflow) airflow.textContent = '0';
}

// Renumber FCUs after deletion
function renumberFCUs() {
    const fcuSections = document.querySelectorAll('.fcu-section');
    fcuSections.forEach((section, index) => {
        const newNumber = index + 1;
        
        section.id = `fcu${newNumber}`;
        section.setAttribute('data-fcu-number', newNumber);
        section.querySelector('.fcu-number').textContent = newNumber;
        
        // Update remove button
        const removeBtn = section.querySelector('.remove-fcu-btn');
        removeBtn.setAttribute('onclick', `removeFCU(${newNumber})`);
        removeBtn.style.display = newNumber === 1 ? 'none' : 'block';
        
        // Update all IDs
        updateFCUIds(section, newNumber);
    });
}

// Setup calculations for specific FCU
function setupFCUCalculations(fcuNumber) {
    // Air delta T
    const supplyTemp = document.getElementById(`fcu${fcuNumber}-supply-temp`);
    const returnTemp = document.getElementById(`fcu${fcuNumber}-return-temp`);
    if (supplyTemp && returnTemp) {
        supplyTemp.addEventListener('input', () => updateFCUAirDelta(fcuNumber));
        returnTemp.addEventListener('input', () => updateFCUAirDelta(fcuNumber));
    }
    
    // Water delta T
    const waterFlow = document.getElementById(`fcu${fcuNumber}-water-flow`);
    const waterReturn = document.getElementById(`fcu${fcuNumber}-water-return`);
    if (waterFlow && waterReturn) {
        waterFlow.addEventListener('input', () => updateFCUWaterDelta(fcuNumber));
        waterReturn.addEventListener('input', () => updateFCUWaterDelta(fcuNumber));
    }
    
    // Airflow
    const airflowInputs = ['grille-width', 'grille-height', 'vel-tl', 'vel-tr', 'vel-c', 'vel-bl', 'vel-br'];
    airflowInputs.forEach(suffix => {
        const input = document.getElementById(`fcu${fcuNumber}-${suffix}`);
        if (input) {
            input.addEventListener('input', () => updateFCUAirflow(fcuNumber));
        }
    });
}

// Update air delta for specific FCU
function updateFCUAirDelta(fcuNumber) {
    const supply = parseFloat(document.getElementById(`fcu${fcuNumber}-supply-temp`)?.value) || 0;
    const returnTemp = parseFloat(document.getElementById(`fcu${fcuNumber}-return-temp`)?.value) || 0;
    const delta = supply - returnTemp;
    const deltaField = document.getElementById(`fcu${fcuNumber}-air-delta`);
    if (deltaField) {
        deltaField.value = delta !== 0 ? delta.toFixed(1) : '';
    }
}

// Update water delta for specific FCU
function updateFCUWaterDelta(fcuNumber) {
    const flow = parseFloat(document.getElementById(`fcu${fcuNumber}-water-flow`)?.value) || 0;
    const returnTemp = parseFloat(document.getElementById(`fcu${fcuNumber}-water-return`)?.value) || 0;
    const delta = flow - returnTemp;
    const deltaField = document.getElementById(`fcu${fcuNumber}-water-delta`);
    if (deltaField) {
        deltaField.value = delta > 0 ? delta.toFixed(1) : '';
    }
}

// Update airflow for specific FCU
function updateFCUAirflow(fcuNumber) {
    const width = parseFloat(document.getElementById(`fcu${fcuNumber}-grille-width`)?.value) || 0;
    const height = parseFloat(document.getElementById(`fcu${fcuNumber}-grille-height`)?.value) || 0;
    
    const tl = parseFloat(document.getElementById(`fcu${fcuNumber}-vel-tl`)?.value) || 0;
    const tr = parseFloat(document.getElementById(`fcu${fcuNumber}-vel-tr`)?.value) || 0;
    const c = parseFloat(document.getElementById(`fcu${fcuNumber}-vel-c`)?.value) || 0;
    const bl = parseFloat(document.getElementById(`fcu${fcuNumber}-vel-bl`)?.value) || 0;
    const br = parseFloat(document.getElementById(`fcu${fcuNumber}-vel-br`)?.value) || 0;
    
    const avgVel = (tl + tr + c + bl + br) / 5;
    const avgVelField = document.getElementById(`fcu${fcuNumber}-avg-vel`);
    if (avgVelField) {
        avgVelField.textContent = avgVel > 0 ? avgVel.toFixed(2) : '0.0';
    }
    
    if (width > 0 && height > 0 && avgVel > 0) {
        const areaM2 = (width / 100) * (height / 100);
        const flowM3s = areaM2 * avgVel;
        const flowLs = Math.round(flowM3s * 1000);
        const airflowField = document.getElementById(`fcu${fcuNumber}-airflow`);
        if (airflowField) {
            airflowField.textContent = flowLs;
        }
    } else {
        const airflowField = document.getElementById(`fcu${fcuNumber}-airflow`);
        if (airflowField) {
            airflowField.textContent = '0';
        }
    }
}

// Collect all form data
function collectFormData() {
    const data = {
        timestamp: new Date().toISOString(),
        fcuCount: currentFCUCount,
        site: document.getElementById('site').value,
        date: document.getElementById('date').value,
        time: document.getElementById('time').value,
        engineer: document.getElementById('engineer').value,
        
        // Get all input values
        locations: document.getElementById('locations').value,
        
        // Boiler data
        boilerFlow: document.getElementById('boiler-flow').value,
        boilerReturn: document.getElementById('boiler-return').value,
        boilerDelta: document.getElementById('boiler-delta').value,
        systemPressure: document.getElementById('system-pressure').value,
        vesselPressure: document.getElementById('vessel-pressure').value,
        
        // FCU data - collect all FCUs
        fcus: [],
        
        // Notes
        previousWork: document.getElementById('previous-work').value,
        otherNotes: document.getElementById('other-notes').value,
        nextSteps: document.getElementById('next-steps').value,
        
        // Collect all checkboxes
        checkboxes: {}
    };
    
    // Collect data from all FCU sections
    document.querySelectorAll('.fcu-section').forEach((section, index) => {
        const fcuNumber = index + 1;
        const fcuData = {};
        
        // Get all inputs within this FCU section
        section.querySelectorAll('input[type="text"], input[type="number"]').forEach(input => {
            const key = input.id.replace(`fcu${fcuNumber}-`, '');
            fcuData[key] = input.value;
        });
        
        // Get calculated values
        const avgVel = section.querySelector('[id$="-avg-vel"]');
        const airflow = section.querySelector('[id$="-airflow"]');
        if (avgVel) fcuData.avgVel = avgVel.textContent;
        if (airflow) fcuData.airflow = airflow.textContent;
        
        data.fcus.push(fcuData);
    });
    
    // Get all checked checkboxes
    document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        data.checkboxes[cb.id] = cb.checked;
    });
    
    return data;
}

// Save investigation
function saveInvestigation() {
    const data = collectFormData();
    
    if (!data.site) {
        showToast('Please enter a site name', 'error');
        return;
    }
    
    const investigations = JSON.parse(localStorage.getItem('fcu_investigations') || '[]');
    investigations.push(data);
    localStorage.setItem('fcu_investigations', JSON.stringify(investigations));
    
    showToast('Investigation saved successfully!');
    loadSavedList();
}

// Load saved investigations
function loadSavedList() {
    const investigations = JSON.parse(localStorage.getItem('fcu_investigations') || '[]');
    const list = document.getElementById('savedList');
    
    document.getElementById('saved-count').textContent = investigations.length;
    
    if (investigations.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z"/>
                </svg>
                <h3>No Saved Investigations</h3>
                <p>Complete and save your first investigation to see it here</p>
            </div>
        `;
        return;
    }
    
    list.innerHTML = investigations.reverse().map((inv, idx) => {
        const actualIdx = investigations.length - 1 - idx;
        const fcuCount = inv.fcuCount || (inv.fcus ? inv.fcus.length : 1);
        const firstFCU = inv.fcus && inv.fcus[0] ? inv.fcus[0].location : (inv.fcu1Location || 'N/A');
        return `
            <div class="saved-item">
                <h3>${inv.site || 'Untitled'} - ${fcuCount} FCU${fcuCount > 1 ? 's' : ''}</h3>
                <div class="meta">
                    📅 ${inv.date} ${inv.time} | 👷 ${inv.engineer}
                    ${inv.locations ? `| 📍 Units: ${inv.locations}` : `| First: ${firstFCU}`}
                </div>
                <div class="actions">
                    <button class="btn-primary" onclick="loadInvestigation(${actualIdx})">Load</button>
                    <button class="btn-secondary" onclick="viewDetails(${actualIdx})">View</button>
                    <button class="btn-danger" onclick="deleteInvestigation(${actualIdx})">Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

// Load investigation into form
function loadInvestigation(index) {
    const investigations = JSON.parse(localStorage.getItem('fcu_investigations') || '[]');
    const data = investigations[index];
    
    if (!data) return;
    
    // First, clear current form and reset to 1 FCU
    newForm();
    
    // Load basic text inputs
    const basicFields = ['site', 'date', 'time', 'engineer', 'locations', 
                        'boilerFlow', 'boilerReturn', 'boilerDelta', 'systemPressure', 'vesselPressure',
                        'previousWork', 'otherNotes', 'nextSteps'];
    
    basicFields.forEach(field => {
        const element = document.getElementById(field.replace(/([A-Z])/g, '-$1').toLowerCase());
        if (element && data[field]) {
            element.value = data[field];
        }
    });
    
    // Load FCU data
    if (data.fcus && data.fcus.length > 0) {
        // Add necessary FCUs
        while (currentFCUCount < data.fcus.length && currentFCUCount < maxFCUs) {
            addFCU();
        }
        
        // Load data for each FCU
        data.fcus.forEach((fcuData, index) => {
            const fcuNumber = index + 1;
            Object.keys(fcuData).forEach(key => {
                if (key === 'avgVel' || key === 'airflow') return; // Skip calculated values
                const element = document.getElementById(`fcu${fcuNumber}-${key}`);
                if (element) {
                    element.value = fcuData[key];
                }
            });
        });
    }
    
    // Load checkboxes
    if (data.checkboxes) {
        Object.keys(data.checkboxes).forEach(id => {
            const checkbox = document.getElementById(id);
            if (checkbox) {
                checkbox.checked = data.checkboxes[id];
                if (checkbox.checked) {
                    checkbox.closest('.checkbox-item')?.classList.add('checked');
                }
            }
        });
    }
    
    // Recalculate all FCUs
    updateBoilerDelta();
    for (let i = 1; i <= currentFCUCount; i++) {
        updateFCUAirDelta(i);
        updateFCUWaterDelta(i);
        updateFCUAirflow(i);
    }
    
    switchTab('form');
    showToast('Investigation loaded');
}

// Delete investigation
function deleteInvestigation(index) {
    if (!confirm('Are you sure you want to delete this investigation?')) return;
    
    const investigations = JSON.parse(localStorage.getItem('fcu_investigations') || '[]');
    investigations.splice(index, 1);
    localStorage.setItem('fcu_investigations', JSON.stringify(investigations));
    
    loadSavedList();
    showToast('Investigation deleted');
}

// View details (show summary)
function viewDetails(index) {
    const investigations = JSON.parse(localStorage.getItem('fcu_investigations') || '[]');
    const data = investigations[index];
    
    if (!data) return;
    
    let summary = `INVESTIGATION SUMMARY\n\n`;
    summary += `Site: ${data.site}\n`;
    summary += `Date: ${data.date} ${data.time}\n`;
    summary += `Engineer: ${data.engineer}\n`;
    summary += `Number of FCUs: ${data.fcuCount || (data.fcus ? data.fcus.length : 1)}\n\n`;
    summary += `BOILER:\n`;
    summary += `Flow: ${data.boilerFlow}°C, Return: ${data.boilerReturn}°C, ΔT: ${data.boilerDelta}°C\n`;
    summary += `Pressure: ${data.systemPressure} bar\n\n`;
    
    if (data.fcus && data.fcus.length > 0) {
        data.fcus.forEach((fcu, idx) => {
            summary += `FCU ${idx + 1} (${fcu.location || 'N/A'}):\n`;
            summary += `Room: ${fcu['room-temp']}°C / Setpoint: ${fcu.setpoint}°C\n`;
            summary += `Supply Air: ${fcu['supply-temp']}°C\n`;
            summary += `Water Flow: ${fcu['water-flow']}°C, Return: ${fcu['water-return']}°C\n`;
            const waterDelta = parseFloat(fcu['water-flow']) - parseFloat(fcu['water-return']);
            summary += `Water ΔT: ${isNaN(waterDelta) ? 'N/A' : waterDelta.toFixed(1)}°C\n`;
            summary += `Airflow: ${fcu.airflow} l/s\n\n`;
        });
    }
    
    alert(summary);
}

// Export as PDF (simplified - creates text export)
function exportPDF() {
    const data = collectFormData();
    
    if (!data.site) {
        showToast('Please enter site name before exporting', 'error');
        return;
    }
    
    let text = `FCU HEATING INVESTIGATION REPORT\n\n`;
    text += `Site: ${data.site}\n`;
    text += `Date: ${data.date} ${data.time}\n`;
    text += `Engineer: ${data.engineer}\n`;
    text += `Affected Units: ${data.locations}\n`;
    text += `Number of FCUs Tested: ${data.fcuCount || data.fcus.length}\n\n`;
    
    text += `BOILER/PLANT ROOM:\n`;
    text += `Flow Temperature: ${data.boilerFlow}°C\n`;
    text += `Return Temperature: ${data.boilerReturn}°C\n`;
    text += `Temperature Differential: ${data.boilerDelta}°C\n`;
    text += `System Pressure: ${data.systemPressure} bar\n\n`;
    
    if (data.fcus && data.fcus.length > 0) {
        data.fcus.forEach((fcu, idx) => {
            text += `FCU UNIT ${idx + 1} (${fcu.location || 'N/A'}):\n`;
            text += `Room Temperature: ${fcu['room-temp']}°C\n`;
            text += `Thermostat Setpoint: ${fcu.setpoint}°C\n`;
            text += `Supply Air Temperature: ${fcu['supply-temp']}°C\n`;
            text += `Return Air Temperature: ${fcu['return-temp']}°C\n`;
            text += `FCU Flow Temperature: ${fcu['water-flow']}°C\n`;
            text += `FCU Return Temperature: ${fcu['water-return']}°C\n`;
            const waterDelta = parseFloat(fcu['water-flow']) - parseFloat(fcu['water-return']);
            text += `Water Temperature Differential: ${isNaN(waterDelta) ? 'N/A' : waterDelta.toFixed(1)}°C\n`;
            text += `Average Air Velocity: ${fcu.avgVel} m/s\n`;
            text += `Calculated Airflow: ${fcu.airflow} l/s\n\n`;
        });
    }
    
    if (data.otherNotes) {
        text += `NOTES:\n${data.otherNotes}\n\n`;
    }
    
    if (data.nextSteps) {
        text += `ACTIONS TAKEN:\n${data.nextSteps}\n`;
    }
    
    // Create downloadable text file
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FCU_Investigation_${data.site}_${data.date.replace(/\//g, '-')}.txt`;
    a.click();
    
    showToast('Report exported!');
}

// Share investigation
async function shareInvestigation() {
    const data = collectFormData();
    
    if (!data.site) {
        showToast('Please enter site name before sharing', 'error');
        return;
    }
    
    const fcuSummary = data.fcus && data.fcus.length > 0 
        ? `${data.fcus.length} FCU${data.fcus.length > 1 ? 's' : ''} tested`
        : '1 FCU tested';
    const shareText = `FCU Investigation - ${data.site}\nDate: ${data.date}\n${fcuSummary}\nAffected Units: ${data.locations}`;
    
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'FCU Investigation',
                text: shareText
            });
            showToast('Shared successfully!');
        } catch (err) {
            console.log('Share cancelled');
        }
    } else {
        // Fallback - copy to clipboard
        navigator.clipboard.writeText(shareText).then(() => {
            showToast('Copied to clipboard!');
        });
    }
}

// New form
function newForm() {
    if (!confirm('Start a new form? Current data will be cleared.')) return;
    
    // Remove all FCUs except the first one
    const fcuSections = document.querySelectorAll('.fcu-section');
    for (let i = fcuSections.length - 1; i > 0; i--) {
        fcuSections[i].remove();
    }
    currentFCUCount = 1;
    document.getElementById('fcu-count').textContent = '1';
    document.getElementById('add-fcu-btn').style.display = 'block';
    
    document.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach(input => {
        input.value = '';
    });
    
    document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        cb.closest('.checkbox-item')?.classList.remove('checked');
    });
    
    // Reset date/time
    const now = new Date();
    document.getElementById('date').value = now.toLocaleDateString('en-GB');
    document.getElementById('time').value = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('engineer').value = 'K.Satchwell';
    
    // Clear calculations for all FCUs
    document.getElementById('boiler-delta').value = '';
    document.querySelectorAll('[id$="-air-delta"]').forEach(el => el.value = '');
    document.querySelectorAll('[id$="-water-delta"]').forEach(el => el.value = '');
    document.querySelectorAll('[id$="-avg-vel"]').forEach(el => el.textContent = '0.0');
    document.querySelectorAll('[id$="-airflow"]').forEach(el => el.textContent = '0');
    
    showToast('New form started');
}

// Show toast notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.style.background = type === 'error' ? '#e74c3c' : '#2ecc71';
    toast.style.display = 'block';
    
    setTimeout(() => {
        toast.style.display = 'none';
    }, 3000);
}
