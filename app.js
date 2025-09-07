// TechServe OS Installation Application
// Main JavaScript file that connects to server API

// API Configuration
const API_BASE_URL = 'https://8ba9443f8153.ngrok-free.app/api';

// Generate random order number (max 20 chars for database)
function generateOrderNumber() {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(1000 + Math.random() * 9000).toString();
    return `TS-${timestamp}${random}`;
}

// Application state
const appState = {
    currentStep: 1,
    installationType: null,
    selectedOS: [],
    selectedVersions: [],
    customerInfo: {},
    addOns: {},
    orderNumber: generateOrderNumber(),
    pricing: {},
    osData: [],
    isLoading: false,
    authToken: localStorage.getItem('techserve_auth_token') || null
};

// API Helper Functions
async function apiCall(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(appState.authToken ? { 'x-order-token': appState.authToken } : {})
        }
    };

    try {
        showLoading();
        const response = await fetch(url, { ...defaultOptions, ...options });
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `API request failed with status ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    } finally {
        hideLoading();
    }
}

// Loading functions
function showLoading() {
    document.getElementById('loading-spinner').classList.remove('hidden');
}

function hideLoading() {
    document.getElementById('loading-spinner').classList.add('hidden');
}

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    updateProgressIndicator();
});

// Initialize the application
async function initializeApp() {
    try {
        document.getElementById('order-number').textContent = appState.orderNumber;
        
        document.querySelectorAll('.component').forEach((component, index) => {
            if (index === 0) {
                component.classList.remove('hidden');
            } else {
                component.classList.add('hidden');
            }
        });
        
        await Promise.all([
            loadOSData(),
            loadPricing()
        ]);
        
    } catch (error) {
        console.error('Failed to initialize application:', error);
        alert('Failed to load application data. Please refresh the page.');
    }
}

// Load OS data from server
async function loadOSData() {
    try {
        const osData = await apiCall('/operating-systems');
        appState.osData = osData;
        populateOSOptions(osData);
    } catch (error) {
        console.error('Error loading OS data:', error);
    }
}

// Load pricing from server
async function loadPricing() {
    try {
        const pricingData = await apiCall('/pricing');
        appState.pricing = pricingData;
        updatePricingDisplay();
    } catch (error) {
        console.error('Error loading pricing:', error);
        alert('Failed to load pricing information. Please refresh the page.');
        throw error; // Don't use fallback pricing - force backend pricing
    }
}

// Update pricing display
function updatePricingDisplay() {
    document.getElementById('full-installation-price').textContent = `KSh ${appState.pricing.full_installation}`;
    document.getElementById('dual-boot-price').textContent = `KSh ${appState.pricing.dual_boot_installation}`;
    document.getElementById('drivers-price').textContent = `+KSh ${appState.pricing.additional_drivers}`;
    document.getElementById('office-price').textContent = `+KSh ${appState.pricing.office_suite}`;
    
    const pricingInfo = document.getElementById('pricing-info');
    pricingInfo.innerHTML = `
        <div class="bg-blue-50 p-4 rounded-lg">
            <div class="flex justify-between items-center mb-2">
                <h3 class="font-semibold">Full Installation</h3>
                <span class="text-blue-600 font-bold">KSh ${appState.pricing.full_installation}</span>
            </div>
            <p class="text-sm text-gray-600">Includes installation of a single OS with basic configuration</p>
        </div>
        <div class="bg-green-50 p-4 rounded-lg">
            <div class="flex justify-between items-center mb-2">
                <h3 class="font-semibold">Dual Boot Installation</h3>
                <span class="text-green-600 font-bold">KSh ${appState.pricing.dual_boot_installation}</span>
            </div>
            <p class="text-sm text-gray-600">Includes installation of two OSes with boot manager configuration</p>
        </div>
    `;
}

// Set up event listeners
function setupEventListeners() {
    // Navigation buttons
    document.getElementById('help-btn').addEventListener('click', () => toggleModal('help-modal'));
    document.getElementById('terms-btn').addEventListener('click', () => toggleModal('terms-modal'));
    document.getElementById('about-btn').addEventListener('click', () => toggleModal('about-modal'));
    document.getElementById('login-btn').addEventListener('click', showLoginView);
    
    // Modal close buttons
    document.getElementById('close-terms').addEventListener('click', () => toggleModal('terms-modal'));
    document.getElementById('close-help').addEventListener('click', () => toggleModal('help-modal'));
    document.getElementById('close-about').addEventListener('click', () => toggleModal('about-modal'));
    
    // Installation type selection
    document.querySelectorAll('.install-type').forEach(type => {
        type.addEventListener('click', () => selectInstallationType(type.dataset.type));
    });
    
    // Back and continue buttons
    document.querySelectorAll('.back-btn').forEach(btn => {
        btn.addEventListener('click', goToPreviousStep);
    });
    
    document.querySelectorAll('.continue-btn').forEach(btn => {
        btn.addEventListener('click', goToNextStep);
    });
    
    // Dual OS selection
    document.getElementById('dual-os-1').addEventListener('change', validateDualSelection);
    document.getElementById('dual-os-2').addEventListener('change', validateDualSelection);
    
    // Order submission
    document.getElementById('submit-order-btn').addEventListener('click', submitOrder);
    
    // Return home button
    document.getElementById('return-home-btn').addEventListener('click', resetForm);
    
    // Order tracking
    document.getElementById('track-order-btn').addEventListener('click', trackOrders);
    
    // Back buttons
    document.getElementById('back-to-login').addEventListener('click', showLoginView);
    document.getElementById('back-to-home-btn').addEventListener('click', showClientView);
    
    // Form validation
    setupFormValidation();
}

// Populate OS options
function populateOSOptions(osData) {
    const osOptionsContainer = document.getElementById('os-options-container');
    const dualOS1 = document.getElementById('dual-os-1');
    const dualOS2 = document.getElementById('dual-os-2');
    
    osOptionsContainer.innerHTML = '';
    dualOS1.innerHTML = '<option value="">Select First OS</option>';
    dualOS2.innerHTML = '<option value="">Select Second OS</option>';
    
    osData.forEach(os => {
        if (!os.versions || os.versions.length === 0) return;
        
        const osOption = document.createElement('div');
        osOption.className = 'os-option border-2 border-gray-200 rounded-lg p-4 text-center cursor-pointer card-hover bg-white hover:bg-blue-50';
        osOption.dataset.osId = os.id;
        
        let icon = 'fas fa-desktop';
        let colorClass = 'text-blue-600';
        
        if (os.name.toLowerCase().includes('windows')) {
            icon = 'fab fa-windows';
            colorClass = 'text-blue-600';
        } else if (os.name.toLowerCase().includes('ubuntu')) {
            icon = 'fab fa-ubuntu';
            colorClass = 'text-orange-600';
        } else if (os.name.toLowerCase().includes('linux')) {
            icon = 'fab fa-linux';
            colorClass = 'text-gray-800';
        }
        
        osOption.innerHTML = `
            <div class="bg-gray-100 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
                <i class="${icon} ${colorClass} text-xl"></i>
            </div>
            <h3 class="font-semibold text-gray-800">${os.name}</h3>
            <p class="text-sm text-gray-500">${os.versions.length} versions available</p>
        `;
        
        osOption.addEventListener('click', () => selectSingleOS(os.id));
        osOptionsContainer.appendChild(osOption);
        
        const option1 = document.createElement('option');
        option1.value = os.id;
        option1.textContent = os.name;
        dualOS1.appendChild(option1.cloneNode(true));
        
        const option2 = option1.cloneNode(true);
        dualOS2.appendChild(option2);
    });
}

// Select installation type
function selectInstallationType(type) {
    const previousState = {
        installationType: appState.installationType,
        selectedOS: [...appState.selectedOS],
        selectedVersions: [...appState.selectedVersions]
    };
    
    if (appState.installationType !== type) {
        if (appState.selectedOS.length > 0) {
            const shouldClear = confirm(`Switching installation type will clear your current OS selections. Continue?`);
            if (!shouldClear) return;
        }
        
        appState.selectedOS = [];
        appState.selectedVersions = [];
        
        document.querySelectorAll('.os-option.selected').forEach(el => el.classList.remove('selected'));
        document.getElementById('dual-os-1').value = '';
        document.getElementById('dual-os-2').value = '';
        clearDualSelectionError();
    }
    
    appState.installationType = type;
    
    document.querySelectorAll('.install-type').forEach(el => {
        if (el.dataset.type === type) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
    
    if (type === 'full') {
        document.getElementById('os-selection-full').classList.remove('hidden');
        document.getElementById('os-selection-dual').classList.add('hidden');
    } else {
        document.getElementById('os-selection-full').classList.add('hidden');
        document.getElementById('os-selection-dual').classList.remove('hidden');
    }
    
    showUndoButton(previousState);
    updateRealtimeSummary();
    enableContinueButton();
}

// Show undo button
function showUndoButton(previousState) {
    if (previousState.installationType && previousState.installationType !== appState.installationType) {
        const undoButton = document.getElementById('undo-selection-btn');
        if (undoButton) {
            undoButton.classList.remove('hidden');
            undoButton.onclick = () => undoSelection(previousState);
            
            setTimeout(() => {
                undoButton.classList.add('hidden');
            }, 10000);
        }
    }
}

// Undo selection
function undoSelection(previousState) {
    appState.installationType = previousState.installationType;
    appState.selectedOS = [...previousState.selectedOS];
    appState.selectedVersions = [...previousState.selectedVersions];
    
    document.querySelectorAll('.install-type').forEach(el => {
        if (el.dataset.type === previousState.installationType) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
    
    if (previousState.installationType === 'full') {
        document.getElementById('os-selection-full').classList.remove('hidden');
        document.getElementById('os-selection-dual').classList.add('hidden');
        
        if (previousState.selectedOS.length > 0) {
            document.querySelectorAll('.os-option').forEach(el => {
                if (el.dataset.osId === previousState.selectedOS[0].toString()) {
                    el.classList.add('selected');
                } else {
                    el.classList.remove('selected');
                }
            });
        }
    } else {
        document.getElementById('os-selection-full').classList.add('hidden');
        document.getElementById('os-selection-dual').classList.remove('hidden');
        
        if (previousState.selectedOS.length >= 2) {
            document.getElementById('dual-os-1').value = previousState.selectedOS[0] || '';
            document.getElementById('dual-os-2').value = previousState.selectedOS[1] || '';
        }
    }
    
    document.getElementById('undo-selection-btn').classList.add('hidden');
    updateRealtimeSummary();
    
    if (previousState.selectedOS.length > 0) {
        enableContinueButton();
    } else {
        disableContinueButton();
    }
}

// Select single OS
function selectSingleOS(osId) {
    appState.selectedOS = [parseInt(osId)];
    appState.selectedVersions = [];
    
    document.querySelectorAll('.os-option').forEach(el => {
        if (el.dataset.osId === osId.toString()) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
    
    updateRealtimeSummary();
    enableContinueButton();
}

// Validate dual selection
function validateDualSelection() {
    const os1 = parseInt(document.getElementById('dual-os-1').value);
    const os2 = parseInt(document.getElementById('dual-os-2').value);
    
    if (os1 && os2 && os1 !== os2) {
        appState.selectedOS = [os1, os2];
        appState.selectedVersions = [];
        enableContinueButton();
        clearDualSelectionError();
        updateRealtimeSummary();
    } else {
        appState.selectedOS = [];
        appState.selectedVersions = [];
        disableContinueButton();
        updateRealtimeSummary();
        
        if (os1 && os2 && os1 === os2) {
            showDualSelectionError('Please select two different operating systems');
        } else if (!os1 || !os2) {
            showDualSelectionError('Please select both operating systems');
        }
    }
}

// Show dual selection error
function showDualSelectionError(message) {
    clearDualSelectionError();
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'dual-selection-error bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mt-2';
    errorDiv.textContent = message;
    
    const dualSelection = document.getElementById('os-selection-dual');
    dualSelection.appendChild(errorDiv);
}

// Clear dual selection error
function clearDualSelectionError() {
    const existingError = document.querySelector('.dual-selection-error');
    if (existingError) {
        existingError.remove();
    }
}

// Prepare version selection
function prepareVersionSelection() {
    const container = document.getElementById('version-selection-container');
    container.innerHTML = '';
    
    if (appState.installationType === 'full') {
        const os = appState.osData.find(os => os.id === appState.selectedOS[0]);
        createVersionSelector(os, 0);
    } else {
        const os1 = appState.osData.find(os => os.id === appState.selectedOS[0]);
        const os2 = appState.osData.find(os => os.id === appState.selectedOS[1]);
        
        createVersionSelector(os1, 0);
        createVersionSelector(os2, 1);
    }
}

// Create version selector
function createVersionSelector(os, index) {
    const container = document.getElementById('version-selection-container');
    
    const selectorDiv = document.createElement('div');
    selectorDiv.className = 'mb-6';
    
    selectorDiv.innerHTML = `
        <h3 class="text-lg font-semibold text-gray-800 mb-4">Select ${os.name} Version</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3" id="version-options-${index}">
        </div>
    `;
    
    container.appendChild(selectorDiv);
    
    const versionsContainer = document.getElementById(`version-options-${index}`);
    
    os.versions.forEach(version => {
        if (!version.is_active) return;
        
        const versionOption = document.createElement('div');
        versionOption.className = 'version-option border-2 border-gray-200 rounded-lg p-3 cursor-pointer card-hover bg-white hover:bg-blue-50';
        versionOption.dataset.osIndex = index;
        versionOption.dataset.versionId = version.id;
        
        versionOption.innerHTML = `
            <div class="flex items-center">
                <div class="bg-gray-100 w-8 h-8 rounded-full flex items-center justify-center mr-3">
                    <i class="fas fa-compact-disc text-gray-600"></i>
                </div>
                <div>
                    <h4 class="font-medium text-gray-800">${version.version}</h4>
                    <p class="text-sm text-gray-500">${os.name}</p>
                </div>
            </div>
        `;
        
        versionOption.addEventListener('click', () => selectVersion(index, version.id));
        versionsContainer.appendChild(versionOption);
    });
}

// Select version
function selectVersion(osIndex, versionId) {
    if (!appState.selectedVersions) {
        appState.selectedVersions = [];
    }
    
    appState.selectedVersions[osIndex] = parseInt(versionId);
    
    document.querySelectorAll(`[data-os-index="${osIndex}"]`).forEach(el => {
        if (el.dataset.versionId === versionId.toString()) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
    
    updateRealtimeSummary();
    
    const expectedVersions = appState.installationType === 'full' ? 1 : 2;
    const selectedVersions = appState.selectedVersions.filter(v => v != null).length;
    
    if (selectedVersions === expectedVersions) {
        enableContinueButton();
    } else {
        disableContinueButton();
    }
}

// Go to next step
function goToNextStep() {
    if (appState.currentStep === 1) {
        if (!appState.installationType) {
            alert('Please select an installation type');
            return;
        }
    } else if (appState.currentStep === 2) {
        if (appState.selectedOS.length === 0) {
            alert('Please select operating system(s)');
            return;
        }
        prepareVersionSelection();
    } else if (appState.currentStep === 3) {
        const expectedVersions = appState.installationType === 'full' ? 1 : 2;
        const selectedVersions = appState.selectedVersions.filter(v => v != null).length;
        if (selectedVersions < expectedVersions) {
            alert(`Please select ${expectedVersions === 1 ? 'a version' : 'versions for both operating systems'}`);
            return;
        }
    } else if (appState.currentStep === 4 && !validateCustomerForm()) {
        return;
    }
    
    if (appState.currentStep < 5) {
        document.getElementById(`component-${appState.currentStep}`).classList.add('hidden');
        
        appState.currentStep++;
        document.getElementById(`component-${appState.currentStep}`).classList.remove('hidden');
        
        updateProgressIndicator();
        
        if (appState.currentStep === 5) {
            // Collect customer info before showing summary
            if (appState.currentStep === 5) {
                appState.customerInfo = {
                    name: document.getElementById('customer-name').value.trim(),
                    email: document.getElementById('customer-email').value.trim(),
                    phone: document.getElementById('customer-phone').value.trim(),
                    address: document.getElementById('customer-address').value.trim()
                };
            }
            updateOrderSummary();
            // Enable submit button for step 5
            enableSubmitButton();
        } else {
            disableContinueButton();
        }
        if (appState.currentStep === 3) {
            const expectedVersions = appState.installationType === 'full' ? 1 : 2;
            const selectedVersions = appState.selectedVersions.filter(v => v != null).length;
            if (selectedVersions >= expectedVersions) {
                enableContinueButton();
            }
        }
    }
}

// Go to previous step
function goToPreviousStep() {
    if (appState.currentStep > 1) {
        document.getElementById(`component-${appState.currentStep}`).classList.add('hidden');
        
        appState.currentStep--;
        document.getElementById(`component-${appState.currentStep}`).classList.remove('hidden');
        
        updateProgressIndicator();
        
        if (appState.currentStep === 1 && appState.installationType) {
            enableContinueButton();
        } else if (appState.currentStep === 2 && appState.selectedOS.length > 0) {
            enableContinueButton();
        } else if (appState.currentStep === 3 && appState.selectedVersions.length > 0) {
            enableContinueButton();
        } else if (appState.currentStep === 4) {
            // On step 4, disable submit button and enable continue button if form is valid
            const submitBtn = document.getElementById('submit-order-btn');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
            }
            if (validateCustomerForm()) {
                enableContinueButton();
            }
        }
    }
}

// Update progress indicator
function updateProgressIndicator() {
    const progressSteps = document.querySelectorAll('.flex.flex-col.items-center');
    
    progressSteps.forEach((step, index) =>{
        const circle = step.querySelector('div:first-child');
        const label = step.querySelector('div:last-child');
        
        if (index < appState.currentStep - 1) {
            circle.className = 'rounded-full h-10 w-10 flex items-center justify-center bg-green-600 text-white';
            circle.innerHTML = '<i class="fas fa-check"></i>';
            label.className = 'mt-2 text-sm font-medium text-green-600';
        } else if (index === appState.currentStep - 1) {
            circle.className = 'rounded-full h-10 w-10 flex items-center justify-center bg-blue-600 text-white';
            circle.textContent = index + 1;
            label.className = 'mt-2 text-sm font-medium text-blue-600';
        } else {
            circle.className = 'rounded-full h-10 w-10 flex items-center justify-center bg-gray-300';
            circle.textContent = index + 1;
            label.className = 'mt-2 text-sm font-medium text-gray-500';
        }
    });
    
    const lines = document.querySelectorAll('.h-1.w-16');
    lines.forEach((line, index) => {
        if (index < appState.currentStep - 1) {
            line.className = 'h-1 w-16 bg-green-600';
        } else {
            line.className = 'h-1 w-16 bg-gray-300';
        }
    });
}

// Enable/disable continue button
function enableContinueButton() {
    document.querySelectorAll('.continue-btn').forEach(btn => {
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
    });
}

function disableContinueButton() {
    document.querySelectorAll('.continue-btn').forEach(btn => {
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
    });
    
    // Also disable submit button if not on step 5
    if (appState.currentStep !== 5) {
        const submitBtn = document.getElementById('submit-order-btn');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    }
}

function enableSubmitButton() {
    const submitBtn = document.getElementById('submit-order-btn');
    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
}

// Form validation setup
function setupFormValidation() {
    const inputs = document.querySelectorAll('#component-4 input, #component-4 textarea');
    
    inputs.forEach(input => {
        input.addEventListener('blur', function() {
            validateField(this);
        });
        
        input.addEventListener('input', function() {
            clearValidation(this);
        });
    });
}

// Validate individual field
function validateField(field) {
    if (field.hasAttribute('required') && !field.value.trim()) {
        showError(field, 'This field is required');
        return false;
    }
    
    if (field.type === 'email' && field.value.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(field.value)) {
            showError(field, 'Please enter a valid email address');
            return false;
        }
    }
    
    if (field.id === 'customer-phone' && field.value.trim()) {
        const phoneRegex = /^07\d{8}$/;
        if (!phoneRegex.test(field.value.replace(/[\s-]/g, ''))) {
            showError(field, 'Phone number must start with 07 and have 10 digits');
            return false;
        }
    }
    
    clearValidation(field);
    return true;
}

// Show field error
function showError(field, message) {
    clearValidation(field);
    
    field.classList.add('border-red-500');
    
    const error = document.createElement('p');
    error.className = 'text-red-500 text-xs italic mt-1 field-error';
    error.textContent = message;
    
    field.parentNode.appendChild(error);
}

// Clear field validation
function clearValidation(field) {
    field.classList.remove('border-red-500');
    
    const error = field.parentNode.querySelector('.field-error');
    if (error) {
        error.remove();
    }
}

// Validate entire customer form
function validateCustomerForm() {
    const requiredFields = document.querySelectorAll('#component-4 input[required], #component-4 textarea[required]');
    let isValid = true;
    
    requiredFields.forEach(field => {
        if (!validateField(field)) {
            isValid = false;
        }
    });
    
    return isValid;
}

// Submit order
async function submitOrder() {
    if (!validateCustomerForm()) {
        return;
    }
    
    appState.customerInfo = {
        name: document.getElementById('customer-name').value.trim(),
        email: document.getElementById('customer-email').value.trim(),
        phone: document.getElementById('customer-phone').value.trim(),
        address: document.getElementById('customer-address').value.trim()
    };
    
    appState.addOns = {
        additionalDrivers: document.getElementById('additional-drivers').checked,
        officeSuite: document.getElementById('office-suite').checked
    };
    
    const orderData = {
        orderNumber: appState.orderNumber,
        installationType: appState.installationType,
        customerName: appState.customerInfo.name,
        customerEmail: appState.customerInfo.email,
        customerPhone: appState.customerInfo.phone,
        customerAddress: appState.customerInfo.address,
        osSelections: [],
        addons: []
    };
    
    if (appState.installationType === 'full') {
        const os = appState.osData.find(os => os.id === appState.selectedOS[0]);
        const version = os.versions.find(v => v.id === appState.selectedVersions[0]);
        
        orderData.osSelections.push({
            osId: appState.selectedOS[0],
            versionId: appState.selectedVersions[0],
            osName: os.name,
            versionName: version.version
        });
    } else {
        const os1 = appState.osData.find(os => os.id === appState.selectedOS[0]);
        const version1 = os1.versions.find(v => v.id === appState.selectedVersions[0]);
        const os2 = appState.osData.find(os => os.id === appState.selectedOS[1]);
        const version2 = os2.versions.find(v => v.id === appState.selectedVersions[1]);
        
        orderData.osSelections.push(
            {
                osId: appState.selectedOS[0],
                versionId: appState.selectedVersions[0],
                osName: os1.name,
                versionName: version1.version
            },
            {
                osId: appState.selectedOS[1],
                versionId: appState.selectedVersions[1],
                osName: os2.name,
                versionName: version2.version
            }
        );
    }
    
    if (appState.addOns.additionalDrivers) {
        orderData.addons.push({
            type: 'additional_drivers',
            price: appState.pricing.additional_drivers
        });
    }
    
    if (appState.addOns.officeSuite) {
        orderData.addons.push({
            type: 'office_suite',
            price: appState.pricing.office_suite
        });
    }
    
    try {
        const response = await apiCall('/orders', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });
        
        alert('Order submitted successfully! Your order number is: ' + appState.orderNumber);
        // Reset form and go back to step 1
        resetForm();
    } catch (error) {
        console.error('Error submitting order:', error);
        alert('Failed to submit your order. Please try again. Error: ' + (error.message || 'Unknown error'));
    }
}

// Update real-time summary for data integrity
function updateRealtimeSummary() {
    const summaryElements = document.querySelectorAll('.live-summary');
    if (summaryElements.length > 0) {
        summaryElements.forEach(element => {
            let summaryText = 'No selections made';
            
            if (appState.installationType) {
                summaryText = `${appState.installationType === 'full' ? 'Full Installation' : 'Dual Boot Installation'}`;
                
                if (appState.selectedOS.length > 0) {
                    try {
                        if (appState.installationType === 'full') {
                            const os = appState.osData.find(os => os.id === appState.selectedOS[0]);
                            const version = os && appState.selectedVersions[0] ? 
                                os.versions.find(v => v.id === appState.selectedVersions[0]) : null;
                            
                            if (os && version) {
                                summaryText += ` - ${os.name} (${version.version})`;
                            } else if (os) {
                                summaryText += ` - ${os.name} (version pending)`;
                            }
                        } else {
                            const os1 = appState.osData.find(os => os.id === appState.selectedOS[0]);
                            const os2 = appState.osData.find(os => os.id === appState.selectedOS[1]);
                            
                            let osText = '';
                            if (os1) osText += os1.name;
                            if (os2) osText += (osText ? ' + ' : '') + os2.name;
                            
                            if (osText) {
                                summaryText += ` - ${osText}`;
                            }
                        }
                    } catch (error) {
                        console.error('Error updating real-time summary:', error);
                    }
                }
            }
            
            element.textContent = summaryText;
        });
    }
}

// Update order summary
function updateOrderSummary() {
    if (!appState.installationType || !appState.selectedOS.length || !appState.osData.length) {
        console.error('Missing required data for order summary');
        document.getElementById('summary-os').textContent = 'Error: Missing order data';
        document.getElementById('summary-type').textContent = 'Error: Missing data';
        return;
    }
    
    document.getElementById('summary-order-number').textContent = appState.orderNumber;
    document.getElementById('summary-type').textContent = 
        appState.installationType === 'full' ? 'Full Installation' : 'Dual Boot Installation';
    
    let osText = 'Not specified';
    try {
        if (appState.installationType === 'full') {
            const os = appState.osData.find(os => os.id === appState.selectedOS[0]);
            const version = os ? os.versions.find(v => v.id === appState.selectedVersions[0]) : null;
            if (os && version) {
                osText = `${os.name} (${version.version})`;
            } else if (os) {
                osText = `${os.name} (Version not selected)`;
            }
        } else if (appState.installationType === 'dual') {
            const os1 = appState.osData.find(os => os.id === appState.selectedOS[0]);
            const version1 = os1 ? os1.versions.find(v => v.id === appState.selectedVersions[0]) : null;
            const os2 = appState.osData.find(os => os.id === appState.selectedOS[1]);
            const version2 = os2 ? os2.versions.find(v => v.id === appState.selectedVersions[1]) : null;
            
            let part1 = 'First OS not selected';
            let part2 = 'Second OS not selected';
            
            if (os1 && version1) {
                part1 = `${os1.name} (${version1.version})`;
            } else if (os1) {
                part1 = `${os1.name} (Version not selected)`;
            }
            
            if (os2 && version2) {
                part2 = `${os2.name} (${version2.version})`;
            } else if (os2) {
                part2 = `${os2.name} (Version not selected)`;
            }
            
            osText = `${part1} + ${part2}`;
        }
    } catch (error) {
        console.error('Error building OS summary:', error);
        osText = 'Error loading OS information';
    }
    
    document.getElementById('summary-os').textContent = osText;
    
    let basePrice = appState.installationType === 'full' 
        ? appState.pricing.full_installation 
        : appState.pricing.dual_boot_installation;
    let totalPrice = basePrice;
    
    document.getElementById('summary-base-price').textContent = `KSh ${basePrice}`;
    
    const addonsContainer = document.getElementById('summary-addons');
    addonsContainer.innerHTML = '';
    
    if (appState.addOns.additionalDrivers) {
        totalPrice += appState.pricing.additional_drivers;
        addonsContainer.innerHTML += `<div class="text-gray-700"><span class="font-medium">Additional Drivers:</span> +KSh ${appState.pricing.additional_drivers}</div>`;
    }
    
    if (appState.addOns.officeSuite) {
        totalPrice += appState.pricing.office_suite;
        addonsContainer.innerHTML += `<div class="text-gray-700"><span class="font-medium">Office Suite:</span> +KSh ${appState.pricing.office_suite}</div>`;
    }
    
    document.getElementById('summary-total-price').textContent = `KSh ${totalPrice}`;
    
    document.getElementById('summary-customer').innerHTML = `
        <div>${appState.customerInfo.name}</div>
        <div>${appState.customerInfo.email}</div>
        <div>${appState.customerInfo.phone}</div>
        <div>${appState.customerInfo.address}</div>
    `;
}

// Reset form to initial state
function resetForm() {
    appState.currentStep = 1;
    appState.installationType = null;
    appState.selectedOS = [];
    appState.selectedVersions = [];
    appState.customerInfo = {};
    appState.addOns = {};
    appState.orderNumber = generateOrderNumber();
    
    document.getElementById('order-number').textContent = appState.orderNumber;
    
    document.getElementById('customer-name').value = '';
    document.getElementById('customer-email').value = '';
    document.getElementById('customer-phone').value = '';
    document.getElementById('customer-address').value = '';
    document.getElementById('additional-drivers').checked = false;
    document.getElementById('office-suite').checked = false;
    
    document.querySelectorAll('.selected').forEach(el => el.classList.remove('selected'));
    document.getElementById('dual-os-1').value = '';
    document.getElementById('dual-os-2').value = '';
    
    document.querySelectorAll('.component').forEach((component, index) => {
        if (index === 0) {
            component.classList.remove('hidden');
        } else {
            component.classList.add('hidden');
        }
    });
    
    updateProgressIndicator();
    disableContinueButton();
    showClientView();
}

// View management
function showClientView() {
    document.getElementById('client-view').classList.remove('hidden');
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('order-status-view').classList.add('hidden');
}

function showLoginView() {
    document.getElementById('client-view').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('order-status-view').classList.add('hidden');
}

// Track orders
async function trackOrders() {
    const email = document.getElementById('login-email').value.trim();
    const phone = document.getElementById('login-phone').value.trim();
    
    if (!email || !phone) {
        alert('Please fill in both email and phone number');
        return;
    }
    
    const phoneRegex = /^07\d{8}$/;
    if (!phoneRegex.test(phone.replace(/[\s-]/g, ''))) {
        alert('Please enter a valid phone number (format: 0793587167)');
        return;
    }
    
    try {
        // First get an authentication token
        const authResponse = await fetch(`${API_BASE_URL}/auth/order-token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, phone })
        });
        
        if (!authResponse.ok) {
            const errorData = await authResponse.json().catch(() => ({}));
            throw new Error(errorData.error || 'Authentication failed');
        }
        
        const { token } = await authResponse.json();
        
        // Store the token for future requests
        appState.authToken = token;
        localStorage.setItem('techserve_auth_token', token);
        
        // Now fetch orders with the token
        const orders = await apiCall('/orders/find', { method: 'POST' });
        
        displayOrders(orders);
        
        document.getElementById('login-view').classList.add('hidden');
        document.getElementById('order-status-view').classList.remove('hidden');
    } catch (error) {
        console.error('Error tracking orders:', error);
        alert(error.message || 'No orders found with the provided information.');
    }
}

// Display orders
function displayOrders(orders) {
    const container = document.getElementById('orders-container');
    
    if (!orders || orders.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-center">No orders found.</p>';
        return;
    }
    
    container.innerHTML = '';
    
    orders.forEach(order => {
        const orderDiv = document.createElement('div');
        orderDiv.className = 'bg-gray-50 p-4 rounded-lg mb-4';
        
        const statusClass = getStatusClass(order.status);
        const progressWidth = getProgressWidth(order.status);
        
        orderDiv.innerHTML = `
            <div class="flex justify-between items-center mb-3">
                <h3 class="font-semibold text-lg">Order #${order.order_number}</h3>
                <span class="px-3 py-1 rounded-full text-xs ${statusClass}">${order.status.toUpperCase()}</span>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <p class="text-gray-600"><strong>Type:</strong> ${order.installation_type === 'full' ? 'Full Installation' : 'Dual Boot'}</p>
                    <p class="text-gray-600"><strong>Date:</strong> ${new Date(order.created_at).toLocaleDateString()}</p>
                </div>
                <div>
                    <p class="text-gray-600"><strong>OS:</strong> ${getOSText(order)}</p>
                    <p class="text-gray-600"><strong>Updated:</strong> ${new Date(order.updated_at).toLocaleDateString()}</p>
                </div>
            </div>
            
            <div class="mb-3">
                <div class="flex justify-between text-sm text-gray-600 mb-1">
                    <span>Progress</span>
                    <span>${Math.round(progressWidth)}%</span>
                </div>
                <div class="w-full bg-gray-200 rounded-full h-2">
                    <div class="h-2 rounded-full transition-all duration-300 ${getProgressColor(order.status)}" style="width: ${progressWidth}%"></div>
                </div>
            </div>
        `;
        
        container.appendChild(orderDiv);
    });
}

// Helper function to get OS text for order display
function getOSText(order) {
    if (!order.os_selections || order.os_selections.length === 0) {
        return 'Not specified';
    }
    
    return order.os_selections.map(sel => sel.version_name || sel.os_name).join(' + ');
}

// Get status styling class
function getStatusClass(status) {
    switch (status.toLowerCase()) {
        case 'pending':
            return 'order-status-pending';
        case 'in_progress':
            return 'order-status-progress';
        case 'completed':
            return 'order-status-completed';
        case 'rejected':
            return 'order-status-rejected';
        default:
            return 'order-status-pending';
    }
}

// Get progress width based on status
function getProgressWidth(status) {
    switch (status.toLowerCase()) {
        case 'pending':
            return 25;
        case 'in_progress':
            return 60;
        case 'completed':
            return 100;
        case 'rejected':
            return 100;
        default:
            return 25;
    }
}

// Get progress bar color
function getProgressColor(status) {
    switch (status.toLowerCase()) {
        case 'pending':
            return 'bg-yellow-500';
        case 'in_progress':
            return 'bg-blue-500';
        case 'completed':
            return 'bg-green-500';
        case 'rejected':
            return 'bg-red-500';
        default:
            return 'bg-gray-500';
    }
}

// Toggle modal visibility
function toggleModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.toggle('hidden');
}

// Error handling
window.addEventListener('error', function(event) {
    console.error('JavaScript Error:', event.error);
});

window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled Promise Rejection:', event.reason);
});
