(() => {
  const $ = (id) => document.getElementById(id);
  const video = $('cameraPreview');
  const cameraStatus = $('cameraStatus');
  const recordStatus = $('recordStatus');
  const startCameraBtn = $('startCamera');
  const stopCameraBtn = $('stopCamera');
  const startRecordBtn = $('startRecording');
  const stopRecordBtn = $('stopRecording');
  const recordIndicator = $('recordIndicator');
  const recordTimer = $('recordTimer');
  const empty = $('videoEmpty');
  const result = $('recordingResult');

  let stream = null;
  let recorder = null;
  let chunks = [];
  let timerInterval = null;
  let recordingStartedAt = 0;
  let lastObjectUrl = null;

  function setStatus(message, recording = false) {
    recordStatus.textContent = message;
    recordStatus.classList.toggle('is-recording', recording);
  }

  function formatTime(ms) {
    const total = Math.floor(ms / 1000);
    const h = String(Math.floor(total / 3600)).padStart(2, '0');
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function bestMimeType() {
    if (!window.MediaRecorder) return '';
    const types = ['video/mp4;codecs=h264,aac', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return types.find(type => MediaRecorder.isTypeSupported(type)) || '';
  }

  async function startCamera() {
    result.hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('Camera unavailable');
      $('cameraHelp').textContent = 'This browser cannot access the camera. Open the published HTTPS app in Safari on your iPhone.';
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 }
        }
      });
      video.srcObject = stream;
      await video.play();
      empty.hidden = true;
      cameraStatus.textContent = 'Connected';
      cameraStatus.classList.add('connected');
      startCameraBtn.disabled = true;
      stopCameraBtn.disabled = false;
      startRecordBtn.disabled = !window.MediaRecorder;
      if (!window.MediaRecorder) {
        $('cameraHelp').textContent = 'Camera preview works, but this browser does not support recording through MediaRecorder.';
      } else {
        $('cameraHelp').textContent = 'Camera ready. Press Start recording. Keep Touchline AI open while recording.';
      }
      setStatus('Camera ready');
    } catch (error) {
      console.error(error);
      const messages = {
        NotAllowedError: 'Camera permission was denied. Allow camera access in your iPhone browser settings and try again.',
        NotFoundError: 'No available camera was found on this device.',
        NotReadableError: 'The camera is busy in another app. Close other camera apps and try again.'
      };
      $('cameraHelp').textContent = messages[error.name] || `Could not start camera: ${error.message || error.name}`;
      setStatus('Camera error');
    }
  }

  function stopCamera() {
    if (recorder && recorder.state !== 'inactive') {
      setStatus('Stop the recording before turning off the camera');
      return;
    }
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    empty.hidden = false;
    cameraStatus.textContent = 'Camera off';
    cameraStatus.classList.remove('connected');
    startCameraBtn.disabled = false;
    stopCameraBtn.disabled = true;
    startRecordBtn.disabled = true;
    setStatus('Ready');
  }

  function startRecording() {
    if (!stream || !window.MediaRecorder) return;
    chunks = [];
    const mimeType = bestMimeType();
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch (error) {
      $('cameraHelp').textContent = `Recording could not start: ${error.message}`;
      return;
    }
    recorder.addEventListener('dataavailable', event => {
      if (event.data && event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener('stop', saveRecording);
    recorder.start(1000);
    recordingStartedAt = Date.now();
    recordIndicator.hidden = false;
    startRecordBtn.disabled = true;
    stopRecordBtn.disabled = false;
    stopCameraBtn.disabled = true;
    setStatus('Recording', true);
    timerInterval = window.setInterval(() => {
      recordTimer.textContent = formatTime(Date.now() - recordingStartedAt);
    }, 500);
  }

  function stopRecording() {
    if (!recorder || recorder.state === 'inactive') return;
    recorder.stop();
    window.clearInterval(timerInterval);
    recordIndicator.hidden = true;
    stopRecordBtn.disabled = true;
    stopCameraBtn.disabled = false;
    startRecordBtn.disabled = false;
    setStatus('Preparing video...');
  }

  function saveRecording() {
    const mime = recorder.mimeType || (chunks[0] && chunks[0].type) || 'video/mp4';
    const blob = new Blob(chunks, { type: mime });
    if (!blob.size) {
      setStatus('No video data captured');
      return;
    }
    if (lastObjectUrl) URL.revokeObjectURL(lastObjectUrl);
    lastObjectUrl = URL.createObjectURL(blob);
    const extension = mime.includes('mp4') ? 'mp4' : 'webm';
    const home = $('homeTeam').value.trim() || 'Home';
    const away = $('awayTeam').value.trim() || 'Away';
    const safe = `${home}-v-${away}`.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '');
    const filename = `TouchlineAI-${safe}-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`;

    result.innerHTML = '';
    const heading = document.createElement('strong');
    heading.textContent = 'Recording ready';
    const detail = document.createElement('p');
    detail.textContent = `${filename} · ${(blob.size / (1024 * 1024)).toFixed(1)} MB`;
    const link = document.createElement('a');
    link.href = lastObjectUrl;
    link.download = filename;
    link.className = 'download-link';
    link.textContent = 'Save video to iPhone';
    const note = document.createElement('p');
    note.className = 'help';
    note.textContent = 'On iPhone, if the video opens instead of downloading, use Share and choose Save to Files. Check the saved video before closing this page.';
    result.append(heading, detail, link, note);
    result.hidden = false;
    setStatus('Recording saved locally');
    chunks = [];
  }

  startCameraBtn.addEventListener('click', startCamera);
  stopCameraBtn.addEventListener('click', stopCamera);
  startRecordBtn.addEventListener('click', startRecording);
  stopRecordBtn.addEventListener('click', stopRecording);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && recorder && recorder.state === 'recording') {
      $('cameraHelp').textContent = 'Warning: the app has gone into the background. iOS may suspend camera recording. Keep this page visible during capture.';
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();