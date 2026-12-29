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
            result_truth: '✅ 看起来是真话',
            result_lie: '❌ 怀疑在说谎！',
            result_unsure: '🤔 迹象不明显',
            hint: '* 本工具通过摄像头捕捉面部细微表情（眨眼频率、视线稳定性、嘴部抽动等）来模拟压力分析。仅供娱乐，请勿用于严肃场合。',
            back: '返回测试列表 ▸',
            err: '摄像头启动失败：',
            nosupport: '浏览器不支持摄像头'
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
            result_truth: '✅ Seems like the TRUTH',
            result_lie: '❌ SUSPECTED LYING!',
            result_unsure: '🤔 Inconclusive',
            hint: '* This tool simulates stress analysis by capturing micro-expressions (blink rate, gaze stability, mouth twitches). For entertainment only.',
            back: 'Back to Test List ▸',
            err: 'Camera failed: ',
            nosupport: 'Camera not supported'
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
    var isScanning = false;
    var scanStartTime = 0;
    var scanDuration = 3000; // 3 seconds scan
    var stressHistory = [];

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
            
            faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
                baseOptions: {
                    modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
                    delegate: 'GPU'
                },
                outputFaceBlendshapes: true,
                runningMode: 'VIDEO',
                numFaces: 1
            });

            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 },
                audio: false
            });
            video.srcObject = stream;
            video.play();

            running = true;
            $('gaugeArea').style.display = 'block';
            $('status').textContent = t.ready;
            $('startBtn').style.display = 'none';
            loop();
        } catch (e) {
            $('status').textContent = t.err + e.message;
            $('startBtn').disabled = false;
        }
    }

    $('startBtn').onclick = initFace;

    $('scanBtn').onclick = function() {
        if (!running || isScanning) return;
        isScanning = true;
        scanStartTime = performance.now();
        stressHistory = [];
        $('resultPanel').textContent = t.scanning;
        $('scanBtn').disabled = true;
    };

    function calculateStress(result) {
        if (!result.faceBlendshapes || result.faceBlendshapes.length === 0) return 0;
        
        const shapes = result.faceBlendshapes[0].categories;
        const find = (name) => shapes.find(c => c.categoryName === name)?.score || 0;

        // Stress indicators based on blendshapes
        let score = 0;
        
        // 1. Eye blink/squint (excessive)
        score += (find('eyeBlinkLeft') + find('eyeBlinkRight')) * 0.5;
        score += (find('eyeSquintLeft') + find('eyeSquintRight')) * 0.3;
        
        // 2. Jaw/Mouth tension
        score += find('jawOpen') * 0.2;
        score += find('mouthPucker') * 0.4;
        score += find('mouthShrugUpper') * 0.4;
        
        // 3. Brow tension
        score += find('browDownLeft') + find('browDownRight');
        score += find('browInnerUp') * 0.5;

        return Math.min(1, score);
    }

    function loop() {
        if (!running) return;

        if (video.readyState >= 2) {
            const startTimeMs = performance.now();
            const result = faceLandmarker.detectForVideo(video, startTimeMs);
            
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            const stress = calculateStress(result);
            $('meterBar').style.width = (stress * 100) + '%';

            if (isScanning) {
                stressHistory.push(stress);
                const elapsed = performance.now() - scanStartTime;
                const progress = Math.min(100, (elapsed / scanDuration) * 100);
                $('resultPanel').textContent = t.scanning + ` (${Math.round(progress)}%)`;

                if (elapsed >= scanDuration) {
                    isScanning = false;
                    showResult();
                }
            }

            // Optional: Draw simple face wireframe to show it's working
            if (result.faceLandmarks && result.faceLandmarks[0]) {
                ctx.strokeStyle = 'rgba(179, 55, 44, 0.3)';
                ctx.lineWidth = 1;
                const landmarks = result.faceLandmarks[0];
                // Just draw a few points to look "techy" but not cluttered
                [1, 33, 263, 61, 291, 199].forEach(i => {
                    const p = landmarks[i];
                    ctx.beginPath();
                    ctx.arc(p.x * canvas.width, p.y * canvas.height, 2, 0, Math.PI * 2);
                    ctx.stroke();
                });
            }
        }
        requestAnimationFrame(loop);
    }

    function showResult() {
        const avgStress = stressHistory.reduce((a, b) => a + b, 0) / stressHistory.length;
        $('scanBtn').disabled = false;
        
        if (avgStress > 0.6) {
            $('resultPanel').innerHTML = `<span style="color:var(--red)">${t.result_lie}</span>`;
        } else if (avgStress < 0.35) {
            $('resultPanel').innerHTML = `<span style="color:green">${t.result_truth}</span>`;
        } else {
            $('resultPanel').innerHTML = `<span>${t.result_unsure}</span>`;
        }
    }

})();
