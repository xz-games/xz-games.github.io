(function() {
    var LANG = 'en';
    try {
        var s = localStorage.getItem('xzLang2');
        if (s === 'zh' || s === 'en') LANG = s;
    } catch (e) {}

    var TXT = {
        zh: {
            title: '测谎仪 · LIE DETECTOR',
            wait: '等待启动...',
            loading: '加载模型中 (约5MB)...',
            ready: '识别中 - 请保持面部可见',
            start: '开启摄像头',
            stress: '紧张程度:',
            idle: '准备就绪，请说出你的话...',
            scan: '开始检测',
            scanning: '正在扫描表情特征...',
            calibHint: '请先点击校准，并保持平静表情 3 秒',
            calibrate: '开始校准',
            calibrating: '校准中... 请保持平静',
            calibDone: '校准完成！现在可以开始检测了',
            result_truth: '✅ 看起来是真话',
            result_lie: '❌ 怀疑在说谎！',
            result_unsure: '🤔 迹象不明显',
            hint: '* 本工具通过摄像头捕捉面部细微表情（眨眼频率、视线稳定性、嘴部抽动等）来模拟压力分析。仅供娱乐，请勿用于严肃场合。',
            back: '返回测试列表 ▸',
            err: '摄像头启动失败：',
            nosupport: '浏览器不支持摄像头',
            ind_eyes: '眼神稳定性:',
            ind_brows: '眉头压力:',
            ind_mouth: '嘴部紧张:',
            val_stable: '稳定',
            val_jitter: '飘忽',
            val_calm: '平静',
            val_tense: '紧张'
        },
        en: {
            title: 'LIE DETECTOR',
            wait: 'Waiting to start...',
            loading: 'Loading models (~5MB)...',
            ready: 'Tracking - Keep face visible',
            start: 'Start Camera',
            stress: 'Stress Level:',
            idle: 'Ready. Say something...',
            scan: 'Start Detection',
            scanning: 'Scanning facial patterns...',
            calibHint: 'Click Calibrate and stay calm for 3 seconds',
            calibrate: 'Start Calibration',
            calibrating: 'Calibrating... Stay calm',
            calibDone: 'Calibration done! Ready to scan',
            result_truth: '✅ Seems like the TRUTH',
            result_lie: '❌ SUSPECTED LYING!',
            result_unsure: '🤔 Inconclusive',
            hint: '* This tool simulates stress analysis by capturing micro-expressions (blink rate, gaze stability, mouth twitches). For entertainment only.',
            back: 'Back to Test List ▸',
            err: 'Camera failed: ',
            nosupport: 'Camera not supported',
            ind_eyes: 'Gaze Stability:',
            ind_brows: 'Brows Pressure:',
            ind_mouth: 'Mouth Tension:',
            val_stable: 'Stable',
            val_jitter: 'Jittery',
            val_calm: 'Calm',
            val_tense: 'Tense'
        }
    };

    var t = TXT[LANG];
    var $ = function(id) { return document.getElementById(id); };

    function applyLang() {
        t = TXT[LANG];
        document.querySelectorAll('[data-i18n]').forEach(function(el) {
            var k = el.getAttribute('data-i18n');
            if (t[k]) el.innerHTML = t[k];
        });
        $('langBtn').textContent = LANG === 'zh' ? 'EN' : '中文';
    }

    $('langBtn').onclick = function() {
        LANG = LANG === 'zh' ? 'en' : 'zh';
        localStorage.setItem('xzLang2', LANG);
        applyLang();
    };
    applyLang();

    var video = $('video');
    var canvas = $('canvas');
    var ctx = canvas.getContext('2d');
    var faceLandmarker = null;
    var running = false;
    const frames=XZInput.camera(video);
    let validSince=null,calibMs=0,scanMs=0;
    function lostFace(){
        if(validSince!==null)ctx.clearRect(0,0,canvas.width,canvas.height);
        validSince=null;lastIrisPos=null;gazeJitter=0;lastShapes={};
        $('status').textContent=LANG==='zh'?'请正对镜头，计时已暂停':'Face the camera to resume';
    }
    document.addEventListener('visibilitychange',()=>{if(running&&document.hidden)lostFace()});
    addEventListener('pagehide',()=>{
        running=false;frames.clear();
        video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;
    });
    var isScanning = false;
    var isCalibrating = false;
    var scanDuration = 3000; // 3 seconds scan
    var calibDuration = 3000; // 3 seconds calibration
    var stressHistory = [];
    var calibHistory = [];
    var baselineShapes = {};
    var lastIrisPos = null;
    var gazeJitter = 0;
    var stressDetails = { gaze: 0, brows: 0, mouth: 0 };
    var lastShapes = {};
    var microSpikes = 0;

    async function initFace() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert(t.nosupport);
            return;
        }

        $('status').textContent = t.loading;
        $('startBtn').disabled = true;

        try {
            const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
            const fileset = await vision.FilesetResolver.forVisionTasks(
                'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
            );
            
            faceLandmarker = await XZInput.model(vision.FaceLandmarker,fileset, {
                baseOptions: {
                    modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
                    delegate: 'GPU'
                },
                outputFaceBlendshapes: true,
                runningMode: 'VIDEO',
                numFaces: 1
            });

            // Handle fake device case for automated testing
            const constraints = {
                video: { width: 640, height: 480 },
                audio: false
            };
            
            console.log('Requesting camera...');
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            video.srcObject = stream;
            
            // For fake video, we might need to trigger play manually if it doesn't start
            video.onloadedmetadata = () => {
                console.log('Video metadata loaded');
                video.play().catch(e => console.log('Video play error:', e));
            };
            
            running = true;
            $('gaugeArea').style.display = 'block';
            $('status').textContent = t.ready;
            $('startBtn').style.display = 'none';
            loop();
        } catch (e) {
            console.error('Init error:', e);
            $('status').textContent = t.err + e.message;
            $('startBtn').disabled = false;
        }
    }

    $('startBtn').onclick = initFace;

    $('calibBtn').onclick = function() {
        if (!running || isCalibrating || isScanning) return;
        isCalibrating = true;
        calibMs=0;validSince=null;
        calibHistory = [];
        $('calibText').textContent = t.calibrating;
        $('calibBtn').disabled = true;
    };

    $('scanBtn').onclick = function() {
        if (!running || isScanning || isCalibrating) return;
        isScanning = true;
        scanMs=0;validSince=null;
        stressHistory = [];
        microSpikes = 0;
        $('resultPanel').textContent = t.scanning;
        $('scanBtn').disabled = true;
    };

    function calculateStress(result) {
        let shapes = result.faceBlendshapes && result.faceBlendshapes.length > 0 
            ? result.faceBlendshapes[0].categories 
            : null;
        
        if (!shapes) return 0;
        
        const find = (name) => shapes.find(c => c.categoryName === name)?.score || 0;
        const getBaseline = (name) => baselineShapes[name] || 0;

        // 1. Brows & Eyes (Upper Face)
        let browVal = 0;
        browVal += Math.max(0, find('browDownLeft') - getBaseline('browDownLeft')) * 1.2;
        browVal += Math.max(0, find('browDownRight') - getBaseline('browDownRight')) * 1.2;
        browVal += Math.max(0, find('browInnerUp') - getBaseline('browInnerUp')) * 1.0;
        browVal += Math.max(0, find('eyeSquintLeft') - getBaseline('eyeSquintLeft')) * 0.8;
        browVal += Math.max(0, find('eyeSquintRight') - getBaseline('eyeSquintRight')) * 0.8;
        stressDetails.brows = browVal;

        // 2. Mouth tension (Lower Face)
        let mouthVal = 0;
        mouthVal += Math.max(0, find('mouthPucker') - getBaseline('mouthPucker')) * 1.0;
        mouthVal += Math.max(0, find('mouthShrugUpper') - getBaseline('mouthShrugUpper')) * 1.0;
        mouthVal += Math.max(0, find('mouthPressLeft') - getBaseline('mouthPressLeft')) * 0.6;
        mouthVal += Math.max(0, find('mouthPressRight') - getBaseline('mouthPressRight')) * 0.6;
        mouthVal += Math.abs(find('mouthSmileLeft') - find('mouthSmileRight')) * 0.8; // Asymmetry
        stressDetails.mouth = mouthVal;

        // 3. Gaze & Micro-movements
        let gazeVal = 0;
        if (result.faceLandmarks && result.faceLandmarks[0]) {
            const irisL = result.faceLandmarks[0][468];
            const irisR = result.faceLandmarks[0][473];
            if (irisL && irisR) {
                const currentIrisX = (irisL.x + irisR.x) / 2;
                const currentIrisY = (irisL.y + irisR.y) / 2;
                const dist = !lastIrisPos?0:Math.hypot(currentIrisX - lastIrisPos.x, currentIrisY - lastIrisPos.y);
                gazeJitter = gazeJitter * 0.8 + dist * 0.2;
                gazeVal = Math.min(1, gazeJitter * 25);
                lastIrisPos = { x: currentIrisX, y: currentIrisY };
            }
        }
        stressDetails.gaze = gazeVal;

        // 4. Micro-expression Spikes (Rapid changes)
        let spikeDetected = false;
        shapes.forEach(c => {
            const last = lastShapes[c.categoryName] ?? c.score;
            if (Math.abs(c.score - last) > 0.15) { // Rapid change threshold
                spikeDetected = true;
            }
            lastShapes[c.categoryName] = c.score;
        });
        if (spikeDetected && isScanning) microSpikes++;

        let total = (browVal * 0.4 + mouthVal * 0.4 + gazeVal * 0.2);
        if (microSpikes > 5) total += 0.2; // Add penalty for frequent micro-spikes

        return Math.min(1, total);
    }

    function loop() {
        if (!running) return;
        window.loopCount = (window.loopCount || 0) + 1;

        const now=performance.now();
        if(!frames.ready(now,33)){
            if(frames.stale(now)&&validSince!==null)lostFace();
        }else{
            let result;
            try{result=faceLandmarker.detectForVideo(video,now)}catch(e){lostFace();requestAnimationFrame(loop);return}
            if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){
                canvas.width=video.videoWidth;canvas.height=video.videoHeight;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const hasBlendshapes = result.faceBlendshapes && result.faceBlendshapes.length > 0;
            const hasLandmarks = result.faceLandmarks && result.faceLandmarks.length > 0;

            if (hasBlendshapes && hasLandmarks && XZInput.valid(result.faceLandmarks[0],474)) {
                const elapsedMs=validSince==null||now-validSince>230?0:now-validSince;
                validSince=now;
                const stress = calculateStress(result);
                $('meterBar').style.width = (stress * 100) + '%';
                if (hasBlendshapes) window.lastFaceData = result.faceBlendshapes[0].categories;
                $('status').textContent = t.ready;

                if (running) {
                    $('subIndicators').style.display = 'block';
                    $('ind_eyes_val').textContent = stressDetails.gaze > 0.4 ? t.val_jitter : t.val_stable;
                    $('ind_brows_val').textContent = stressDetails.brows > 0.4 ? t.val_tense : t.val_calm;
                    $('ind_mouth_val').textContent = stressDetails.mouth > 0.4 ? t.val_tense : t.val_calm;
                    
                    $('ind_eyes_val').style.color = stressDetails.gaze > 0.4 ? 'var(--red)' : 'green';
                    $('ind_brows_val').style.color = stressDetails.brows > 0.4 ? 'var(--red)' : 'green';
                    $('ind_mouth_val').style.color = stressDetails.mouth > 0.4 ? 'var(--red)' : 'green';
                }

                if (isCalibrating) {
                    const currentShapes = hasBlendshapes ? result.faceBlendshapes[0].categories.map(({categoryName,score})=>({categoryName,score})) : [];
                    calibHistory.push(currentShapes);
                    const elapsed = (calibMs+=elapsedMs);
                    const progress = Math.min(100, (elapsed / calibDuration) * 100);
                    $('calibText').textContent = t.calibrating + ` (${Math.round(progress)}%)`;
                    if (elapsed >= calibDuration) {
                        isCalibrating = false;
                        finishCalibration();
                    }
                }

                if (isScanning) {
                    stressHistory.push(stress);
                    const elapsed = (scanMs+=elapsedMs);
                    const progress = Math.min(100, (elapsed / scanDuration) * 100);
                    $('resultPanel').textContent = t.scanning + ` (${Math.round(progress)}%)`;

                    if (elapsed >= scanDuration) {
                        isScanning = false;
                        showResult();
                    }
                }
            } else {
                lostFace();
            }
            if(validSince!==null) {
                const landmarks = result.faceLandmarks[0];
                
                // Draw techy face outline
                ctx.strokeStyle = 'rgba(179, 55, 44, 0.2)';
                ctx.lineWidth = 1;
                [10, 152, 234, 454].forEach((i, idx, arr) => {
                    if (idx === 0) return;
                    ctx.beginPath();
                    ctx.moveTo(landmarks[arr[idx-1]].x * canvas.width, landmarks[arr[idx-1]].y * canvas.height);
                    ctx.lineTo(landmarks[i].x * canvas.width, landmarks[i].y * canvas.height);
                    ctx.stroke();
                });

                // Iris tracking (techy circles)
                ctx.strokeStyle = 'cyan';
                [468, 473].forEach(i => {
                    const p = landmarks[i];
                    ctx.beginPath();
                    ctx.arc(p.x * canvas.width, p.y * canvas.height, 4, 0, Math.PI * 2);
                    ctx.stroke();
                });

                // Symmetry line
                ctx.setLineDash([5, 5]);
                ctx.strokeStyle = 'rgba(43, 51, 64, 0.3)';
                ctx.beginPath();
                ctx.moveTo(landmarks[10].x * canvas.width, landmarks[10].y * canvas.height);
                ctx.lineTo(landmarks[152].x * canvas.width, landmarks[152].y * canvas.height);
                ctx.stroke();
                ctx.setLineDash([]);
            }
        }
        requestAnimationFrame(loop);
    }

    function showResult() {
        const avgStress = stressHistory.reduce((a, b) => a + b, 0) / stressHistory.length;
        $('scanBtn').disabled = false;
        
        if (avgStress > 0.55) {
            $('resultPanel').innerHTML = `<span style="color:var(--red)">${t.result_lie}</span>`;
        } else if (avgStress < 0.28) {
            $('resultPanel').innerHTML = `<span style="color:green">${t.result_truth}</span>`;
        } else {
            $('resultPanel').innerHTML = `<span>${t.result_unsure}</span>`;
        }
    }

    function finishCalibration() {
        console.log('FINISHING CALIB History length:', calibHistory.length);
        const count = calibHistory.length;
        if (count === 0) {
            $('calibText').textContent = 'Error: No data';
            $('calibBtn').disabled = false;
            return;
        }
        const sums = {};
        calibHistory.forEach(frame => {
            frame.forEach(c => {
                sums[c.categoryName] = (sums[c.categoryName] || 0) + c.score;
            });
        });
        for (let name in sums) {
            baselineShapes[name] = sums[name] / count;
        }
        $('calibText').textContent = t.calibDone;
        $('calibBtn').disabled = false;
        $('scanBtn').disabled = false;
    }

})();
