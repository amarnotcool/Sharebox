/**
 * SHAREBOX — Campus-Local File Sharing Frontend Engine
 * Pure Vanilla JavaScript (ES6+)
 * Pre-architected for WebRTC DataChannels & WebSocket Signaling Integration
 */

// ==========================================================================
// 1. STATE STORE & CONFIGURATION
// ==========================================================================
const ShareBoxState = {
  theme: localStorage.getItem('sharebox_theme') || 'dark',
  currentDevice: {
    id: 'sbx_host_me',
    name: "Dev's MacBook Pro (You)",
    type: 'laptop',
    os: 'macOS Sonoma',
    ip: '192.168.1.24',
    roomCode: 'SBX-4821',
    isOnline: true
  },
  networkInfo: {
    ssid: 'AIT-Hostel-WiFi',
    band: '5 GHz (802.11ax)',
    localIp: '192.168.1.24',
    subnet: '255.255.255.0',
    latency: '1.4 ms',
    signalStrength: '98% (-42 dBm)',
    connectedCount: 5
  },
  devices: [
    { id: 'dev_1', name: "Dev's Laptop", type: 'laptop', os: 'macOS 14', ip: '192.168.1.24', signal: 98, isOnline: true },
    { id: 'dev_2', name: "Ujwal's Phone", type: 'phone', os: 'Android 14', ip: '192.168.1.45', signal: 92, isOnline: true },
    { id: 'dev_3', name: "Vinit's Laptop", type: 'laptop', os: 'Windows 11', ip: '192.168.1.18', signal: 85, isOnline: true },
    { id: 'dev_4', name: "AIT-Lab-PC-04", type: 'lab-pc', os: 'Ubuntu Linux', ip: '192.168.1.102', signal: 99, isOnline: true },
    { id: 'dev_5', name: "Rahul's Phone", type: 'phone', os: 'iOS 17', ip: '192.168.1.67', signal: 88, isOnline: true },
    { id: 'dev_6', name: "Sneha's iPad", type: 'tablet', os: 'iPadOS 17', ip: '192.168.1.89', signal: 94, isOnline: true }
  ],
  stagedFiles: [],
  activeTransfer: null,
  activeFilter: 'all',
  transferHistory: [
    {
      id: 'tx_101',
      fileName: 'DSA_Unit_3_Notes.pdf',
      fileSize: 14200000, // 14.2 MB
      peerName: "Ujwal's Phone",
      direction: 'sent',
      speed: '38.2 MB/s',
      status: 'completed',
      timestamp: '5 mins ago'
    },
    {
      id: 'tx_102',
      fileName: 'Campus_Hackathon_Promo.mp4',
      fileSize: 185000000, // 185 MB
      peerName: "Vinit's Laptop",
      direction: 'received',
      speed: '44.8 MB/s',
      status: 'completed',
      timestamp: '22 mins ago'
    },
    {
      id: 'tx_103',
      fileName: 'AIT_Project_Archive.zip',
      fileSize: 420000000, // 420 MB
      peerName: "AIT-Lab-PC-04",
      direction: 'sent',
      speed: '52.1 MB/s',
      status: 'completed',
      timestamp: '1 hour ago'
    }
  ],
  settings: {
    autoAccept: false,
    soundEnabled: true,
    notifications: true,
    downloadPath: 'Downloads/ShareBox/',
    pinLock: false,
    pinCode: '7842'
  }
};

// ==========================================================================
// 2. AUDIO SYNTHESIZER (No external sound files required)
// ==========================================================================
class SoundFX {
  static init() {
    this.ctx = null;
  }

  static getContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  static playPing() {
    if (!ShareBoxState.settings.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  }

  static playSuccess() {
    if (!ShareBoxState.settings.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => { // C Major Chord
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.08, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.35);
      });
    } catch (e) {
      console.warn('Audio error:', e);
    }
  }
}

// ==========================================================================
// 3. QR CODE GENERATOR (HTML5 Canvas Vector Pattern)
// ==========================================================================
class QRCodeGenerator {
  static draw(canvas, text) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Render pseudo-QR grid based on text hash
    const moduleCount = 25;
    const moduleSize = size / moduleCount;
    ctx.fillStyle = '#0f172a';

    // Position detection squares (top-left, top-right, bottom-left)
    const drawFinderPattern = (startX, startY) => {
      ctx.fillRect(startX * moduleSize, startY * moduleSize, 7 * moduleSize, 7 * moduleSize);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect((startX + 1) * moduleSize, (startY + 1) * moduleSize, 5 * moduleSize, 5 * moduleSize);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect((startX + 2) * moduleSize, (startY + 2) * moduleSize, 3 * moduleSize, 3 * moduleSize);
    };

    drawFinderPattern(1, 1);
    drawFinderPattern(moduleCount - 8, 1);
    drawFinderPattern(1, moduleCount - 8);

    // Deterministic pseudo-random payload grid
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }

    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        // Skip finder pattern zones
        if ((r < 9 && c < 9) || (r < 9 && c > moduleCount - 10) || (r > moduleCount - 10 && c < 9)) {
          continue;
        }
        const val = Math.sin(r * 12.9898 + c * 78.233 + hash) * 43758.5453;
        if (val - Math.floor(val) > 0.48) {
          ctx.fillRect(c * moduleSize, r * moduleSize, moduleSize - 0.4, moduleSize - 0.4);
        }
      }
    }
  }
}

// ==========================================================================
// 4. NETWORKING & TRANSFER ENGINE (Backend-Ready Mock Architecture)
// ==========================================================================
class ShareBoxEngine {
  /**
   * Discovers devices on the local subnet (simulates mDNS / WebRTC discovery)
   */
  static discoverDevices(callback) {
    const isScanning = true;
    const radarElement = document.querySelector('.radar-beacon');
    if (radarElement) radarElement.classList.add('scanning');

    setTimeout(() => {
      if (radarElement) radarElement.classList.remove('scanning');
      if (callback) callback(ShareBoxState.devices);
    }, 1200);
  }

  /**
   * Connects to a target peer device
   */
  static connectToDevice(deviceId) {
    const peer = ShareBoxState.devices.find(d => d.id === deviceId);
    if (!peer) return Promise.reject(new Error('Device not found'));

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          peerId: peer.id,
          peerName: peer.name,
          connectionType: 'WebRTC Direct LAN (5GHz)',
          status: 'connected'
        });
      }, 600);
    });
  }

  /**
   * Initiates a multi-file / single-file transfer
   */
  static startTransfer(files, targetDevice, options = {}) {
    if (!files || files.length === 0) {
      UIManager.showToast('Please select or stage files to send', 'warning');
      return;
    }

    const totalBytes = files.reduce((acc, f) => acc + (f.size || 5000000), 0);
    const mainFileName = files.length === 1 ? files[0].name : `${files[0].name} + ${files.length - 1} other files`;

    const transferSession = {
      id: 'tx_' + Date.now(),
      files: files,
      fileName: mainFileName,
      totalBytes: totalBytes,
      transferredBytes: 0,
      targetDevice: targetDevice,
      progress: 0,
      currentSpeedMB: 38.4,
      remainingSeconds: Math.ceil(totalBytes / (38.4 * 1024 * 1024)),
      status: 'connecting', // connecting, transferring, paused, completed, failed
      direction: options.direction || 'sent',
      chunkCount: 80,
      completedChunks: 0,
      intervalId: null
    };

    ShareBoxState.activeTransfer = transferSession;
    UIManager.openSendTransferModal(transferSession);

    SoundFX.playPing();

    // Handshake phase
    setTimeout(() => {
      if (ShareBoxState.activeTransfer && ShareBoxState.activeTransfer.status === 'connecting') {
        transferSession.status = 'transferring';
        UIManager.updateTransferUI(transferSession);
        ShareBoxEngine._runTransferLoop(transferSession);
      }
    }, 800);
  }

  static _runTransferLoop(tx) {
    const chunkInterval = 100; // ms
    const speedVariation = [34.5, 38.2, 41.6, 45.8, 48.2, 52.0, 39.7];

    tx.intervalId = setInterval(() => {
      if (tx.status !== 'transferring') return;

      const randomSpeed = speedVariation[Math.floor(Math.random() * speedVariation.length)];
      tx.currentSpeedMB = randomSpeed;

      const bytesPerTick = (randomSpeed * 1024 * 1024) * (chunkInterval / 1000);
      tx.transferredBytes = Math.min(tx.totalBytes, tx.transferredBytes + bytesPerTick);
      tx.progress = Math.min(100, Math.round((tx.transferredBytes / tx.totalBytes) * 100));

      tx.completedChunks = Math.floor((tx.progress / 100) * tx.chunkCount);
      const remainingBytes = tx.totalBytes - tx.transferredBytes;
      tx.remainingSeconds = Math.max(0, Math.ceil(remainingBytes / (randomSpeed * 1024 * 1024)));

      UIManager.updateTransferUI(tx);

      if (tx.progress >= 100) {
        clearInterval(tx.intervalId);
        tx.status = 'completed';
        ShareBoxEngine._onTransferCompleted(tx);
      }
    }, chunkInterval);
  }

  static pauseTransfer() {
    if (!ShareBoxState.activeTransfer) return;
    const tx = ShareBoxState.activeTransfer;
    if (tx.status === 'transferring') {
      tx.status = 'paused';
      UIManager.updateTransferUI(tx);
      UIManager.showToast('Transfer paused', 'info');
    }
  }

  static resumeTransfer() {
    if (!ShareBoxState.activeTransfer) return;
    const tx = ShareBoxState.activeTransfer;
    if (tx.status === 'paused') {
      tx.status = 'transferring';
      UIManager.updateTransferUI(tx);
      UIManager.showToast('Transfer resumed', 'info');
    }
  }

  static cancelTransfer() {
    if (!ShareBoxState.activeTransfer) return;
    const tx = ShareBoxState.activeTransfer;
    if (tx.intervalId) clearInterval(tx.intervalId);
    tx.status = 'failed';

    UIManager.closeModal('sendTransferModal');
    UIManager.showToast('Transfer cancelled', 'warning');
    ShareBoxState.activeTransfer = null;
  }

  static _onTransferCompleted(tx) {
    SoundFX.playSuccess();
    UIManager.showTransferSuccess(tx);

    // Add to history
    const historyItem = {
      id: tx.id,
      fileName: tx.fileName,
      fileSize: tx.totalBytes,
      peerName: tx.targetDevice.name,
      direction: tx.direction,
      speed: `${tx.currentSpeedMB.toFixed(1)} MB/s`,
      status: 'completed',
      timestamp: 'Just now'
    };

    ShareBoxState.transferHistory.unshift(historyItem);
    UIManager.renderRecentTransfers();
    UIManager.showToast(`Transfer of "${tx.fileName}" completed!`, 'success');

    // Reset staged files
    ShareBoxState.stagedFiles = [];
    UIManager.renderStagedFiles();
  }

  /**
   * Receives incoming file stream from peer
   */
  static receiveFile(incomingRequest) {
    ShareBoxState.incomingTransfer = incomingRequest;
    UIManager.openIncomingTransferModal(incomingRequest);
    SoundFX.playPing();
  }

  static acceptIncomingTransfer() {
    const incoming = ShareBoxState.incomingTransfer;
    if (!incoming) return;

    UIManager.closeModal('incomingModal');
    UIManager.showToast(`Receiving ${incoming.fileName} from ${incoming.senderName}...`, 'info');

    // Simulate incoming transfer progress
    const simulatedPeer = { name: incoming.senderName, type: incoming.senderType || 'phone' };
    const simulatedFiles = [{ name: incoming.fileName, size: incoming.fileSize, type: 'file' }];

    ShareBoxEngine.startTransfer(simulatedFiles, simulatedPeer, { direction: 'received' });
  }

  static declineIncomingTransfer() {
    UIManager.closeModal('incomingModal');
    UIManager.showToast('Incoming transfer declined', 'info');
    ShareBoxState.incomingTransfer = null;
  }
}

// ==========================================================================
// 5. UI MANAGER & INTERACTION HANDLERS
// ==========================================================================
class UIManager {
  static init() {
    this.applyTheme(ShareBoxState.theme);
    this.renderDeviceList();
    this.renderRecipientDropdown();
    this.renderRecentTransfers();
    this.renderChunkGrid();
    this.initQRCode();
    this.attachEventListeners();
    this.refreshIcons();
  }

  static refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  static applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    ShareBoxState.theme = theme;
    localStorage.setItem('sharebox_theme', theme);

    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
      themeToggleBtn.innerHTML = theme === 'dark' 
        ? '<i data-lucide="sun"></i>' 
        : '<i data-lucide="moon"></i>';
      this.refreshIcons();
    }
  }

  static toggleTheme() {
    const nextTheme = ShareBoxState.theme === 'dark' ? 'light' : 'dark';
    this.applyTheme(nextTheme);
    this.showToast(`Switched to ${nextTheme} theme`, 'info');
  }

  static showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle-2';
    if (type === 'warning') iconName = 'alert-triangle';
    if (type === 'error') iconName = 'x-circle';

    toast.innerHTML = `
      <i data-lucide="${iconName}" style="color: var(--${type === 'success' ? 'emerald' : type === 'warning' ? 'amber' : type === 'error' ? 'rose' : 'primary-light'})"></i>
      <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    this.refreshIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  static formatBytes(bytes, decimals = 1) {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  static getFileTypeIcon(fileName) {
    const ext = (fileName.split('.').pop() || '').toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'mkv', 'mov', 'avi', 'webm'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'flac', 'aac'].includes(ext)) return 'music';
    if (['pdf'].includes(ext)) return 'file-text';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
    if (['js', 'py', 'java', 'cpp', 'html', 'css', 'json'].includes(ext)) return 'code';
    if (['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'].includes(ext)) return 'file-spreadsheet';
    return 'file';
  }

  // --- Device List Rendering ---
  static renderDeviceList(filter = ShareBoxState.activeFilter) {
    const container = document.getElementById('nearbyDevicesGrid');
    if (!container) return;

    let devices = ShareBoxState.devices;
    if (filter !== 'all') {
      devices = devices.filter(d => d.type === filter);
    }

    if (devices.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-tertiary);">
          <i data-lucide="radio" style="width: 32px; height: 32px; margin-bottom: 0.5rem;"></i>
          <p>No ${filter} devices found nearby</p>
        </div>
      `;
      this.refreshIcons();
      return;
    }

    container.innerHTML = devices.map(device => `
      <div class="device-card" data-device-id="${device.id}" id="devCard_${device.id}">
        <div class="device-left">
          <div class="device-icon-badge ${device.type}">
            <i data-lucide="${device.type === 'phone' ? 'smartphone' : device.type === 'tablet' ? 'tablet' : device.type === 'lab-pc' ? 'server' : 'laptop'}"></i>
            <div class="device-online-dot"></div>
          </div>
          <div class="device-info">
            <h4>${device.name}</h4>
            <div class="device-meta">
              <span class="device-os-tag">${device.os}</span>
              <span>•</span>
              <span>${device.ip}</span>
              <span>•</span>
              <span>${device.signal}% signal</span>
            </div>
          </div>
        </div>
        <div class="device-right">
          <button class="btn btn-primary btn-sm send-to-peer-btn" onclick="UIManager.handleSendToDevice('${device.id}')">
            <i data-lucide="send"></i>
            Send File
          </button>
        </div>
      </div>
    `).join('');

    this.attachDeviceDragDropEvents();
    this.refreshIcons();
  }

  static attachDeviceDragDropEvents() {
    const deviceCards = document.querySelectorAll('.device-card');
    deviceCards.forEach(card => {
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('drag-target');
      });
      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-target');
      });
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-target');
        const deviceId = card.getAttribute('data-device-id');
        const targetDevice = ShareBoxState.devices.find(d => d.id === deviceId);
        
        if (e.dataTransfer && e.dataTransfer.files.length > 0) {
          const files = Array.from(e.dataTransfer.files);
          ShareBoxEngine.startTransfer(files, targetDevice);
        } else if (ShareBoxState.stagedFiles.length > 0) {
          ShareBoxEngine.startTransfer(ShareBoxState.stagedFiles, targetDevice);
        } else {
          UIManager.showToast('Drop actual files onto this device to send', 'info');
        }
      });
    });
  }

  static renderRecipientDropdown() {
    const select = document.getElementById('targetRecipientSelect');
    if (!select) return;

    select.innerHTML = ShareBoxState.devices.map(device => `
      <option value="${device.id}">${device.name} (${device.os})</option>
    `).join('');
  }

  // --- Staged Files Management ---
  static handleFilesAdded(files) {
    if (!files || files.length === 0) return;
    
    Array.from(files).forEach(file => {
      ShareBoxState.stagedFiles.push({
        id: 'file_' + Math.random().toString(36).substr(2, 9),
        name: file.name,
        size: file.size,
        type: file.type || 'unknown',
        rawFile: file
      });
    });

    this.renderStagedFiles();
    this.showToast(`Added ${files.length} file(s) to staging queue`, 'success');
  }

  static removeStagedFile(fileId) {
    ShareBoxState.stagedFiles = ShareBoxState.stagedFiles.filter(f => f.id !== fileId);
    this.renderStagedFiles();
  }

  static clearStagedFiles() {
    ShareBoxState.stagedFiles = [];
    this.renderStagedFiles();
    this.showToast('Cleared staged files', 'info');
  }

  static renderStagedFiles() {
    const container = document.getElementById('stagedFilesContainer');
    const list = document.getElementById('stagedFilesList');
    const countBadge = document.getElementById('stagedFilesCount');
    if (!container || !list) return;

    if (ShareBoxState.stagedFiles.length === 0) {
      container.classList.remove('active');
      return;
    }

    container.classList.add('active');
    if (countBadge) countBadge.textContent = `${ShareBoxState.stagedFiles.length} file(s)`;

    list.innerHTML = ShareBoxState.stagedFiles.map(file => `
      <div class="staged-item">
        <div class="staged-item-info">
          <div class="file-type-icon">
            <i data-lucide="${this.getFileTypeIcon(file.name)}"></i>
          </div>
          <div>
            <div class="staged-name" title="${file.name}">${file.name}</div>
            <div class="staged-size">${this.formatBytes(file.size)}</div>
          </div>
        </div>
        <button class="btn-icon" style="width: 28px; height: 28px;" onclick="UIManager.removeStagedFile('${file.id}')" title="Remove">
          <i data-lucide="trash-2" style="width: 14px; height: 14px; color: var(--rose);"></i>
        </button>
      </div>
    `).join('');

    this.refreshIcons();
  }

  // --- Transfer Modals ---
  static handleSendToDevice(deviceId) {
    const targetDevice = ShareBoxState.devices.find(d => d.id === deviceId);
    if (!targetDevice) return;

    // If no files staged, provide a demo file package
    let filesToSend = ShareBoxState.stagedFiles;
    if (filesToSend.length === 0) {
      filesToSend = [
        {
          name: 'Campus_Project_Archive.zip',
          size: 245000000, // 245 MB
          type: 'application/zip'
        }
      ];
    }

    ShareBoxEngine.startTransfer(filesToSend, targetDevice);
  }

  static handleSendStagedFiles() {
    const select = document.getElementById('targetRecipientSelect');
    const targetDeviceId = select ? select.value : ShareBoxState.devices[0].id;
    const targetDevice = ShareBoxState.devices.find(d => d.id === targetDeviceId);

    if (ShareBoxState.stagedFiles.length === 0) {
      this.showToast('Please select or drop files first', 'warning');
      return;
    }

    ShareBoxEngine.startTransfer(ShareBoxState.stagedFiles, targetDevice);
  }

  static openSendTransferModal(tx) {
    const modal = document.getElementById('sendTransferModal');
    if (!modal) return;

    // Reset view to active transfer
    document.getElementById('modalTransferringContent').style.display = 'block';
    document.getElementById('modalSuccessContent').style.display = 'none';

    // Populate data
    document.getElementById('modalTargetDeviceName').textContent = tx.targetDevice.name;
    document.getElementById('modalFileName').textContent = tx.fileName;
    document.getElementById('modalFileSize').textContent = this.formatBytes(tx.totalBytes);
    document.getElementById('modalTransferStatusText').textContent = 'Connecting...';
    document.getElementById('modalProgressBar').style.width = '0%';
    document.getElementById('modalProgressPercent').textContent = '0%';
    document.getElementById('modalTransferSpeed').textContent = '-- MB/s';
    document.getElementById('modalTimeRemaining').textContent = '--';
    document.getElementById('modalTransferredBytes').textContent = `0 / ${this.formatBytes(tx.totalBytes)}`;

    modal.classList.add('active');
    this.renderChunkGrid();
  }

  static updateTransferUI(tx) {
    const statusText = document.getElementById('modalTransferStatusText');
    const progressBar = document.getElementById('modalProgressBar');
    const progressPercent = document.getElementById('modalProgressPercent');
    const transferSpeed = document.getElementById('modalTransferSpeed');
    const timeRemaining = document.getElementById('modalTimeRemaining');
    const transferredBytes = document.getElementById('modalTransferredBytes');

    if (statusText) statusText.textContent = tx.status === 'paused' ? 'Paused' : 'Sending file...';
    if (progressBar) progressBar.style.width = `${tx.progress}%`;
    if (progressPercent) progressPercent.textContent = `${tx.progress}%`;
    if (transferSpeed) transferSpeed.textContent = `${tx.currentSpeedMB.toFixed(1)} MB/s`;
    if (timeRemaining) timeRemaining.textContent = `${tx.remainingSeconds}s remaining`;
    if (transferredBytes) transferredBytes.textContent = `${this.formatBytes(tx.transferredBytes)} / ${this.formatBytes(tx.totalBytes)}`;

    // Update chunk blocks
    this.updateChunkGrid(tx.completedChunks);

    // Also update Transfer Hub page if present
    const hubProgressBar = document.getElementById('hubProgressBar');
    if (hubProgressBar) {
      hubProgressBar.style.width = `${tx.progress}%`;
      document.getElementById('hubProgressPercent').textContent = `${tx.progress}%`;
      document.getElementById('hubCurrentSpeed').textContent = `${tx.currentSpeedMB.toFixed(1)} MB/s`;
      document.getElementById('hubTimeRemaining').textContent = `${tx.remainingSeconds}s`;
    }
  }

  static renderChunkGrid() {
    const container = document.getElementById('modalChunkGrid');
    if (!container) return;
    const totalBlocks = 80;
    container.innerHTML = '';
    for (let i = 0; i < totalBlocks; i++) {
      const block = document.createElement('div');
      block.className = 'chunk-block';
      block.id = `chunk_${i}`;
      container.appendChild(block);
    }
  }

  static updateChunkGrid(completedCount) {
    const blocks = document.querySelectorAll('.chunk-block');
    blocks.forEach((block, idx) => {
      if (idx < completedCount) {
        block.classList.add('filled');
        block.classList.remove('active');
      } else if (idx === completedCount) {
        block.classList.add('active');
      } else {
        block.classList.remove('filled', 'active');
      }
    });
  }

  static showTransferSuccess(tx) {
    const transferringView = document.getElementById('modalTransferringContent');
    const successView = document.getElementById('modalSuccessContent');
    if (!transferringView || !successView) return;

    transferringView.style.display = 'none';
    successView.style.display = 'block';

    document.getElementById('successFileName').textContent = tx.fileName;
    document.getElementById('successDeviceName').textContent = tx.targetDevice.name;
    this.refreshIcons();
  }

  static openIncomingTransferModal(incoming) {
    const modal = document.getElementById('incomingModal');
    if (!modal) return;

    document.getElementById('incomingSenderName').textContent = incoming.senderName;
    document.getElementById('incomingFileName').textContent = incoming.fileName;
    document.getElementById('incomingFileSize').textContent = this.formatBytes(incoming.fileSize);

    modal.classList.add('active');
    this.refreshIcons();
  }

  static openQRModal() {
    const modal = document.getElementById('qrModal');
    if (!modal) return;
    modal.classList.add('active');
    const canvas = document.getElementById('qrCanvasBig');
    if (canvas) {
      QRCodeGenerator.draw(canvas, `sharebox://pair?code=${ShareBoxState.currentDevice.roomCode}`);
    }
  }

  static closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }

  static initQRCode() {
    const canvas = document.getElementById('deviceQRSmall');
    if (canvas) {
      QRCodeGenerator.draw(canvas, `sharebox://pair?code=${ShareBoxState.currentDevice.roomCode}`);
    }
  }

  // --- Recent Transfers Table ---
  static renderRecentTransfers() {
    const container = document.getElementById('recentTransfersList');
    if (!container) return;

    if (ShareBoxState.transferHistory.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2.5rem; color: var(--text-tertiary);">
          <i data-lucide="inbox" style="width: 36px; height: 36px; margin-bottom: 0.5rem;"></i>
          <p>No recent transfers yet on this campus session.</p>
        </div>
      `;
      this.refreshIcons();
      return;
    }

    container.innerHTML = ShareBoxState.transferHistory.map(tx => `
      <div class="transfer-row">
        <div class="transfer-file-cell">
          <div class="transfer-direction-icon ${tx.direction}">
            <i data-lucide="${tx.direction === 'sent' ? 'arrow-up-right' : 'arrow-down-left'}"></i>
          </div>
          <div class="transfer-file-details">
            <h5 title="${tx.fileName}">${tx.fileName}</h5>
            <span>${tx.direction === 'sent' ? 'Sent to' : 'Received from'} ${tx.peerName}</span>
          </div>
        </div>
        <div class="transfer-peer-cell">
          <i data-lucide="cpu" style="width: 14px; height: 14px; color: var(--text-tertiary);"></i>
          ${tx.peerName}
        </div>
        <div class="transfer-size-cell">${this.formatBytes(tx.fileSize)}</div>
        <div class="transfer-speed-cell">${tx.speed}</div>
        <div>
          <span class="status-badge ${tx.status}">
            <i data-lucide="check" style="width: 12px; height: 12px;"></i>
            ${tx.status.charAt(0).toUpperCase() + tx.status.slice(1)}
          </span>
        </div>
        <div style="font-size: 0.75rem; color: var(--text-tertiary); text-align: right;">
          ${tx.timestamp}
        </div>
      </div>
    `).join('');

    this.refreshIcons();
  }

  // --- Global Event Attachments ---
  static attachEventListeners() {
    // Theme toggle
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => this.toggleTheme());

    // Filter chips
    const filterChips = document.querySelectorAll('.filter-chip');
    filterChips.forEach(chip => {
      chip.addEventListener('click', () => {
        filterChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const filter = chip.getAttribute('data-filter');
        ShareBoxState.activeFilter = filter;
        this.renderDeviceList(filter);
      });
    });

    // Scan again button
    const scanBtn = document.getElementById('scanAgainBtn');
    if (scanBtn) {
      scanBtn.addEventListener('click', () => {
        scanBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Scanning...';
        this.refreshIcons();
        ShareBoxEngine.discoverDevices(() => {
          scanBtn.innerHTML = '<i data-lucide="refresh-cw"></i> Scan Again';
          this.refreshIcons();
          this.renderDeviceList();
          this.showToast('Device discovery refreshed', 'success');
        });
      });
    }

    // Dropzone drag & drop
    const dropzone = document.getElementById('mainDropzone');
    const fileInput = document.getElementById('hiddenFileInput');
    const folderInput = document.getElementById('hiddenFolderInput');

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());

      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });

      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('drag-over');
      });

      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer && e.dataTransfer.files.length > 0) {
          UIManager.handleFilesAdded(e.dataTransfer.files);
        }
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          UIManager.handleFilesAdded(e.target.files);
        }
      });
    }

    if (folderInput) {
      folderInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          UIManager.handleFilesAdded(e.target.files);
        }
      });
    }

    // Quick share buttons
    const quickButtons = document.querySelectorAll('.quick-btn');
    quickButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const type = btn.getAttribute('data-quick-type');
        if (type === 'folder' && folderInput) {
          folderInput.click();
        } else if (fileInput) {
          if (type === 'photos') fileInput.accept = 'image/*';
          else if (type === 'videos') fileInput.accept = 'video/*';
          else if (type === 'docs') fileInput.accept = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt';
          else fileInput.accept = '*/*';
          fileInput.click();
        }
      });
    });

    // Room code copy action
    const roomCodeBadge = document.getElementById('roomCodeBadge');
    if (roomCodeBadge) {
      roomCodeBadge.addEventListener('click', () => {
        navigator.clipboard.writeText(ShareBoxState.currentDevice.roomCode).then(() => {
          UIManager.showToast(`Copied ${ShareBoxState.currentDevice.roomCode} to clipboard!`, 'success');
        });
      });
    }

    // Simulate incoming transfer button (for demo / testing)
    const simulateIncomingBtn = document.getElementById('simulateIncomingBtn');
    if (simulateIncomingBtn) {
      simulateIncomingBtn.addEventListener('click', () => {
        ShareBoxEngine.receiveFile({
          senderName: "Ujwal's Phone",
          senderType: 'phone',
          fileName: 'presentation_smart_campus.pdf',
          fileSize: 12400000 // 12.4 MB
        });
      });
    }

    // Transfer Modal Action Controls
    const cancelTransferBtn = document.getElementById('cancelTransferBtn');
    if (cancelTransferBtn) {
      cancelTransferBtn.addEventListener('click', () => ShareBoxEngine.cancelTransfer());
    }

    const doneTransferBtn = document.getElementById('doneTransferBtn');
    if (doneTransferBtn) {
      doneTransferBtn.addEventListener('click', () => UIManager.closeModal('sendTransferModal'));
    }

    const sendAnotherBtn = document.getElementById('sendAnotherBtn');
    if (sendAnotherBtn) {
      sendAnotherBtn.addEventListener('click', () => {
        UIManager.closeModal('sendTransferModal');
        if (fileInput) fileInput.click();
      });
    }

    // Incoming Modal controls
    const acceptIncomingBtn = document.getElementById('acceptIncomingBtn');
    if (acceptIncomingBtn) {
      acceptIncomingBtn.addEventListener('click', () => ShareBoxEngine.acceptIncomingTransfer());
    }

    const declineIncomingBtn = document.getElementById('declineIncomingBtn');
    if (declineIncomingBtn) {
      declineIncomingBtn.addEventListener('click', () => ShareBoxEngine.declineIncomingTransfer());
    }

    // Send Staged Files CTA
    const sendStagedBtn = document.getElementById('sendStagedFilesBtn');
    if (sendStagedBtn) {
      sendStagedBtn.addEventListener('click', () => UIManager.handleSendStagedFiles());
    }

    const clearStagedBtn = document.getElementById('clearStagedFilesBtn');
    if (clearStagedBtn) {
      clearStagedBtn.addEventListener('click', () => UIManager.clearStagedFiles());
    }

    // QR modal open buttons
    const openQRBtns = document.querySelectorAll('.open-qr-modal-btn');
    openQRBtns.forEach(btn => {
      btn.addEventListener('click', () => UIManager.openQRModal());
    });
  }
}

// ==========================================================================
// 6. INITIALIZATION ON DOM READY
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  UIManager.init();
});
