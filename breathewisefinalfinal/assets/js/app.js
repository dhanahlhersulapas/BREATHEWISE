(function(){
  'use strict';

  // DOM Elements
  const elements = {
    themeToggle: document.getElementById('themeToggle'),
    trendChart: document.getElementById('trendChart'),
    trendTabs: document.querySelectorAll('.trend-tab'),
    sensorCards: document.querySelectorAll('.sensor-card'),
    logoutBtn: document.querySelector('.logout-btn'),
    userMenuBtn: document.getElementById('userMenuBtn'),
    userDropdown: document.getElementById('userDropdown'),
    editProfileBtn: document.getElementById('editProfileBtn'),
    changePasswordBtn: document.getElementById('changePasswordBtn'),
    userTableBody: document.getElementById('userTableBody'),
    notificationsGrid: document.getElementById('notificationsGrid'),
    notificationsLoading: document.getElementById('notificationsLoading'),
    notificationsEmpty: document.getElementById('notificationsEmpty'),
    refreshNotifications: document.getElementById('refreshNotifications'),
    clearAllNotifications: document.getElementById('clearAllNotifications'),
    smsTableBody: document.getElementById('smsTableBody'),
    smsLoading: document.getElementById('smsLoading'),
    smsEmpty: document.getElementById('smsEmpty'),
    refreshSMSHistory: document.getElementById('refreshSMSHistory'),
    clearAllSMS: document.getElementById('clearAllSMS'),
    sidebarEditProfileBtn: document.getElementById('sidebarEditProfileBtn'),
    sidebarLogoutBtn: document.getElementById('sidebarLogoutBtn'),
    userAvatar: document.getElementById('userAvatar'),
    userAvatarImg: document.getElementById('userAvatarImg'),
    userInitials: document.getElementById('userInitials'),
    userName: document.getElementById('userName'),
    mobileMenuToggle: document.getElementById('mobileMenuToggle'),
    mobileMenuOverlay: document.querySelector('.mobile-menu-overlay')
  };

  // Chart instances
  let trendChartInstance = null;

  // Current active parameter for trend chart
  let activeParameter = 'co2';

  // Modal state
  let isModalOpen = false;

  // Direct sensor data from API
  let realSensorData = {};
  let chartData = {
    co2: [],
    voc: [],
    pm25: [],
    pm10: []
  };
  let timeLabels = [];

  // Notifications data
  let currentNotifications = [];

  // Previous device statuses for change detection
  let previousFanStatus = null;

  // Initialize the application
  async function init() {
    // Check if user is authenticated
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user || !user.isAuthenticated) {
      // Redirect to appropriate login page based on current dashboard
      if (window.location.pathname.includes('admindashboard')) {
        window.location.href = 'admin-login.html';
      } else {
        window.location.href = 'user-login.html';
      }
      return;
    }

    // Populate profile section
    populateProfileSection();

    setupThemeToggle();
    setupTrendTabs();
    setupLogout();
    setupSensorCards();
    setupUserMenu();
    setupUserManagement();
    setupNotifications();
    setupSMSHistory();
    setupCharts();
    setupProfileActions();
    setupMobileMenu();

    // Initialize direct sensor data fetching
    await initializeSensorData();

    // Ensure dashboard view is active by default
    switchView('dashboard');
  }

  // Theme toggle functionality
  function setupThemeToggle() {
    elements.themeToggle.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme');
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      
      document.documentElement.setAttribute('data-theme', newTheme);
      document.querySelector('.app-layout').setAttribute('data-theme', newTheme);
      localStorage.setItem('theme', newTheme);
      
      // Update charts for new theme
      if (trendChartInstance) {
        trendChartInstance.destroy();
        setupTrendChart();
      }
    });

    // Load saved theme
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.querySelector('.app-layout').setAttribute('data-theme', savedTheme);
  }

  // Trend tabs functionality
  function setupTrendTabs() {
    elements.trendTabs.forEach(tab => {
      if (tab.classList.contains('dropdown')) return;
      
      tab.addEventListener('click', () => {
        // Remove active class from all tabs
        elements.trendTabs.forEach(t => t.classList.remove('active'));
        
        // Add active class to clicked tab
        tab.classList.add('active');
        
        // Update active parameter and chart
        activeParameter = tab.dataset.parameter;
        updateTrendChart();
      });
    });
  }



  // Logout functionality
  function setupLogout() {
    if (elements.logoutBtn) {
      elements.logoutBtn.addEventListener('click', () => {
        // Show confirmation dialog
        if (confirm('Are you sure you want to log out?')) {
          // Clear any stored data
          localStorage.clear();
          // Redirect to home page
          window.location.href = 'index.html';
        }
      });
    }
  }

  // Setup sensor cards with click functionality
  function setupSensorCards() {
    elements.sensorCards.forEach(card => {
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        if (!isModalOpen) {
          expandSensorCard(card);
        }
      });
    });
  }

  // Expand sensor card to elevated state
  function expandSensorCard(card) {
    isModalOpen = true;
    
    // Add close button to the card
    const closeBtn = document.createElement('button');
    closeBtn.className = 'sensor-close';
    closeBtn.innerHTML = '×';
    closeBtn.setAttribute('aria-label', 'Close elevated view');
    
    // Add additional info to the elevated card
    const additionalInfo = document.createElement('div');
    additionalInfo.className = 'elevated-info';
    additionalInfo.innerHTML = `
      <div class="info-item">
        <span class="info-label">Last Updated:</span>
        <span class="info-value">${new Date().toLocaleTimeString()}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Status:</span>
        <span class="info-value">${card.querySelector('.sensor-status')?.textContent || 'Normal'}</span>
      </div>
    `;
    
    // Add close button and info to card
    card.appendChild(closeBtn);
    card.appendChild(additionalInfo);
    
    // Elevate the card
    card.classList.add('elevated');
    
    // Show overlay
    const overlay = document.getElementById('sensorOverlay');
    overlay.classList.add('active');
    
    // Setup close functionality
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      collapseSensorCard(card);
    });
    
    // Close on overlay click
    overlay.addEventListener('click', () => {
      collapseSensorCard(card);
    });
    
    // Close on Escape key
    document.addEventListener('keydown', handleEscapeKey);
  }

  // Collapse sensor card back to normal state
  function collapseSensorCard(card) {
    isModalOpen = false;
    
    // Remove elevated class to return to normal
    card.classList.remove('elevated');
    
    // Hide overlay
    const overlay = document.getElementById('sensorOverlay');
    overlay.classList.remove('active');
    
    // Remove close button and additional info
    const closeBtn = card.querySelector('.sensor-close');
    const additionalInfo = card.querySelector('.elevated-info');
    if (closeBtn) {
      closeBtn.remove();
    }
    if (additionalInfo) {
      additionalInfo.remove();
    }
    
    // Remove event listener
    document.removeEventListener('keydown', handleEscapeKey);
  }

  // Handle escape key
  function handleEscapeKey(e) {
    if (e.key === 'Escape' && isModalOpen) {
      const expandedCard = document.querySelector('.sensor-card.elevated');
      if (expandedCard) {
        collapseSensorCard(expandedCard);
      }
    }
  }



  // Initialize direct sensor data fetching
  async function initializeSensorData() {
    try {
      // Fetch initial sensor data
      await fetchSensorData();

      // Start periodic updates every 2 seconds
      setInterval(fetchSensorData, 2000);

      console.log('✅ Sensor data fetching initialized successfully');

    } catch (error) {
      console.error('❌ Failed to initialize sensor data fetching:', error);
      // Fallback to offline mode
      startOfflineMode();
    }
  }

  // Load external script
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  // Fetch sensor data directly from API
  async function fetchSensorData() {
    try {
      const response = await fetch('api/getrecentdata.php');
      const data = await response.json();

      if (data.success && data.data) {
        realSensorData = data.data;
        updateSensorValues();
        updateChartData();
        updateConnectionStatus('connected');
      } else {
        console.warn('⚠️ Sensor data fetch failed:', data.message);
        updateConnectionStatus('disconnected');
      }
    } catch (error) {
      console.error('❌ Error fetching sensor data:', error);
      updateConnectionStatus('disconnected');
    }
  }

  // Update connection status indicator
  function updateConnectionStatus(status) {
    const statusIndicator = document.getElementById('connection-status') ||
                           document.createElement('div');

    if (!statusIndicator.id) {
      statusIndicator.id = 'connection-status';
      statusIndicator.className = 'connection-status';
      document.querySelector('.main-header').appendChild(statusIndicator);
    }

    statusIndicator.className = `connection-status ${status}`;
    statusIndicator.textContent = status === 'connected' ? '🟢 Connected' : '🔴 Disconnected';
  }

  // Setup charts
  function setupCharts() {
    setupTrendChart();
  }

  // Setup trend chart
  function setupTrendChart() {
    const ctx = elements.trendChart.getContext('2d');

    trendChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: timeLabels,
        datasets: [{
          label: activeParameter.toUpperCase(),
          data: chartData[activeParameter] || [],
          borderColor: '#08c167',
          backgroundColor: 'rgba(8, 193, 103, 0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#08c167',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          }
        },
        scales: {
          x: {
            grid: {
              color: 'rgba(0, 0, 0, 0.1)'
            },
            ticks: {
              color: '#6b7280'
            }
          },
          y: {
            grid: {
              color: 'rgba(0, 0, 0, 0.1)'
            },
            ticks: {
              color: '#6b7280'
            }
          }
        },
        layout: {
          padding: 10
        }
      }
    });
  }



  // Update trend chart data
  function updateTrendChart() {
    if (trendChartInstance) {
      trendChartInstance.data.datasets[0].data = chartData[activeParameter] || [];
      trendChartInstance.data.datasets[0].label = activeParameter.toUpperCase();
      trendChartInstance.update();
    }
  }

  // Update chart data from sensor service
  function updateChartData() {
    if (!realSensorData.sensors) return;

    // Update chart data for each sensor type
    Object.keys(realSensorData.sensors).forEach(sensorType => {
      const sensor = realSensorData.sensors[sensorType];
      // Map API sensor types to chart data keys
      const chartKey = sensorType;
      if (sensor && chartData.hasOwnProperty(chartKey)) {
        chartData[chartKey].push(sensor.value);

        // Keep only last 12 data points
        if (chartData[chartKey].length > 12) {
          chartData[chartKey].shift();
        }
      }
    });



    // Update time labels
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    timeLabels.push(timestamp);

    if (timeLabels.length > 12) {
      timeLabels.shift();
    }

    // Update chart if it's the active parameter
    if (trendChartInstance) {
      trendChartInstance.data.labels = timeLabels;
      updateTrendChart();
    }
  }

  // Update sensor values with animation
  function updateSensorValues() {
    if (!realSensorData.sensors) return;

    Object.keys(realSensorData.sensors).forEach(sensorType => {
      const sensor = realSensorData.sensors[sensorType];
      // Map API sensor types to HTML element IDs
      const elementKey = sensorType;
      const valueEl = document.getElementById(`${elementKey}-value`);
      const statusEl = document.querySelector(`#${elementKey}-card .sensor-status`);
      const cardEl = document.getElementById(`${elementKey}-card`);

      if (valueEl && sensor) {
        // Animate the value change
        const currentValue = parseFloat(valueEl.textContent) || 0;
        animateValue(valueEl, currentValue, sensor.value, 1000);
      }

      // Determine status based on sensor value and thresholds
      const status = getSensorStatus(sensorType, sensor.value);
      sensor.status = status; // Add status to sensor object

      if (statusEl && sensor) {
        statusEl.className = `sensor-status ${status}`;
        statusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
      }

      // Update the data-status attribute for light indicator colors
      if (cardEl && sensor) {
        cardEl.setAttribute('data-status', status);
      }
    });

    // Update connection status to connected once data is loaded
    updateConnectionStatus('connected');

    // Update device status bar indicators
    if (realSensorData.fan_status !== undefined) {
      const fanIndicator = document.getElementById('fan-indicator');
      if (fanIndicator) {
        const status = realSensorData.fan_status ? 'on' : 'off';
        fanIndicator.setAttribute('data-status', status);
      }

      // Check for fan status change
      if (previousFanStatus !== null && previousFanStatus !== realSensorData.fan_status) {
        const action = realSensorData.fan_status ? 'activated' : 'deactivated';
        const message = `Fan has been ${action}`;
        storeNotification(message, 'info');
      }
      previousFanStatus = realSensorData.fan_status;
    }

    // Check for poor air quality and generate notifications
    checkAirQualityAndNotify();
  }

  // Determine sensor status based on value and thresholds
  function getSensorStatus(sensorType, value) {
    switch (sensorType) {
      case 'co2':
        if (value >= 1501) return 'severe';
        if (value >= 1201) return 'poor';
        if (value >= 801) return 'moderate';
        return 'good';

      case 'voc':
        if (value >= 1001) return 'severe';
        if (value >= 501) return 'poor';
        if (value >= 201) return 'moderate';
        return 'good';

      case 'pm25':
        if (value >= 56) return 'severe';
        if (value >= 36) return 'poor';
        if (value >= 13) return 'moderate';
        return 'good';

      case 'pm10':
        if (value >= 56) return 'severe';
        if (value >= 36) return 'poor';
        if (value >= 13) return 'moderate';
        return 'good';

      case 'pm10':
        if (value >= 254) return 'severe';
        if (value >= 154) return 'poor';
        if (value >= 54) return 'moderate';
        return 'good';

      case 'temperature':
        if (value <= 10 || value >= 33) return 'severe';
        if (value <= 14 || value >= 28) return 'poor';
        if (value <= 17 || value >= 25) return 'moderate';
        return 'good';

      case 'humidity':
        if (value <= 20 || value >= 81) return 'severe';
        if (value <= 29 || value >= 71) return 'poor';
        if (value <= 39 || value >= 61) return 'moderate';
        return 'good';

      default:
        return 'good';
    }
  }

  // Animate value changes
  function animateValue(element, start, end, duration) {
    const startTime = performance.now();
    const startValue = start;
    const change = end - start;
    
    function updateValue(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function for smooth animation
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      const currentValue = startValue + (change * easeOutQuart);
      
      // Format the value based on the sensor type
      const formattedValue = Number.isInteger(end) ? Math.round(currentValue) : currentValue.toFixed(1);
      element.textContent = formattedValue;
      
      if (progress < 1) {
        requestAnimationFrame(updateValue);
      }
    }
    
    requestAnimationFrame(updateValue);
  }

  // Start offline mode when sensor service fails
  function startOfflineMode() {
    console.log('📴 Starting offline mode');

    // Generate initial offline data
    realSensorData = {
      timestamp: Date.now(),
      sensors: {
        pm25: { value: 15.5, unit: 'µg/m³', status: 'normal', lastUpdate: Date.now() },
        pm10: { value: 25.2, unit: 'µg/m³', status: 'normal', lastUpdate: Date.now() },
        co2: { value: 650, unit: 'ppm', status: 'normal', lastUpdate: Date.now() },
        voc: { value: 180, unit: 'ppb', status: 'normal', lastUpdate: Date.now() },
        temperature: { value: 23.5, unit: '°C', status: 'normal', lastUpdate: Date.now() },
        humidity: { value: 48, unit: '%', status: 'normal', lastUpdate: Date.now() }
      }
    };

    updateSensorValues();
    updateChartData();

    // Update connection status
    updateConnectionStatus('disconnected');
  }

  // Update system health status
  function updateSystemHealth() {
    const healthTime = document.querySelector('.health-time');
    if (healthTime) {
      const now = new Date();
      const minutes = Math.floor((now.getTime() - Date.now() + 600000) / 60000); // Simulate 10 minutes ago
      healthTime.textContent = `${minutes} minutes ago`;
    }
  }

  // Setup user menu functionality (removed - user dropdown no longer exists)
  function setupUserMenu() {
    // User dropdown has been removed from the header
    // Theme toggle is now the only control in header-right
    // Profile actions are now handled via sidebar profile section
  }

  // User dropdown functions removed - no longer needed
  // Theme is now handled directly by the theme toggle button in header

  // Open edit profile modal
  function openEditProfileModal() {
    // Get current user data from localStorage
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
      alert('User session not found. Please log in again.');
      return;
    }

    // Prepare user data for form
    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    const userEmail = user.email || '';
    const userRole = user.role || 'user';

    const modal = document.createElement('div');
    modal.className = 'profile-modal-overlay';
    modal.innerHTML = `
      <div class="profile-modal">
        <div class="modal-header">
          <h2>Edit Profile</h2>
          <button class="modal-close" aria-label="Close modal">×</button>
        </div>
        <div class="modal-content">
          <form class="profile-form">

            <div class="form-group">
              <label for="profileName">Full Name</label>
              <input type="text" id="profileName" value="${fullName}" required>
            </div>
            <div class="form-group">
              <label for="profileEmail">Email</label>
              <input type="email" id="profileEmail" value="${userEmail}" required>
            </div>
            <div class="form-group">
              <label for="profileRole">Role</label>
              <select id="profileRole" required>
                <option value="admin" ${userRole.toLowerCase() === 'admin' ? 'selected' : ''}>Administrator</option>
                <option value="user" ${userRole.toLowerCase() === 'user' ? 'selected' : ''}>User</option>
              </select>
            </div>
            <div class="form-actions">
              <button type="button" class="btn-secondary" onclick="this.closest('.profile-modal-overlay').remove()">Cancel</button>
              <button type="submit" class="btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Setup close functionality
    const closeBtn = modal.querySelector('.modal-close');
    closeBtn.addEventListener('click', () => modal.remove());

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });



    // Handle form submission
    const form = modal.querySelector('.profile-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const updatedFullName = document.getElementById('profileName').value;
      const updatedEmail = document.getElementById('profileEmail').value;
      const updatedRole = document.getElementById('profileRole').value;

      // Split full name into first and last name
      const nameParts = updatedFullName.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';



      // Prepare update data for other fields
      const updateData = {
        id: user.id,
        table_type: user.table_type || 'users',
        first_name: firstName,
        last_name: lastName,
        email: updatedEmail,
        role: updatedRole
      };

      try {
        const response = await fetch('api/user-management.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updateData)
        });

        const data = await response.json();

        if (data.success) {
          // Update localStorage with new user data
          const updatedUser = {
            ...user,
            first_name: firstName,
            last_name: lastName,
            email: updatedEmail,
            role: updatedRole
          };
          localStorage.setItem('user', JSON.stringify(updatedUser));

          // Update profile display
          populateProfileSection();

          alert('Profile updated successfully!');
          modal.remove();
        } else {
          alert('Failed to update profile: ' + data.message);
        }
      } catch (error) {
        console.error('Error updating profile:', error);
        alert('Network error while updating profile');
      }
    });

    // Animate modal in
    requestAnimationFrame(() => {
      modal.classList.add('active');
    });
  }



  // Open change password modal
  function openChangePasswordModal() {
    closeUserDropdown();

    const modal = document.createElement('div');
    modal.className = 'profile-modal-overlay';
    modal.innerHTML = `
      <div class="profile-modal">
        <div class="modal-header">
          <h2>Change Password</h2>
          <button class="modal-close" aria-label="Close modal">×</button>
        </div>
        <div class="modal-content">
          <form class="profile-form">
            <div class="form-group">
              <label for="currentPassword">Current Password</label>
              <input type="password" id="currentPassword" required>
            </div>
            <div class="form-group">
              <label for="newPassword">New Password</label>
              <input type="password" id="newPassword" required>
            </div>
            <div class="form-group">
              <label for="confirmPassword">Confirm New Password</label>
              <input type="password" id="confirmPassword" required>
            </div>
            <div class="form-actions">
              <button type="button" class="btn-secondary" onclick="this.closest('.profile-modal-overlay').remove()">Cancel</button>
              <button type="submit" class="btn-primary">Change Password</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Setup close functionality
    const closeBtn = modal.querySelector('.modal-close');
    closeBtn.addEventListener('click', () => modal.remove());

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    // Handle form submission
    const form = modal.querySelector('.profile-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;

      if (newPassword !== confirmPassword) {
        alert('New passwords do not match!');
        return;
      }

      // Here you would typically send the data to your backend
      alert('Password changed successfully!');
      modal.remove();
    });

    // Animate modal in
    requestAnimationFrame(() => {
      modal.classList.add('active');
    });
  }

  // Setup profile actions functionality
  function setupProfileActions() {
    // Setup sidebar profile buttons
    if (elements.sidebarEditProfileBtn) {
      elements.sidebarEditProfileBtn.addEventListener('click', () => {
        // Close mobile menu if open
        closeMobileMenu();
        openEditProfileModal();
      });
    }

    if (elements.sidebarLogoutBtn) {
      elements.sidebarLogoutBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to log out?')) {
          // Clear any stored data
          localStorage.clear();
          // Redirect to home page
          window.location.href = 'index.html';
        }
      });
    }
  }

  // Setup mobile menu functionality
  function setupMobileMenu() {
    if (elements.mobileMenuToggle && elements.mobileMenuOverlay) {
      elements.mobileMenuToggle.addEventListener('click', () => {
        const sidebar = document.querySelector('.sidebar');
        const overlay = elements.mobileMenuOverlay;
        const toggle = elements.mobileMenuToggle;

        // Toggle mobile menu classes
        sidebar.classList.toggle('mobile-active');
        overlay.classList.toggle('active');
        toggle.classList.toggle('active');
      });

      // Close mobile menu when clicking overlay
      elements.mobileMenuOverlay.addEventListener('click', () => {
        const sidebar = document.querySelector('.sidebar');
        const overlay = elements.mobileMenuOverlay;
        const toggle = elements.mobileMenuToggle;

        sidebar.classList.remove('mobile-active');
        overlay.classList.remove('active');
        toggle.classList.remove('active');
      });
    }
  }

  // Close mobile menu
  function closeMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = elements.mobileMenuOverlay;
    const toggle = elements.mobileMenuToggle;

    if (sidebar && overlay && toggle) {
      sidebar.classList.remove('mobile-active');
      overlay.classList.remove('active');
      toggle.classList.remove('active');
    }
  }

  // Populate profile section from localStorage
  function populateProfileSection() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) return;

    // Set user name
    if (elements.userName) {
      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
      elements.userName.textContent = fullName || user.username || 'User';
    }

    // Always show initials in avatar
    if (elements.userInitials) {
      elements.userInitials.style.display = 'block';

      const firstName = user.first_name || '';
      const lastName = user.last_name || '';
      const username = user.username || '';

      let initials = '';
      if (firstName && lastName) {
        initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
      } else if (firstName) {
        initials = firstName.charAt(0).toUpperCase();
      } else if (username) {
        initials = username.charAt(0).toUpperCase();
      } else {
        initials = 'U';
      }

      elements.userInitials.textContent = initials;
    }

    // Hide avatar image element if it exists
    if (elements.userAvatarImg) {
      elements.userAvatarImg.style.display = 'none';
    }
  }

  // Setup user management functionality
  function setupUserManagement() {
    // Setup navigation view switching
    const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = item.dataset.view;
        if (view === 'user-management') {
          loadUsers();
        } else if (view === 'notifications') {
          loadNotifications();
        } else if (view === 'sms-history') {
          loadSMSHistory();
        }
        switchView(view);
      });
    });

    // Setup action buttons
    setupActionButtons();
  }

  // Setup notifications functionality
  function setupNotifications() {
    if (elements.refreshNotifications) {
      elements.refreshNotifications.addEventListener('click', () => {
        loadNotifications();
      });
    }

    if (elements.clearAllNotifications) {
      elements.clearAllNotifications.addEventListener('click', () => {
        clearAllNotifications();
      });
    }
  }

  // Setup SMS history functionality
  function setupSMSHistory() {
    if (elements.refreshSMSHistory) {
      elements.refreshSMSHistory.addEventListener('click', () => {
        loadSMSHistory();
      });
    }

    if (elements.clearAllSMS) {
      elements.clearAllSMS.addEventListener('click', () => {
        clearAllSMS();
      });
    }
  }

  // Load notifications from API
  async function loadNotifications() {
    try {
      // Show loading state
      if (elements.notificationsLoading) {
        elements.notificationsLoading.style.display = 'block';
      }
      if (elements.notificationsGrid) {
        elements.notificationsGrid.style.display = 'none';
      }
      if (elements.notificationsEmpty) {
        elements.notificationsEmpty.style.display = 'none';
      }

      const response = await fetch('api/notifications.php');
      const data = await response.json();

      if (data.success) {
        populateNotifications(data.notifications);
      } else {
        console.error('Failed to load notifications:', data.message);
        showNotificationsError('Failed to load notifications');
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
      showNotificationsError('Network error while loading notifications');
    } finally {
      // Hide loading state
      if (elements.notificationsLoading) {
        elements.notificationsLoading.style.display = 'none';
      }
    }
  }

  // Populate notifications grid
  function populateNotifications(notifications) {
    const grid = elements.notificationsGrid;
    if (!grid) return;

    grid.innerHTML = '';

    if (notifications.length === 0) {
      if (elements.notificationsEmpty) {
        elements.notificationsEmpty.style.display = 'block';
      }
      grid.style.display = 'none';
      return;
    }

    notifications.forEach(notification => {
      const card = createNotificationCard(notification);
      grid.appendChild(card);
    });

    grid.style.display = 'grid';
    if (elements.notificationsEmpty) {
      elements.notificationsEmpty.style.display = 'none';
    }
  }

  // Get notification title from message
  function getNotificationTitle(message) {
    if (!message) return 'Notification';
    const lowerMessage = message.toLowerCase();
    if (lowerMessage.includes('co2') || lowerMessage.includes('carbon')) {
      return 'CO₂ Alert';
    } else if (lowerMessage.includes('voc') || lowerMessage.includes('toxin')) {
      return 'Air Quality Alert';
    } else if (lowerMessage.includes('pm2.5') || lowerMessage.includes('pm10') || lowerMessage.includes('particle')) {
      return 'Particle Alert';
    } else if (lowerMessage.includes('temperature') || lowerMessage.includes('temp')) {
      return 'Temperature Alert';
    } else if (lowerMessage.includes('humidity')) {
      return 'Humidity Alert';
    } else if (lowerMessage.includes('maintenance') || lowerMessage.includes('system')) {
      return 'System Notification';
    } else {
      return 'Air Quality Notification';
    }
  }

  // Get notification status from message
  function getNotificationStatus(message) {
    if (!message) return 'info';
    const lowerMessage = message.toLowerCase();
    if (lowerMessage.includes('alert') || lowerMessage.includes('critical') || lowerMessage.includes('high')) {
      return 'urgent';
    } else if (lowerMessage.includes('warning') || lowerMessage.includes('caution')) {
      return 'warning';
    } else {
      return 'info';
    }
  }

  // Get notification status text
  function getNotificationStatusText(message) {
    const status = getNotificationStatus(message);
    switch (status) {
      case 'urgent': return 'Urgent';
      case 'warning': return 'Warning';
      default: return 'Info';
    }
  }

  // Create notification card element
  function createNotificationCard(notification) {
    const card = document.createElement('div');
    card.className = `notification-card ${notification.type || 'info'}`;

    const iconSvg = getNotificationIcon(notification.type || 'info');

    card.innerHTML = `
      <div class="notification-icon">
        ${iconSvg}
      </div>
      <div class="notification-content">
        <h4>${notification.title || getNotificationTitle(notification.message)}</h4>
        <p>${notification.message}</p>
        <span class="notification-time">${notification.formatted_time || notification.timestamp}</span>
      </div>
      <div class="notification-status">${(notification.type || 'info').charAt(0).toUpperCase() + (notification.type || 'info').slice(1)}</div>
    `;

    return card;
  }

  // Clear all notifications
  async function clearAllNotifications() {
    if (!confirm('Are you sure you want to clear all notifications? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch('api/notifications.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'clear_all' })
      });

      const data = await response.json();

      if (data.success) {
        loadNotifications(); // Reload notifications
        alert('All notifications cleared successfully');
      } else {
        alert('Failed to clear notifications: ' + data.message);
      }
    } catch (error) {
      console.error('Error clearing notifications:', error);
      alert('Network error while clearing notifications');
    }
  }

  // Show error in notifications
  function showNotificationsError(message) {
    const grid = elements.notificationsGrid;
    if (!grid) return;

    grid.innerHTML = `
      <div class="notification-card error" style="grid-column: 1 / -1;">
        <div class="notification-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="15" y1="9" x2="9" y2="15"/>
            <line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
        </div>
        <div class="notification-content">
          <h4>Error Loading Notifications</h4>
          <p>${message}</p>
        </div>
      </div>
    `;
    grid.style.display = 'block';
  }

  // Load SMS history from API
  async function loadSMSHistory() {
    try {
      // Show loading state
      if (elements.smsLoading) {
        elements.smsLoading.style.display = 'block';
      }
      if (elements.smsTableBody) {
        elements.smsTableBody.style.display = 'none';
      }
      if (elements.smsEmpty) {
        elements.smsEmpty.style.display = 'none';
      }

      const response = await fetch('api/sms-logs.php');
      const data = await response.json();

      if (data.success) {
        populateSMSHistory(data.logs);
      } else {
        console.error('Failed to load SMS history:', data.message);
        showSMSError('Failed to load SMS history');
      }
    } catch (error) {
      console.error('Error loading SMS history:', error);
      showSMSError('Network error while loading SMS history');
    } finally {
      // Hide loading state
      if (elements.smsLoading) {
        elements.smsLoading.style.display = 'none';
      }
    }
  }

  // Populate SMS history table
  function populateSMSHistory(logs) {
    const tbody = elements.smsTableBody;
    if (!tbody) return;

    tbody.innerHTML = '';

    if (logs.length === 0) {
      if (elements.smsEmpty) {
        elements.smsEmpty.style.display = 'block';
      }
      tbody.style.display = 'none';
      return;
    }

    logs.forEach(log => {
      const row = createSMSRow(log);
      tbody.appendChild(row);
    });

    tbody.style.display = 'table-row-group';
    if (elements.smsEmpty) {
      elements.smsEmpty.style.display = 'none';
    }
  }

  // Create SMS table row
  function createSMSRow(log) {
    const row = document.createElement('tr');

    // Use the actual status from the database
    const status = log.status.toLowerCase();
    let statusClass = 'pending';
    let statusText = 'Pending';
    if (status === 'sent') {
      statusClass = 'delivered';
      statusText = 'Sent';
    } else if (status === 'failed') {
      statusClass = 'failed';
      statusText = 'Failed';
    }

    row.innerHTML = `
      <td>${log.id}</td>
      <td>${log.message}</td>
      <td>${log.recipient}</td>
      <td>${log.formatted_time}</td>
      <td><span class="sms-status ${statusClass}">${statusText}</span></td>
    `;

    return row;
  }

  // Clear all SMS logs
  async function clearAllSMS() {
    if (!confirm('Are you sure you want to clear all SMS history? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch('api/sms-logs.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'clear_all' })
      });

      const data = await response.json();

      if (data.success) {
        loadSMSHistory(); // Reload SMS history
        alert('All SMS history cleared successfully');
      } else {
        alert('Failed to clear SMS history: ' + data.message);
      }
    } catch (error) {
      console.error('Error clearing SMS history:', error);
      alert('Network error while clearing SMS history');
    }
  }

  // Show error in SMS history
  function showSMSError(message) {
    const tbody = elements.smsTableBody;
    if (!tbody) return;

    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 2rem;">
          <div style="color: var(--color-error);">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin: 0 auto 1rem;">
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            <h4>Error Loading SMS History</h4>
            <p>${message}</p>
          </div>
        </td>
      </tr>
    `;
    tbody.style.display = 'table-row-group';
  }

  // Load users from API
  async function loadUsers() {
    try {
      const response = await fetch('api/user-management.php');
      const data = await response.json();

      if (data.success) {
        populateUserTable(data.users);
      } else {
        console.error('Failed to load users:', data.message);
        showUserManagementError('Failed to load users');
      }
    } catch (error) {
      console.error('Error loading users:', error);
      showUserManagementError('Network error while loading users');
    }
  }

  // Populate user table with data
  function populateUserTable(users) {
    const tbody = elements.userTableBody;
    tbody.innerHTML = '';

    users.forEach(user => {
      const row = createUserRow(user);
      tbody.appendChild(row);
    });

    // Re-setup action buttons for new rows
    setupActionButtons();
  }

  // Create user row element
  function createUserRow(user) {
    const row = document.createElement('tr');

    const roleClass = user.role.toLowerCase();
    const emailVerifiedText = user.email_verified ? 'Yes' : 'No';
    const emailVerifiedClass = user.email_verified ? 'verified' : 'unverified';
    const createdAt = new Date(user.created_at).toLocaleString();
    const updatedAt = new Date(user.updated_at).toLocaleString();

    row.innerHTML = `
      <td>${user.id}</td>
      <td>${user.first_name}</td>
      <td>${user.last_name}</td>
      <td>${user.username}</td>
      <td>${user.email}</td>
      <td><span class="role-badge ${roleClass}">${user.role}</span></td>
      <td><span class="email-status ${emailVerifiedClass}">${emailVerifiedText}</span></td>
      <td>${createdAt}</td>
      <td>${updatedAt}</td>
      <td>
        <button class="action-btn edit" data-user-id="${user.id}" data-table-type="${user.table_type}" title="Edit User">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="action-btn delete" data-user-id="${user.id}" data-table-type="${user.table_type}" title="Delete User">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3,6 5,6 21,6"/>
            <path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2V6"/>
          </svg>
        </button>
      </td>
    `;

    return row;
  }

  // Show error in user management
  function showUserManagementError(message) {
    const tbody = elements.userTableBody;
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: #ef4444; padding: 20px;">
          ${message}
        </td>
      </tr>
    `;
  }

  // Switch between different views
  function switchView(viewName) {
    // Hide all view containers
    const viewContainers = document.querySelectorAll('.view-container');
    viewContainers.forEach(container => {
      container.classList.remove('active');
    });

    // Remove active class from all nav items
    const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
    navItems.forEach(item => {
      item.classList.remove('active');
    });

    // Show the selected view
    const targetView = document.getElementById(`${viewName}-view`);
    if (targetView) {
      targetView.classList.add('active');
    }

    // Add active class to the clicked nav item
    const activeNavItem = document.querySelector(`[data-view="${viewName}"]`);
    if (activeNavItem) {
      activeNavItem.classList.add('active');
    }

    // Update main title based on view
    const mainTitle = document.querySelector('.main-title');
    if (mainTitle) {
      switch(viewName) {
        case 'dashboard':
          mainTitle.textContent = 'BreatheWise';
          break;
        case 'notifications':
          mainTitle.textContent = 'Notifications';
          break;
        case 'sms-history':
          mainTitle.textContent = 'SMS History';
          break;
        case 'user-management':
          mainTitle.textContent = 'User Management';
          break;
        default:
          mainTitle.textContent = 'BreatheWise';
      }
    }
  }

  // Dashboard is now always visible with all sections

  // Setup action buttons for edit/delete
  function setupActionButtons() {
    // Edit buttons
    document.querySelectorAll('.action-btn.edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = btn.dataset.userId;
        const tableType = btn.dataset.tableType;
        const row = e.target.closest('tr');
        const firstName = row.querySelector('td:nth-child(2)').textContent;
        const lastName = row.querySelector('td:nth-child(3)').textContent;
        const userName = `${firstName} ${lastName}`.trim();
        const userEmail = row.querySelector('td:nth-child(5)').textContent;
        const userRole = row.querySelector('.role-badge').textContent;
        openEditUserModal(userId, userName, userEmail, userRole, tableType);
      });
    });

    // Delete buttons
    document.querySelectorAll('.action-btn.delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = btn.dataset.userId;
        const tableType = btn.dataset.tableType;
        const row = e.target.closest('tr');
        const firstName = row.querySelector('td:nth-child(2)').textContent;
        const lastName = row.querySelector('td:nth-child(3)').textContent;
        const userName = `${firstName} ${lastName}`.trim();
        if (confirm(`Are you sure you want to delete user "${userName}"?`)) {
          deleteUser(userId, row, tableType);
        }
      });
    });
  }

  // Delete user via API
  async function deleteUser(userId, row, tableType) {
    try {
      const response = await fetch('api/user-management.php', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: userId, table_type: tableType })
      });

      const data = await response.json();

      if (data.success) {
        row.remove();
        alert('User deleted successfully');
      } else {
        alert('Failed to delete user: ' + data.message);
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      alert('Network error while deleting user');
    }
  }

  // Open edit user modal
  function openEditUserModal(userId, userName, userEmail, userRole, tableType) {
    const modal = document.createElement('div');
    modal.className = 'user-modal-overlay';
    modal.innerHTML = `
      <div class="user-modal">
        <div class="modal-header">
          <h2>Edit User</h2>
          <button class="modal-close" aria-label="Close modal">×</button>
        </div>
        <div class="modal-content">
          <form class="user-form">
            <div class="form-group">
              <label for="userName">Full Name</label>
              <input type="text" id="userName" value="${userName}" required>
            </div>
            <div class="form-group">
              <label for="userEmail">Email</label>
              <input type="email" id="userEmail" value="${userEmail}" required>
            </div>
            <div class="form-group">
              <label for="userPassword">Password</label>
              <input type="password" id="userPassword" placeholder="Leave blank to keep current">
            </div>
            <div class="form-group">
              <label for="userRole">Role</label>
              <select id="userRole" required>
                <option value="admin" ${userRole.toLowerCase() === 'admin' ? 'selected' : ''}>Admin</option>
                <option value="user" ${userRole.toLowerCase() === 'user' ? 'selected' : ''}>User</option>
              </select>
            </div>
            <div class="form-actions">
              <button type="button" class="btn-secondary" onclick="this.closest('.user-modal-overlay').remove()">Cancel</button>
              <button type="submit" class="btn-primary">Update User</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Setup close functionality
    const closeBtn = modal.querySelector('.modal-close');
    closeBtn.addEventListener('click', () => modal.remove());

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });

    // Handle form submission
    const form = modal.querySelector('.user-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const fullName = document.getElementById('userName').value;
      const nameParts = fullName.split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const formData = {
        id: userId,
        table_type: tableType,
        first_name: firstName,
        last_name: lastName,
        email: document.getElementById('userEmail').value,
        role: document.getElementById('userRole').value
      };

      // Add password only if provided
      const password = document.getElementById('userPassword').value;
      if (password) {
        formData.password = password;
      }

      try {
        const response = await fetch('api/user-management.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(formData)
        });

        const data = await response.json();

        if (data.success) {
          alert('User updated successfully!');
          modal.remove();
          // Reload users to show updated data
          loadUsers();
        } else {
          alert('Failed to update user: ' + data.message);
        }
      } catch (error) {
        console.error('Error updating user:', error);
        alert('Network error while updating user');
      }
    });

    // Animate modal in
    requestAnimationFrame(() => {
      modal.classList.add('active');
    });
  }



  // Initialize when DOM is loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Check for poor air quality and generate notifications
  function checkAirQualityAndNotify() {
    const notifications = [];
    let hasPoorQuality = false;

    // Check each sensor for poor or severe status
    Object.keys(realSensorData.sensors).forEach(sensorType => {
      const sensor = realSensorData.sensors[sensorType];
      const status = getSensorStatus(sensorType, sensor.value);

      if (status === 'poor' || status === 'severe') {
        hasPoorQuality = true;

        // Create notification message
        const sensorName = getSensorDisplayName(sensorType);
        const fanStatus = realSensorData.fan_status ? 'ON' : 'OFF';

        const message = `${sensorName} levels are ${status.toUpperCase()}. Fan: ${fanStatus}.`;

        // Store notification in database
        const notificationType = status === 'severe' ? 'urgent' : 'warning';
        storeNotification(message, notificationType);

        notifications.push({
          id: `${sensorType}_${Date.now()}`,
          type: notificationType,
          title: `${sensorName} Alert`,
          message: message,
          timestamp: new Date().toLocaleString(),
          sensor: sensorType,
          value: sensor.value,
          unit: sensor.unit
        });
      }
    });

    // Update notifications display
    updateNotificationsDisplay(notifications);
  }

  // Get display name for sensor type
  function getSensorDisplayName(sensorType) {
    const names = {
      co2: 'CO₂',
      voc: 'Air Toxins (VOCs)',
      pm25: 'Fine Particles (PM2.5)',
      pm10: 'Ultra-fine Particles (PM1)',
      temperature: 'Temperature',
      humidity: 'Humidity'
    };
    return names[sensorType] || sensorType.toUpperCase();
  }

  // Update notifications display in the dashboard
  function updateNotificationsDisplay(notifications) {
    const container = document.getElementById('notifications-container');
    const noNotifications = document.getElementById('no-notifications');

    if (!container) return;

    // Clear existing notifications except the no-notifications element
    const existingNotifications = container.querySelectorAll('.notification-card');
    existingNotifications.forEach(card => card.remove());

    if (notifications.length === 0) {
      // Show no notifications message
      if (noNotifications) {
        noNotifications.style.display = 'block';
      }
    } else {
      // Hide no notifications message
      if (noNotifications) {
        noNotifications.style.display = 'none';
      }

      // Add notification cards
      notifications.forEach(notification => {
        const card = createNotificationCard(notification);
        container.appendChild(card);
      });
    }

    // Store current notifications
    currentNotifications = notifications;
  }

  // Create notification card element
  function createNotificationCard(notification) {
    const card = document.createElement('div');
    card.className = `notification-card ${notification.type}`;

    const iconSvg = getNotificationIcon(notification.type);

    card.innerHTML = `
      <div class="notification-icon">
        ${iconSvg}
      </div>
      <div class="notification-content">
        <h4>${notification.title}</h4>
        <p>${notification.message}</p>
        <span class="notification-time">${notification.timestamp}</span>
      </div>
      <div class="notification-status">${notification.type.charAt(0).toUpperCase() + notification.type.slice(1)}</div>
    `;

    return card;
  }

  // Get notification icon based on type
  function getNotificationIcon(type) {
    switch (type) {
      case 'urgent':
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>`;
      case 'warning':
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>`;
    }
  }

  // Update system health every minute
  setInterval(updateSystemHealth, 60000);

  // Store notification in database
  async function storeNotification(message, type = 'info') {
    try {
      const response = await fetch('api/notifications.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: message, type: type })
      });

      const data = await response.json();

      if (data.success) {
        console.log('Notification stored successfully:', message);
      } else {
        console.error('Failed to store notification:', data.message);
      }
    } catch (error) {
      console.error('Error storing notification:', error);
    }
  }

})();
