
        /* =========================================================================
           1. AUDIO ENGINE & REAL-TIME SPEECH SYNTHESIS
        ========================================================================= */
        class AudioVoiceEngine {
    constructor() {
        this.synth = window.speechSynthesis;
        this.voices = [];
        this.voiceEnabled = true;
        this.maleVoice = null;
        this.femaleVoice = null;
        this.audioCtx = null;
        this.isSpeaking = false;
        this.gapTimeout = null;
        this.speechId = 0; // Cancels active queue immediately if user clicks elsewhere

        this.initSpeech();
    }

    initSpeech() {
        if (!this.synth) return;

        const loadVoices = () => {
            this.voices = this.synth.getVoices();
            if (!this.voices.length) return;

            const enVoices = this.voices.filter(v => v.lang.toLowerCase().startsWith("en"));
            const pool = enVoices.length ? enVoices : this.voices;

            this.femaleVoice = pool.find(v =>
                /female|zira|heera|samantha|victoria|karen|aria|jenny|neerja/i.test(v.name)
            ) || pool[0];

            this.maleVoice = pool.find(v =>
                v !== this.femaleVoice && /male|david|ravi|george|daniel|mark|guy|prabhat/i.test(v.name)
            ) || pool.find(v => v !== this.femaleVoice) || pool[0];
        };

        loadVoices();
        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = loadVoices;
        }
    }

    playSynthSound(type) {
        try {
            if (!this.audioCtx) {
                this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (this.audioCtx.state === 'suspended') {
                this.audioCtx.resume();
            }

            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const gain = this.ctxGain = this.audioCtx.createGain();

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);

            if (type === 'knock') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(30, now + 0.12);
                gain.gain.setValueAtTime(0.8, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                osc.start(now);
                osc.stop(now + 0.12);
            } else if (type === 'click') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(750, now);
                osc.frequency.exponentialRampToValueAtTime(350, now + 0.05);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
            } else if (type === 'door') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(110, now);
                osc.frequency.linearRampToValueAtTime(160, now + 0.7);
                gain.gain.setValueAtTime(0.12, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
                osc.start(now);
                osc.stop(now + 0.7);
            }
        } catch (e) {
            console.log("Audio synth error:", e);
        }
    }

    /**
     * Speaks the complete text regardless of length, then fires onComplete().
     */
    speak(text, isHost = true, onComplete = null) {
        this.stop();
        this.speechId++;
        const currentId = this.speechId;

        const cleanText = String(text || "").trim();
        if (!cleanText) {
            if (onComplete) onComplete();
            return;
        }

        // If voice is muted/unsupported, wait proportional reading time before next turn
        if (!this.synth || !this.voiceEnabled) {
            this.gapTimeout = setTimeout(() => {
                if (currentId === this.speechId && onComplete) onComplete();
            }, Math.max(1500, cleanText.length * 55));
            return;
        }

        if (!this.voices.length) this.initSpeech();

        // Split long content into sentences so Chrome never freezes mid-speech
        const chunks = cleanText.match(/[^.!?]+[.!?]*\s*/g) || [cleanText];
        let index = 0;

        const speakNextChunk = () => {
            if (currentId !== this.speechId) return;

            // All sentences of this person's turn are completely finished
            if (index >= chunks.length) {
                this.isSpeaking = false;
                const indicator = document.getElementById('speaking-indicator');
                if (indicator) indicator.classList.add('hidden');
                if (onComplete) onComplete();
                return;
            }

            const chunkText = chunks[index].trim();
            index++;
            if (!chunkText) {
                speakNextChunk();
                return;
            }

            const utterance = new SpeechSynthesisUtterance(chunkText);
            this._activeUtterance = utterance; // Prevents browser garbage-collecting utterance mid-speech
            utterance.rate = 0.98;

            if (isHost) {
                if (this.femaleVoice) utterance.voice = this.femaleVoice;
                utterance.pitch = 1.12;
            } else {
                if (this.maleVoice) utterance.voice = this.maleVoice;
                utterance.pitch = 0.88;
            }

            utterance.onstart = () => {
                if (currentId !== this.speechId) return;
                this.isSpeaking = true;
                const indicator = document.getElementById('speaking-indicator');
                if (indicator) indicator.classList.remove('hidden');
            };

            utterance.onend = () => {
                if (currentId !== this.speechId) return;
                speakNextChunk();
            };

            utterance.onerror = (e) => {
                if (currentId !== this.speechId) return;
                if (e.error !== 'interrupted' && e.error !== 'canceled') {
                    speakNextChunk();
                }
            };

            this.synth.speak(utterance);
        };

        // 50ms buffer after cancel() ensures clean browser audio start
        this.gapTimeout = setTimeout(speakNextChunk, 50);
    }

    stop() {
        this.speechId++;
        if (this.gapTimeout) {
            clearTimeout(this.gapTimeout);
            this.gapTimeout = null;
        }
        this._activeUtterance = null;
        if (this.synth) {
            this.synth.cancel();
        }
        this.isSpeaking = false;
        const indicator = document.getElementById('speaking-indicator');
        if (indicator) indicator.classList.add('hidden');
    }
}
        const audioEngine = new AudioVoiceEngine();

        /* =========================================================================
           2. PROCEDURAL TEXTURES FOR REALISTIC FINISHES
           ========================================================================= */
        function createWoodTexture(baseHex, ringHex) {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = baseHex;
            ctx.fillRect(0, 0, 512, 512);

            ctx.strokeStyle = ringHex;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.15;

            for (let i = 0; i < 500; i += 8) {
                ctx.beginPath();
                ctx.moveTo(0, i + Math.sin(i) * 10);
                ctx.bezierCurveTo(170, i - 15, 340, i + 15, 512, i);
                ctx.stroke();
            }

            const texture = new THREE.CanvasTexture(canvas);
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            return texture;
        }

        // Texture for Notice Board Papers with written text
        function createNoticePaperTexture(title, textLines, colorHex) {
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 320;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = colorHex;
            ctx.fillRect(0, 0, 256, 320);

            // Border / Shadow line
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, 252, 316);

            // Header Title
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 22px Inter, sans-serif';
            ctx.fillText(title, 16, 40);

            // Divider Line
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(16, 52);
            ctx.lineTo(240, 52);
            ctx.stroke();

            // Written Lines
            ctx.fillStyle = '#334155';
            ctx.font = '14px Inter, sans-serif';
            let yPos = 80;
            textLines.forEach(line => {
                ctx.fillText(line, 16, yPos);
                yPos += 26;
            });

            // Stamp / Pin detail
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(128, 14, 6, 0, Math.PI * 2);
            ctx.fill();

            const texture = new THREE.CanvasTexture(canvas);
            return texture;
        }

        /* =========================================================================
           3. REALISTIC HUMAN AVATARS -> REPLACED WITH SMILEY AVATARS FROM IMAGE
           ========================================================================= */
        class AvatarBuilder {
            static createSmileyCharacter(options = {}) {
                const group = new THREE.Group();

                // Smooth White Stylized Material matching the reference image
                const bodyMat = new THREE.MeshStandardMaterial({
                    color: 0xf8fafc,
                    roughness: 0.2,
                    metalness: 0.05
                });

                const faceDetailMat = new THREE.MeshBasicMaterial({
                    color: 0x0f172a
                });

                // TORSO / BODY - Smooth stylized capsule form
                const bodyGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.65, 20);
                const body = new THREE.Mesh(bodyGeo, bodyMat);
                body.position.y = 1.0;
                body.castShadow = true;
                group.add(body);

                // ROUND HEAD
                const headGroup = new THREE.Group();
                headGroup.position.y = 1.52;

                const headGeo = new THREE.SphereGeometry(0.24, 32, 32);
                const head = new THREE.Mesh(headGeo, bodyMat);
                head.castShadow = true;
                headGroup.add(head);

                // CLOSED CURVED SMILE EYES (Torus Arcs)
                const eyeGeo = new THREE.TorusGeometry(0.035, 0.007, 8, 16, Math.PI);
                
                const leftEye = new THREE.Mesh(eyeGeo, faceDetailMat);
                leftEye.position.set(-0.08, 0.04, 0.22);
                leftEye.rotation.x = Math.PI; // Invert to create ^ shape / closed happy eye

                const rightEye = new THREE.Mesh(eyeGeo, faceDetailMat);
                rightEye.position.set(0.08, 0.04, 0.22);
                rightEye.rotation.x = Math.PI;

                // WIDE CURVED SMILE MOUTH
                const mouthGeo = new THREE.TorusGeometry(0.08, 0.008, 8, 20, Math.PI);
                const mouth = new THREE.Mesh(mouthGeo, faceDetailMat);
                mouth.position.set(0, -0.05, 0.22);
                mouth.rotation.x = Math.PI;

                headGroup.add(leftEye, rightEye, mouth);
                group.add(headGroup);

                // LEGS & ARMS
                if (options.isSeated) {
                    // Seated Legs
                    const upperLegGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.42, 12);
                    const lowerLegGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.4, 12);

                    const leftUpper = new THREE.Mesh(upperLegGeo, bodyMat);
                    leftUpper.rotation.x = Math.PI / 2;
                    leftUpper.position.set(-0.11, 0.68, 0.2);

                    const leftLower = new THREE.Mesh(lowerLegGeo, bodyMat);
                    leftLower.position.set(-0.11, 0.42, 0.38);

                    const rightUpper = leftUpper.clone(); rightUpper.position.x = 0.11;
                    const rightLower = leftLower.clone(); rightLower.position.x = 0.11;

                    group.add(leftUpper, leftLower, rightUpper, rightLower);

                    // Arms on Desk - adjusted posture so they don't clip
                    const armGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.38, 12);
                    const leftArm = new THREE.Mesh(armGeo, bodyMat);
                    leftArm.rotation.x = Math.PI / 2.8;
                    leftArm.rotation.z = 0.2;
                    leftArm.position.set(-0.24, 0.88, 0.22);
                    const rightArm = leftArm.clone(); 
                    rightArm.position.x = 0.24;
                    rightArm.rotation.z = -0.2;
                    group.add(leftArm, rightArm);
                } else {
                    // Standing Legs
                    const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.7, 12);
                    const leftLeg = new THREE.Mesh(legGeo, bodyMat);
                    leftLeg.position.set(-0.1, 0.35, 0);
                    const rightLeg = leftLeg.clone(); rightLeg.position.x = 0.1;

                    // Standing Arms
                    const armGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.55, 12);
                    const leftArm = new THREE.Mesh(armGeo, bodyMat);
                    leftArm.position.set(-0.24, 0.95, 0);
                    const rightArm = leftArm.clone(); rightArm.position.x = 0.24;

                    group.add(leftLeg, rightLeg, leftArm, rightArm);
                }

                group.userData = {
                    headGroup: headGroup,
                    mouth: mouth,
                    isSpeaking: false
                };

                return group;
            }
        }

        /* =========================================================================
           4. THREE.JS SCENE SETUP & PHOTOREALISTIC OFFICE
           ========================================================================= */
        let scene, camera, renderer, controls;
        let interactiveObjects = [];
        let officeDoorGroup, hostAvatar, superiorAvatar, christyChairGroup;
        let entranceDialogueTimeout = null; // Track entrance timeout sequence


        const zoneData = {
    desk: {
        title: "Christy Mariya Babu",
        subtitle: "B.TECH CSBS • DEVELOPER, BUILDER & INNOVATOR",
        dialogueSuperior: "Christy, tell me a bit about yourself and what drives your work here.",
        dialogueHost: "Welcome to my workspace! I am Christy Mariya Babu, a Computer Science and Business Systems undergraduate at Christ College of Engineering, Irinjalakuda. I focus on blending full-stack web development, AI, and embedded robotics to build practical digital products and ventures like Can DJ Future Academy.",
        camPos: { x: 0.2, y: 1.7, z: 1.6 },
        target: { x: 0, y: 1.0, z: -0.2 },
        icon: "fa-laptop-code",
        content: `
            <div class="space-y-3">
                <p class="leading-relaxed">
                    I am a <span class="text-white font-semibold">B.Tech Computer Science and Business Systems (CSBS)</span> undergraduate at <span class="text-blue-400 font-medium">Christ College of Engineering (Autonomous), Irinjalakuda</span>. I enjoy turning ideas into working systems—combining software engineering, data analytics, hardware prototyping, and entrepreneurial thinking.
                </p>
                <div class="grid grid-cols-2 gap-3 mt-3">
                    <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                        <div class="text-[10px] text-gray-400 uppercase">Academic Track</div>
                        <div class="text-xs font-semibold text-blue-400 mt-0.5">B.Tech CSBS (2025–2029)</div>
                    </div>
                    <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                        <div class="text-[10px] text-gray-400 uppercase">Core Domains</div>
                        <div class="text-xs font-semibold text-emerald-400 mt-0.5">Full-Stack, AI & Robotics</div>
                    </div>
                </div>
                <div class="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-gray-200">
                    <strong class="text-blue-300 block mb-1">Entrepreneurial Initiative — Can DJ Future Academy</strong>
                    Conceptualizing and designing a gamified digital education platform tailored for CSBS coursework and skill-unlocking modules.
                </div>
            </div>`
    },
    pc: {
        title: "Engineering Workstation",
        subtitle: "SOFTWARE & HARDWARE PROJECTS",
        dialogueSuperior: "Let's inspect the projects you have been building on your workstation.",
        dialogueHost: "This is where my ideas turn into real prototypes. My builds span full-stack web tools like PaperGen Pro and AppGuard Master, alongside embedded hardware systems like an autonomous human-following shopping cart and an ESP32-CAM surveillance robot.",
        camPos: { x: 2.2, y: 1.6, z: 0.9 },
        target: { x: 2.0, y: 1.1, z: -0.8 },
        icon: "fa-code",
        content: `
            <div class="space-y-2.5">
                <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div class="flex justify-between items-center">
                        <span class="text-xs font-bold text-white">🛒 Autonomous Human-Following Shopping Cart</span>
                        <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">eYRC / Hardware</span>
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1">Retrofit smart trolley prototype built with Arduino, HC-SR04 ultrasonic sensor, dual IR sensors, servo motor, and L298N motor driver.</p>
                </div>

                <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div class="flex justify-between items-center">
                        <span class="text-xs font-bold text-white">📄 PaperGen Pro</span>
                        <span class="text-[10px] font-mono text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">Web App</span>
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1">Responsive web application that extracts text from uploaded PDFs and images to generate shuffled exam question papers with custom marking schemes.</p>
                </div>

                <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div class="flex justify-between items-center">
                        <span class="text-xs font-bold text-white">🛡️ AppGuard Master</span>
                        <span class="text-[10px] font-mono text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">Flask / Python</span>
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1">Web utility built with Python Flask and HTML to verify application authenticity and flag potential digital fraud.</p>
                </div>

                <div class="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div class="flex justify-between items-center">
                        <span class="text-xs font-bold text-white">🤟 Sign Sense & Wi-Fi Surveillance Robot</span>
                        <span class="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">AI & IoT</span>
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1">Team prototype for an AI-powered silent communicator alongside an ESP32-CAM live-streaming rover with obstacle detection.</p>
                </div>
            </div>`
    },
    trophy: {
        title: "Achievements & Leadership",
        subtitle: "HACKATHONS, INTERNSHIPS & CAMPUS ROLES",
        dialogueSuperior: "You have an active shelf of milestones here. What experiences stand out most?",
        dialogueHost: "Every trophy here reflects hands-on teamwork and leadership. From serving as Tech Lead for Inception '26 and competing in the Smart India Hackathon and e-Yantra, to completing internships at Shrishti Robotics and Innoknowvex, each experience sharpened how I build and lead.",
        camPos: { x: 2.4, y: 2.0, z: -1.0 },
        target: { x: 3.2, y: 2.1, z: -2.2 },
        icon: "fa-trophy",
        content: `
            <div class="space-y-2.5">
                <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start space-x-3">
                    <i class="fas fa-award text-amber-400 text-base mt-0.5"></i>
                    <div>
                        <div class="text-xs font-semibold text-amber-300">Tech Lead — Inception '26 Ideathon</div>
                        <div class="text-[11px] text-gray-300">Led technical logistics, online pitching operations, and participant systems for the college ideathon.</div>
                    </div>
                </div>
                <div class="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-start space-x-3">
                    <i class="fas fa-robot text-blue-400 text-base mt-0.5"></i>
                    <div>
                        <div class="text-xs font-semibold text-blue-300">National Competitions — SIH & e-Yantra (eYRC)</div>
                        <div class="text-[11px] text-gray-300">Competed in the Smart India Hackathon and pitched an autonomous robotics prototype for e-Yantra.</div>
                    </div>
                </div>
                <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-start space-x-3">
                    <i class="fas fa-briefcase text-emerald-400 text-base mt-0.5"></i>
                    <div>
                        <div class="text-xs font-semibold text-emerald-300">Internships — Shrishti Robotics & Innoknowvex</div>
                        <div class="text-[11px] text-gray-300">Built an autonomous human-following trolley at Shrishti Robotics and completed a marketing internship at Innoknowvex.</div>
                    </div>
                </div>
                <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start space-x-3">
                    <i class="fas fa-gamepad text-purple-400 text-base mt-0.5"></i>
                    <div>
                        <div class="text-xs font-semibold text-white">Co-Organizer — GRAVICA</div>
                        <div class="text-[11px] text-gray-400">Co-organized a two-phase Godot Engine workshop and game jam during first year.</div>
                    </div>
                </div>
            </div>`
    },
    board: {
        title: "Journey & Roadmap (2025–2029)",
        subtitle: "FROM FIRST-YEAR FOUNDATIONS TO INDUSTRY IMPACT",
        dialogueSuperior: "What milestones and future goals are pinned on your notice board?",
        dialogueHost: "This board tracks my engineering roadmap from 2025 to 2029. I started with C, Python, and Arduino robotics in 2025, stepped into hackathons, internships, and full-stack web apps in 2026, and am now targeting paid software engineering internships and scalable products through graduation.",
        camPos: { x: 0.1, y: 2.0, z: -1.4 },
        target: { x: 0.1, y: 2.0, z: -2.8 },
        icon: "fa-thumbtack",
        content: `
            <div class="space-y-2.5 text-xs">
                <div class="p-3 rounded-xl bg-white/5 border-l-4 border-blue-500">
                    <div class="font-bold text-blue-400">2025 • Foundations & Hardware Prototyping</div>
                    <p class="text-gray-300 mt-1">Joined B.Tech CSBS at CCE Irinjalakuda, built ESP32-CAM & Arduino bots, designed Sign Sense, and co-organized GRAVICA.</p>
                </div>
                <div class="p-3 rounded-xl bg-white/5 border-l-4 border-emerald-500">
                    <div class="font-bold text-emerald-400">2026 • Full-Stack Apps, Internships & Leadership</div>
                    <p class="text-gray-300 mt-1">Built PaperGen Pro, AppGuard Master, and this 3D Digital Office; interned at Shrishti Robotics & Innoknowvex; served as Tech Lead for Inception '26.</p>
                </div>
                <div class="p-3 rounded-xl bg-white/5 border-l-4 border-amber-500">
                    <div class="font-bold text-amber-400">2027–2029 • Software Internships & Product Scaling</div>
                    <p class="text-gray-300 mt-1">Securing a paid software engineering internship, deepening AI and full-stack architecture expertise, and preparing for high-impact placements.</p>
                </div>
            </div>`
    },
    books: {
        title: "Tech Stack & Certifications",
        subtitle: "PROGRAMMING LANGUAGES, TOOLS & COURSEWORK",
        dialogueSuperior: "A well-organized reference shelf. Which technologies and courses make up your core toolkit?",
        dialogueHost: "My bookshelf represents continuous technical learning. I work across C, C++, Python, Java, JavaScript, and R, alongside frameworks and tools like React, Django, Flask, Three.js, MySQL, Power BI, and Fusion 360—backed by coursework including HarvardX Statistics and R.",
        camPos: { x: 1.2, y: 1.8, z: -1.4 },
        target: { x: 1.4, y: 1.8, z: -2.8 },
        icon: "fa-book",
        content: `
            <div class="space-y-3">
                <div>
                    <div class="text-[11px] font-semibold text-blue-400 uppercase mb-1.5">Programming Languages</div>
                    <div class="flex flex-wrap gap-1.5">
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">C</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">C++</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Python</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Java</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">JavaScript</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">R</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">HTML5 & CSS3</span>
                    </div>
                </div>
                <div>
                    <div class="text-[11px] font-semibold text-emerald-400 uppercase mb-1.5">Frameworks, Data & CAD Tools</div>
                    <div class="flex flex-wrap gap-1.5">
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">React</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Django</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Flask</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Three.js</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">MySQL Workbench</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Power BI</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Fusion 360</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px]">Git & GitHub</span>
                    </div>
                </div>
                <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <div class="text-[10px] text-amber-400 font-mono uppercase">Verified Coursework</div>
                    <div class="text-xs font-semibold text-white mt-0.5">HarvardX PH525.1x: Statistics and R (edX)</div>
                </div>
            </div>`
    },
    files: {
        title: "Resume, Certificates & Profiles",
        subtitle: "VERIFIED CREDENTIALS & PORTFOLIO LINKS",
        dialogueSuperior: "Let's check the records and credentials stored in your filing cabinet.",
        dialogueHost: "Here you can access my latest resume, internship and course certificates, and direct links to my LinkedIn profile and GitHub repositories.",
        camPos: { x: 3.4, y: 1.3, z: -0.2 },
        target: { x: 4.1, y: 0.9, z: -0.8 },
        icon: "fa-folder-open",
        content: `
            <div class="space-y-2.5">
                <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex justify-between items-center text-xs">
                    <div>
                        <div class="text-white font-semibold"><i class="fas fa-file-pdf text-red-400 mr-2"></i>Christy_Mariya_Babu_Resume.pdf</div>
                        <div class="text-[10px] text-gray-400 mt-0.5">B.Tech CSBS • Projects, Internships & Technical Skills</div>
                    </div>
                    <a href="./assets/Christy_Mariya_Babu_Resume.pdf" target="_blank" class="glass-btn glass-btn-primary px-3 py-1.5 rounded-lg text-[11px] font-semibold">Download</a>
                </div>

                <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex justify-between items-center text-xs">
                    <div>
                        <div class="text-white font-semibold"><i class="fas fa-certificate text-amber-400 mr-2"></i>Certificates Archive</div>
                        <div class="text-[10px] text-gray-400 mt-0.5">HarvardX PH525.1x, Shrishti Robotics, Innoknowvex & Workshops</div>
                    </div>
                    <span class="text-emerald-400 font-mono text-[10px]">VERIFIED</span>
                </div>

                <div class="grid grid-cols-2 gap-2.5 pt-1">
                    <a href="https://www.linkedin.com/in/christy-mariya-babu" target="_blank" rel="noopener noreferrer" class="glass-btn p-2.5 rounded-xl flex items-center justify-center space-x-2 text-xs text-blue-300 font-medium">
                        <i class="fab fa-linkedin text-sm"></i>
                        <span>LinkedIn Profile</span>
                    </a>
                    <a href="https://github.com" target="_blank" rel="noopener noreferrer" class="glass-btn p-2.5 rounded-xl flex items-center justify-center space-x-2 text-xs text-gray-200 font-medium">
                        <i class="fab fa-github text-sm"></i>
                        <span>GitHub Projects</span>
                    </a>
                </div>
            </div>`
    },
    meeting: {
        title: "Collaboration & Contact",
        subtitle: "TEAMWORK, INTERNSHIPS & DIRECT CONNECT",
        dialogueSuperior: "And this glass meeting room on the left is where you collaborate?",
        dialogueHost: "Yes! Great software and hardware come from strong teamwork—whether collaborating on hackathons, organizing campus tech fests, or building with peers. If you'd like to connect for internships, projects, or collaborations, you can reach me directly through the details here.",
        camPos: { x: -2.1, y: 1.7, z: 0.6 },
        target: { x: -3.2, y: 1.2, z: -0.8 },
        icon: "fa-users",
        content: `
            <div class="space-y-3">
                <p class="text-xs text-gray-300 leading-relaxed">
                    Open to <span class="text-white font-semibold">software engineering internships</span>, full-stack web projects, AI/robotics collaborations, and hackathon teams.
                </p>
                <div class="space-y-2 text-xs">
                    <a href="mailto:christy25bs@cce.edu.in" class="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-blue-400/40 flex items-center justify-between transition">
                        <span class="text-gray-400"><i class="fas fa-graduation-cap text-blue-400 mr-2"></i>College Email</span>
                        <span class="text-white font-mono">christy25bs@cce.edu.in</span>
                    </a>
                    <a href="mailto:candjhub@gmail.com" class="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-emerald-400/40 flex items-center justify-between transition">
                        <span class="text-gray-400"><i class="fas fa-envelope text-emerald-400 mr-2"></i>Project / Venture Email</span>
                        <span class="text-white font-mono">candjhub@gmail.com</span>
                    </a>
                    <a href="https://www.linkedin.com/in/christy-mariya-babu" target="_blank" rel="noopener noreferrer" class="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/20 flex items-center justify-between transition">
                        <span class="text-blue-300"><i class="fab fa-linkedin mr-2"></i>LinkedIn</span>
                        <span class="text-blue-200 font-mono text-[11px]">/in/christy-mariya-babu ↗</span>
                    </a>
                </div>
            </div>`
    }
};

        function init3D() {
            const container = document.getElementById('webgl-container');

            // Scene setup
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x12141a);
            scene.fog = new THREE.FogExp2(0x12141a, 0.035);

            // Camera setup
            camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
            camera.position.set(-1.0, 1.7, 7.8); // Positioned nicely outside door

            // Renderer setup
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.15;
            container.appendChild(renderer.domElement);

            // Orbit Controls
            controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.05;
            controls.maxPolarAngle = Math.PI / 2 - 0.01;
            controls.minDistance = 0.8;
            controls.maxDistance = 16.0;
            controls.target.set(-0.5, 1.2, 0);

            // Realistic Lighting Architecture
            setupLighting();

            // Build Photorealistic Office Room
            buildOfficeRoom();

            // Spawn Avatars
            setupAvatars();

            // Event Listeners
            window.addEventListener('resize', onWindowResize);
            renderer.domElement.addEventListener('click', onCanvasClick);

            // Animation Loop
            animate();
        }

        // Raycasting for 3D interactive object clicks
        function onCanvasClick(event) {
            const rect = renderer.domElement.getBoundingClientRect();
            const mouse = new THREE.Vector2(
                ((event.clientX - rect.left) / rect.width) * 2 - 1,
                -((event.clientY - rect.top) / rect.height) * 2 + 1
            );

            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, camera);

            const intersects = raycaster.intersectObjects(interactiveObjects, true);

            if (intersects.length > 0) {
                let obj = intersects[0].object;
                while (obj && !obj.userData.zoneKey && obj.parent) {
                    obj = obj.parent;
                }
                if (obj && obj.userData.zoneKey) {
                    audioEngine.playSynthSound('click');
                    focusZone(obj.userData.zoneKey);
                }
            }
        }

        function setupLighting() {
            // Ambient Warm Lighting
            const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
            scene.add(ambientLight);

            // Main Directional Sunlight through Windows
            const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.2);
            sunLight.position.set(-8, 6, 3);
            sunLight.castShadow = true;
            sunLight.shadow.mapSize.width = 2048;
            sunLight.shadow.mapSize.height = 2048;
            sunLight.shadow.bias = -0.0001;
            scene.add(sunLight);

            // Ceiling Cove LED Light Ring (Soft Glow)
            const coveLight = new THREE.DirectionalLight(0xfff8ed, 0.5);
            coveLight.position.set(0, 4, -1);
            scene.add(coveLight);

            // Trophy Shelf Warm LED Strip Highlight
            const trophyLight1 = new THREE.PointLight(0xffa726, 1.8, 3.5);
            trophyLight1.position.set(3.2, 2.6, -2.2);
            scene.add(trophyLight1);

            const trophyLight2 = new THREE.PointLight(0xffa726, 1.5, 3.5);
            trophyLight2.position.set(3.2, 1.6, -2.2);
            scene.add(trophyLight2);

            // Desk Lamp Point Light
            const deskLamp = new THREE.PointLight(0xffe0b2, 1.2, 2.5);
            deskLamp.position.set(1.4, 1.3, -0.8);
            scene.add(deskLamp);
        }

        /* =========================================================================
           5. PHOTOREALISTIC OFFICE GEOMETRY & MATERIALS
           ========================================================================= */
        function buildOfficeRoom() {
            // Textures
            const floorWoodTex = createWoodTexture('#3a2318', '#26160e');
            floorWoodTex.repeat.set(4, 4);

            const deskWoodTex = createWoodTexture('#a76d3d', '#6e4321');
            const darkCabinetTex = createWoodTexture('#85522b', '#543217');

            // High-contrast Canvas texture for Metallic Gold Nameplates with crisp text
            function createGoldNameplateTexture(nameText, titleText) {
                const canvas = document.createElement('canvas');
                canvas.width = 1024;
                canvas.height = 320;
                const ctx = canvas.getContext('2d');

                // Metallic Gold background matching reference photos
                const grad = ctx.createLinearGradient(0, 0, 1024, 320);
                grad.addColorStop(0, '#facc15');
                grad.addColorStop(0.3, '#fef08a');
                grad.addColorStop(0.7, '#eab308');
                grad.addColorStop(1, '#ca8a04');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 1024, 320);

                // Beveled dark inner border
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = 12;
                ctx.strokeRect(12, 12, 1000, 296);

                // Deep dark engraved text with high contrast
                ctx.textAlign = 'center';
                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 58px Inter, sans-serif';
                ctx.fillText(nameText, 512, 140);

                ctx.fillStyle = '#1e293b';
                ctx.font = '600 42px Inter, sans-serif';
                ctx.fillText(titleText, 512, 230);

                const texture = new THREE.CanvasTexture(canvas);
                texture.needsUpdate = true;
                return texture;
            }

            // Materials
            const floorMat = new THREE.MeshStandardMaterial({ map: floorWoodTex, roughness: 0.35, metalness: 0.1 });
            const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }); // ALL WHITE WALLS
            const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkCabinetTex, roughness: 0.45 });
            const deskWoodMat = new THREE.MeshStandardMaterial({ map: deskWoodTex, roughness: 0.35, metalness: 0.05 });
            const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, transmission: 0.88, thickness: 0.1 });
            const metalFrameMat = new THREE.MeshStandardMaterial({ color: 0x11161d, metalness: 0.85, roughness: 0.25 });
            const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.95, roughness: 0.15 });
            const blackChairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 }); // ALL CHAIRS IN BLACK
            const rugMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95 });

            // FLOOR
            const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 10.5), floorMat);
            floor.rotation.x = -Math.PI / 2;
            floor.receiveShadow = true;
            scene.add(floor);

            // RUG UNDER DESK
            const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.2), rugMat);
            rug.rotation.x = -Math.PI / 2;
            rug.position.set(0, 0.008, 0.2);
            rug.receiveShadow = true;
            scene.add(rug);

            // CEILING WITH COVE LIGHTING RECESSED EDGE
            const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(13, 10.5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
            ceiling.rotation.x = Math.PI / 2;
            ceiling.position.y = 3.6;
            scene.add(ceiling);

            // BACK WALL (ALL WHITE)
            const backWall = new THREE.Mesh(new THREE.BoxGeometry(13, 3.6, 0.2), wallMat);
            backWall.position.set(0, 1.8, -3);
            backWall.receiveShadow = true;
            scene.add(backWall);

            // ENTRANCE FRONT WALL (ALL WHITE)
            const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 0.2), wallMat);
            frontWallLeft.position.set(-4.0, 1.8, 5);
            scene.add(frontWallLeft);

            const frontWallRight = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 0.2), wallMat);
            frontWallRight.position.set(3.6, 1.8, 5);
            scene.add(frontWallRight);

            // DOORWAY GLASS & WOOD DOOR
            officeDoorGroup = new THREE.Group();
            officeDoorGroup.position.set(-1.8, 0, 5);

            const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.12), darkWoodMat);
            doorFrame.position.set(0.8, 1.4, 0);

            const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.68, 0.05), glassMat);
            doorGlass.position.set(0.8, 1.4, 0);

            const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35), metalFrameMat);
            handle.rotation.z = Math.PI / 2;
            handle.position.set(1.4, 1.35, 0.06);

            officeDoorGroup.add(doorFrame, doorGlass, handle);
            scene.add(officeDoorGroup);

            // 1. EXECUTIVE DESK (CENTER) & REVOLVING CHAIR & SUPERVISOR CHAIRS
            const deskGroup = new THREE.Group();
            deskGroup.position.set(0, 0, 0);

            const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.25), deskWoodMat);
            deskTop.position.y = 0.74;
            deskTop.castShadow = true;
            deskTop.receiveShadow = true;

            const deskBaseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 1.1), darkWoodMat);
            deskBaseLeft.position.set(-0.95, 0.35, 0);
            const deskBaseRight = deskBaseLeft.clone();
            deskBaseRight.position.x = 0.95;

            // Laptop - Rotated to face Christy
            const laptopGroup = new THREE.Group();
            laptopGroup.position.set(-0.1, 0.79, 0.1);
            laptopGroup.rotation.y = Math.PI;

            const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.26), metalFrameMat);
            const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.23, 0.01), metalFrameMat);
            laptopScreen.position.set(0, 0.11, -0.12);
            laptopScreen.rotation.x = -0.25;
            laptopGroup.add(laptopBase, laptopScreen);

            deskGroup.add(deskTop, deskBaseLeft, deskBaseRight, laptopGroup);
            scene.add(deskGroup);
            registerInteractive(deskTop, 'desk');

            // CHRISTY'S EXECUTIVE REVOLVING CHAIR (BLACK)
            christyChairGroup = new THREE.Group();
            christyChairGroup.position.set(0, 0, -0.68);

            // 5-Star Base & Wheels
            const baseCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08), metalFrameMat);
            baseCenter.position.y = 0.08;
            christyChairGroup.add(baseCenter);

            for (let i = 0; i < 5; i++) {
                const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.32), metalFrameMat);
                leg.position.y = 0.06;
                leg.rotation.y = (i * Math.PI * 2) / 5;
                leg.position.x = Math.sin((i * Math.PI * 2) / 5) * 0.16;
                leg.position.z = Math.cos((i * Math.PI * 2) / 5) * 0.16;

                const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), metalFrameMat);
                wheel.position.set(
                    Math.sin((i * Math.PI * 2) / 5) * 0.3,
                    0.025,
                    Math.cos((i * Math.PI * 2) / 5) * 0.3
                );
                christyChairGroup.add(leg, wheel);
            }

            // Cylinder Column & Seat Cushion
            const column = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35), metalFrameMat);
            column.position.y = 0.22;

            const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), blackChairMat);
            seatCushion.position.y = 0.42;

            const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.08), blackChairMat);
            backrest.position.set(0, 0.76, -0.22);

            // Armrests
            const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), metalFrameMat);
            leftArm.position.set(-0.28, 0.55, -0.02);
            const rightArm = leftArm.clone();
            rightArm.position.x = 0.28;

            christyChairGroup.add(column, seatCushion, backrest, leftArm, rightArm);
            scene.add(christyChairGroup);

            // SUPERVISOR CHAIRS IN FRONT OF DESK (BLACK)
            const guestChair1 = new THREE.Group();
            guestChair1.position.set(-0.65, 0, 0.85);
            guestChair1.rotation.y = Math.PI;

            const gSeat1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.48), blackChairMat);
            gSeat1.position.y = 0.42;
            const gBack1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.06), blackChairMat);
            gBack1.position.set(0, 0.68, -0.22);
            const gLegs1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.44), metalFrameMat);
            gLegs1.position.y = 0.2;

            guestChair1.add(gSeat1, gBack1, gLegs1);

            const guestChair2 = guestChair1.clone();
            guestChair2.position.x = 0.65;

            scene.add(guestChair1, guestChair2);

            // 2. CORK NOTICE BOARD (WOODEN BORDER)
            const boardGroup = new THREE.Group();
            boardGroup.position.set(-0.2, 2.0, -2.88);

            const corkFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.04), darkWoodMat);
            const corkSurface = new THREE.Mesh(
                new THREE.BoxGeometry(1.5, 1.0, 0.02),
                new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })
            );
            corkSurface.position.z = 0.02;

            boardGroup.add(corkFrame, corkSurface);

            // Pinned Written Notes with Real Canvas Textures
            const paperTex1 = createNoticePaperTexture('ROADMAP 2026', ['• 3D Web Engine', '• Dynamic Audio', '• AI Voice Sync'], '#ffffff');
            const paperTex2 = createNoticePaperTexture('NOTES', ['- Review Q3 Metrics', '- System Audit', '- Team Sync @ 4PM'], '#fef08a');
            const paperTex3 = createNoticePaperTexture('TARGETS', ['1. Zero Latency', '2. UI Refinements', '3. Global Release'], '#f0fdf4');

            const notePositions = [
                { x: -0.42, y: 0.18, w: 0.38, h: 0.48, tex: paperTex1 },
                { x: 0.05, y: 0.22, w: 0.36, h: 0.44, tex: paperTex2 },
                { x: -0.15, y: -0.22, w: 0.38, h: 0.42, tex: paperTex3 }
            ];

            notePositions.forEach(n => {
                const noteMat = new THREE.MeshStandardMaterial({ map: n.tex, roughness: 0.4 });
                const note = new THREE.Mesh(new THREE.BoxGeometry(n.w, n.h, 0.01), noteMat);
                note.position.set(n.x, n.y, 0.035);
                boardGroup.add(note);
            });

            scene.add(boardGroup);
            registerInteractive(corkSurface, 'board');

            // 3. WORKSTATION COMPUTER
            const pcGroup = new THREE.Group();
            pcGroup.position.set(2.0, 0, -0.8);
            const pcDeskTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.8), deskWoodMat);
            pcDeskTop.position.y = 0.74;

            const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 0.12), metalFrameMat);
            monitorStand.position.set(0, 0.88, -0.1);
            const monitorScreen = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.02), metalFrameMat);
            monitorScreen.position.set(0, 1.1, -0.1);

            const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 0.45), metalFrameMat);
            pcTower.position.set(-0.55, 0.28, 0);

            pcGroup.add(pcDeskTop, monitorStand, monitorScreen, pcTower);
            scene.add(pcGroup);
            registerInteractive(monitorScreen, 'pc');

            // 4. WOODEN FILING CABINET (WOOD COLOR)
            const cabinetGroup = new THREE.Group();
            cabinetGroup.position.set(5.95, 0, -2.55);
            cabinetGroup.rotation.y = -Math.PI / 2;

            const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.6), darkWoodMat);
            cabBody.position.y = 0.55;
            cabBody.castShadow = true;
            cabinetGroup.add(cabBody);

            for (let d = 0; d < 3; d++) {
                const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.02), darkWoodMat);
                drawer.position.set(0, 0.22 + d * 0.32, 0.31);

                const dHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.03), metalFrameMat);
                dHandle.position.set(0, 0.22 + d * 0.32, 0.33);

                cabinetGroup.add(drawer, dHandle);
            }

            scene.add(cabinetGroup);
            registerInteractive(cabBody, 'files');

            // 5. ILLUMINATED TROPHY & ACHIEVEMENTS SHELF (WOOD FINISH)
            const trophyGroup = new THREE.Group();
            trophyGroup.position.set(3.2, 0, -2.4);

            const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.9, 0.42), darkWoodMat);
            shelfFrame.position.y = 1.45;

            for (let s = 0; s < 4; s++) {
                const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.4), darkWoodMat);
                shelfBoard.position.y = 0.5 + s * 0.65;
                trophyGroup.add(shelfBoard);
            }

            // Detailed 3D Trophies
            const trophyMarbleMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });

            for (let t = 0; t < 8; t++) {
                const singleTrophy = new THREE.Group();
                const posX = -0.55 + (t % 3) * 0.55;
                const posY = 0.53 + Math.floor(t / 3) * 0.65;

                const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), trophyMarbleMat);
                tBase.position.y = 0.03;

                const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.08, 12), goldMat);
                tStem.position.y = 0.09;

                const tCup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.025, 0.14, 16, 1, true), goldMat);
                tCup.position.y = 0.18;

                const handleGeo = new THREE.TorusGeometry(0.04, 0.008, 8, 12, Math.PI);
                const handleLeft = new THREE.Mesh(handleGeo, goldMat);
                handleLeft.position.set(-0.075, 0.19, 0);
                handleLeft.rotation.z = Math.PI / 2;

                const handleRight = handleLeft.clone();
                handleRight.position.x = 0.075;
                handleRight.rotation.z = -Math.PI / 2;

                singleTrophy.add(tBase, tStem, tCup, handleLeft, handleRight);
                singleTrophy.position.set(posX, posY, 0.05);
                trophyGroup.add(singleTrophy);
            }

            scene.add(trophyGroup);
            registerInteractive(shelfFrame, 'trophy');

            // 6. REALISTIC BOOKSHELF (WOOD FINISH)
            const bookshelfGroup = new THREE.Group();
            bookshelfGroup.position.set(1.4, 0, -2.5);

            const bookFrame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.9, 0.4), darkWoodMat);
            bookFrame.position.y = 1.45;

            for (let r = 0; r < 4; r++) {
                const shelfDivider = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.38), darkWoodMat);
                shelfDivider.position.y = 0.5 + r * 0.65;
                bookshelfGroup.add(shelfDivider);
            }

            const bookColors = [0x93c5fd, 0x60a5fa, 0x3b82f6, 0x1d4ed8, 0x10b981, 0xf59e0b, 0xef4444, 0x8b5cf6];
            for (let row = 0; row < 4; row++) {
                let startX = -0.52;
                for (let b = 0; b < 9; b++) {
                    const bookWidth = 0.04 + Math.random() * 0.025;
                    const bookHeight = 0.2 + Math.random() * 0.08;
                    const bookMat = new THREE.MeshStandardMaterial({ color: bookColors[(row * 3 + b) % bookColors.length], roughness: 0.4 });
                    
                    const book = new THREE.Mesh(new THREE.BoxGeometry(bookWidth, bookHeight, 0.22), bookMat);
                    
                    if (b === 8 && row % 2 === 0) {
                        book.rotation.z = -0.22;
                        book.position.set(startX + bookWidth / 2, 0.52 + row * 0.65 + bookHeight / 2, 0);
                    } else {
                        book.position.set(startX + bookWidth / 2, 0.52 + row * 0.65 + bookHeight / 2, 0);
                    }
                    
                    startX += bookWidth + 0.012;
                    bookshelfGroup.add(book);
                }
            }

            scene.add(bookshelfGroup);
            registerInteractive(bookFrame, 'books');

            // 7. GLASS ENCLOSED MEETING ROOM (WITH BLACK EXECUTIVE CHAIRS)
            const meetingGroup = new THREE.Group();
            meetingGroup.position.set(-3.6, 0, -0.5);

            const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 4.6), glassMat);
            glassWall.position.set(1.6, 1.6, 0);

            const glassFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 4.6), darkWoodMat);
            glassFrameTop.position.set(1.6, 3.15, 0);

            const meetingTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 2.4), deskWoodMat);
            meetingTable.position.set(-0.2, 0.73, 0);

            const meetingTableLegs = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 2.1), metalFrameMat);
            meetingTableLegs.position.set(-0.2, 0.35, 0);

            // EXECUTIVE BLACK CHAIRS
            const chairPositions = [
                { x: -0.9, z: -0.6, rot: Math.PI / 2 },
                { x: -0.9, z: 0.6, rot: Math.PI / 2 },
                { x: 0.5, z: -0.6, rot: -Math.PI / 2 },
                { x: 0.5, z: 0.6, rot: -Math.PI / 2 },
                { x: -0.2, z: 1.35, rot: 0 },
                { x: -0.2, z: -1.35, rot: Math.PI }
            ];

            chairPositions.forEach(p => {
                const mChair = new THREE.Group();
                const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.45), blackChairMat);
                seat.position.y = 0.48;
                const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.06), blackChairMat);
                back.position.set(0, 0.72, -0.2);
                const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44), metalFrameMat);
                stem.position.y = 0.22;

                mChair.add(seat, back, stem);
                mChair.position.set(p.x, 0, p.z);
                mChair.rotation.y = p.rot;
                meetingGroup.add(mChair);
            });

            meetingGroup.add(glassWall, glassFrameTop, meetingTable, meetingTableLegs);
            scene.add(meetingGroup);
            registerInteractive(glassWall, 'meeting');

            // GREEN POTTED PLANT
            const plantGroup = new THREE.Group();
            plantGroup.position.set(-1.8, 0, -2.2);

            const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.55), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
            pot.position.y = 0.28;

            const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
            for (let l = 0; l < 6; l++) {
                const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), leafMat);
                leaf.scale.set(0.35, 1.25, 0.75);
                leaf.rotation.z = (l * Math.PI) / 3 - 0.4;
                leaf.position.set(0, 0.65 + l * 0.04, 0);
                plantGroup.add(leaf);
            }
            plantGroup.add(pot);
            scene.add(plantGroup);
        }

        /* =========================================================================
           6. AVATARS & INTERACTIVE REGISTRATION
           ========================================================================= */
        function setupAvatars() {
            // HOST AVATAR (CHRISTY) - Seated nicely in the black revolving executive chair
            hostAvatar = AvatarBuilder.createSmileyCharacter({
                isSeated: true
            });
            hostAvatar.position.set(0, 0.02, -0.68);
            scene.add(hostAvatar);

            // SUPERIOR AVATAR (VISITOR) - Standing near entrance door
            superiorAvatar = AvatarBuilder.createSmileyCharacter({
                isSeated: false
            });
            superiorAvatar.position.set(-1.8, 0, 4.3);
            superiorAvatar.rotation.y = -Math.PI / 8;
            scene.add(superiorAvatar);
        }

        function registerInteractive(mesh, zoneKey) {
            mesh.userData = { zoneKey: zoneKey };
            interactiveObjects.push(mesh);
        }

        /* =========================================================================
           7. INTERACTION HANDLERS & NAVIGATION
           ========================================================================= */
        let currentSequenceId = 0; // Global tracker to cancel stale conversation steps

        function focusZone(key) {
    const z = zoneData[key];
    if (!z) return;

    audioEngine.stop();
    if (entranceDialogueTimeout) {
        clearTimeout(entranceDialogueTimeout);
        entranceDialogueTimeout = null;
    }

    currentSequenceId++;
    const thisSequence = currentSequenceId;

    // Camera Motion via GSAP
    gsap.to(camera.position, {
        x: z.camPos.x,
        y: z.camPos.y,
        z: z.camPos.z,
        duration: 1.8,
        ease: "power2.inOut"
    });

    gsap.to(controls.target, {
        x: z.target.x,
        y: z.target.y,
        z: z.target.z,
        duration: 1.8,
        ease: "power2.inOut",
        onUpdate: () => controls.update()
    });

    // 1. Superior Visitor speaks their full content first
    showDialogue("Superior Visitor", z.dialogueSuperior, false, () => {
        if (thisSequence !== currentSequenceId) return;

        // 2. Exact 0.5-second (500ms) gap after first person finishes
        entranceDialogueTimeout = setTimeout(() => {
            if (thisSequence !== currentSequenceId) return;

            // 3. Christy (Host) speaks her full content, then opens the details modal
            showDialogue("Christy (Host)", z.dialogueHost, true, () => {
                if (thisSequence !== currentSequenceId) return;
                openModal(z);
            });
        }, 500);
    });
}

        function showDialogue(speaker, text, isHost, onEnd) {
            const container = document.getElementById('dialogue-container');
            const speakerName = document.getElementById('speaker-name');
            const dialogueText = document.getElementById('dialogue-text');
            const speakerIcon = document.getElementById('speaker-icon');

            container.classList.remove('opacity-0', 'translate-y-6');

            speakerName.innerText = speaker;
            speakerName.className = isHost 
                ? "font-semibold text-xs tracking-wide text-emerald-400 uppercase"
                : "font-semibold text-xs tracking-wide text-blue-400 uppercase";

            speakerIcon.className = isHost ? "fas fa-user text-emerald-400" : "fas fa-user-tie text-blue-400";
            dialogueText.innerText = text;

            audioEngine.speak(text, isHost, onEnd);
        }

        function openModal(zone) {
            const modal = document.getElementById('info-modal');
            const card = document.getElementById('modal-card');

            document.getElementById('modal-title').innerText = zone.title;
            document.getElementById('modal-subtitle').innerText = zone.subtitle;
            document.getElementById('modal-body').innerHTML = zone.content;
            document.getElementById('modal-icon').innerHTML = `<i class="fas ${zone.icon}"></i>`;

            modal.classList.remove('pointer-events-none', 'opacity-0');
            card.classList.remove('scale-95');
            card.classList.add('scale-100');
        }

        function closeModal() {
            const modal = document.getElementById('info-modal');
            const card = document.getElementById('modal-card');

            modal.classList.add('pointer-events-none', 'opacity-0');
            card.classList.remove('scale-100');
            card.classList.add('scale-95');
        }

        function onWindowResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }

        function animate() {
            requestAnimationFrame(animate);

            if (controls) controls.update();

            // Subtle Idle Animations
            const time = Date.now() * 0.0015;
            if (hostAvatar && hostAvatar.userData.headGroup) {
                hostAvatar.userData.headGroup.position.y = 1.52 + Math.sin(time) * 0.015;
            }
            if (superiorAvatar && superiorAvatar.userData.headGroup) {
                superiorAvatar.userData.headGroup.position.y = 1.52 + Math.cos(time * 0.8) * 0.012;
            }

            renderer.render(scene, camera);
        }

        /* =========================================================================
           8. UI EVENT BINDINGS
           ========================================================================= */
        window.addEventListener('load', () => {
            init3D();

            // Live Clock
            setInterval(() => {
                const now = new Date();
                document.getElementById('live-clock').innerText = now.toTimeString().split(' ')[0];
            }, 1000);

            // Phase 1 Knocking Event
            document.getElementById('knock-btn').addEventListener('click', () => {
                audioEngine.playSynthSound('knock');

                const overlay = document.getElementById('entrance-overlay');
                overlay.classList.add('opacity-0', '-translate-y-4');
                setTimeout(() => overlay.style.display = 'none', 500);

                // Swing Door Open
                gsap.to(officeDoorGroup.rotation, {
                    y: -Math.PI / 1.8,
                    duration: 1.5,
                    ease: "power2.out"
                });

                audioEngine.playSynthSound('door');

                currentSequenceId++;
                const entranceSeqId = currentSequenceId;

                // Advance Camera into room
                gsap.to(camera.position, {
                    x: 0,
                    y: 1.7,
                    z: 3.2,
                    duration: 2.2,
                    ease: "power2.inOut",
                    onComplete: () => {
                        if (entranceSeqId !== currentSequenceId) return;
                        showDialogue("Superior Visitor", "Good afternoon Christy, may I inspect your office layout and strategic setups?", false, () => {
                            if (entranceSeqId !== currentSequenceId) return;
                            entranceDialogueTimeout = setTimeout(() => {
                                if (entranceSeqId !== currentSequenceId) return;
                                showDialogue("Christy (Host)", "Welcome! Please feel free to click any area—my desk, workstation, achievements, bookshelf, or filing cabinet.", true);
                            }, 500); // Clean 1s transition gap
                        });
                    }
                });
            });

            // Navigation bar buttons
            document.querySelectorAll('.nav-zone-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const zone = e.target.getAttribute('data-zone');
                    audioEngine.playSynthSound('click');
                    focusZone(zone);
                });
            });

            // Modal Close Buttons
            document.getElementById('close-modal-btn').addEventListener('click', closeModal);
            document.getElementById('modal-action-btn').addEventListener('click', closeModal);

            // Reset Camera
            document.getElementById('reset-cam-btn').addEventListener('click', () => {
                audioEngine.playSynthSound('click');
                gsap.to(camera.position, { x: 0, y: 1.7, z: 3.2, duration: 1.5 });
                gsap.to(controls.target, { x: 0, y: 1.0, z: 0, duration: 1.5 });
            });

            // Toggle Voice Speech
            document.getElementById('voice-toggle-btn').addEventListener('click', () => {
                audioEngine.voiceEnabled = !audioEngine.voiceEnabled;
                const icon = document.getElementById('voice-icon');
                const label = document.getElementById('voice-label');

                if (audioEngine.voiceEnabled) {
                    icon.className = "fas fa-volume-up text-emerald-400";
                    label.innerText = "Voice On";
                } else {
                    icon.className = "fas fa-volume-mute text-gray-400";
                    label.innerText = "Voice Off";
                    audioEngine.stop();
                }
            });
        });