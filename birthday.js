(() => {
    // --- First Page: Date Check Gate ---
    // Locked to December 1, 2026
    const TARGET_DATE = "2026-12-01";

    const dateGate = document.getElementById("dateGate");
    const gateCard = document.getElementById("gateCard");
    const dateForm = document.getElementById("dateForm");
    const wheelMonth = document.getElementById("wheelMonth");
    const wheelDay = document.getElementById("wheelDay");
    const wheelYear = document.getElementById("wheelYear");
    const gateError = document.getElementById("gateError");
    const revealPage = document.getElementById("revealPage");
    const mainContent = document.getElementById("mainContent");
    const bgMusic = document.getElementById("bgMusic");

    function getExpectedDateString() {
        if (TARGET_DATE) return TARGET_DATE;
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function showWrongDate(message) {
        if (gateError) gateError.textContent = message;
        if (gateCard) {
            gateCard.classList.remove("is-shaking");
            void gateCard.offsetWidth;
            gateCard.classList.add("is-shaking");
        }
    }

    // Build scrollable 3D drum wheels (Month / Day / Year)
    const ITEM_HEIGHT = 40;
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const YEARS = Array.from({ length: 11 }, (_, i) => 2020 + i); // 2020..2030
    const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

    function createWheel(el, items, initialIndex) {
        if (!el) return { getValue: () => null };
        el.innerHTML = "";
        const nodes = items.map((item, idx) => {
            const div = document.createElement("div");
            div.className = "wheel-item";
            div.role = "option";
            div.dataset.value = item.value;
            div.textContent = item.label;
            div.addEventListener("click", () => {
                el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: "smooth" });
            });
            el.appendChild(div);
            return div;
        });

        let activeIndex = Math.max(0, Math.min(initialIndex, items.length - 1));
        let rafPending = false;

        function applyDrumEffect() {
            rafPending = false;
            const exactIndex = el.scrollTop / ITEM_HEIGHT;
            activeIndex = Math.max(0, Math.min(Math.round(exactIndex), items.length - 1));

            for (let i = 0; i < nodes.length; i++) {
                const dist = i - exactIndex;
                const abs = Math.abs(dist);
                const clamped = Math.max(-2.6, Math.min(2.6, dist));
                const rotateX = clamped * -26;
                const scale = Math.max(0.76, 1.08 - abs * 0.12);
                const opacity = Math.max(0.16, 1 - abs * 0.36);

                nodes[i].style.transform = `rotateX(${rotateX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
                nodes[i].style.opacity = opacity.toFixed(2);
                nodes[i].classList.toggle("is-active", i === activeIndex);
            }
            if (gateError) gateError.textContent = "";
        }

        function onScroll() {
            if (!rafPending) {
                rafPending = true;
                requestAnimationFrame(applyDrumEffect);
            }
        }

        el.addEventListener("scroll", onScroll, { passive: true });

        // Support smooth click-and-drag scrolling on desktop mouse (with inertia + live 3D roll)
        let isDragging = false;
        let hasDragged = false;
        let startY = 0;
        let startScroll = 0;
        let lastY = 0;
        let lastTime = 0;
        let velocity = 0;
        let snapTimer = null;

        el.addEventListener("dragstart", (e) => e.preventDefault());

        el.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "touch") return; // let native touch momentum scroll work
            if (e.button !== 0) return; // left mouse button only
            isDragging = true;
            hasDragged = false;
            startY = e.clientY;
            lastY = e.clientY;
            lastTime = performance.now();
            velocity = 0;
            startScroll = el.scrollTop;
            if (snapTimer) clearTimeout(snapTimer);
        });

        el.addEventListener("pointermove", (e) => {
            if (!isDragging) return;
            const dy = e.clientY - startY;
            if (!hasDragged && Math.abs(dy) > 3) {
                hasDragged = true;
                el.classList.add("is-dragging");
                el.setPointerCapture(e.pointerId);
            }
            if (hasDragged) {
                const now = performance.now();
                const dt = Math.max(1, now - lastTime);
                velocity = (lastY - e.clientY) / dt; // px per ms
                lastY = e.clientY;
                lastTime = now;

                el.scrollTop = startScroll - dy;
                applyDrumEffect();
            }
        });

        const stopDrag = () => {
            if (!isDragging) return;
            isDragging = false;
            if (hasDragged) {
                const maxScroll = (items.length - 1) * ITEM_HEIGHT;
                const projected = Math.max(0, Math.min(maxScroll, el.scrollTop + velocity * 140));
                const snapIdx = Math.round(projected / ITEM_HEIGHT);
                el.scrollTo({ top: snapIdx * ITEM_HEIGHT, behavior: "smooth" });
                snapTimer = setTimeout(() => {
                    el.classList.remove("is-dragging");
                    applyDrumEffect();
                }, 320);
            }
        };
        el.addEventListener("pointerup", stopDrag);
        el.addEventListener("pointercancel", stopDrag);

        // Set initial scroll position with a subtle drum-roll intro
        requestAnimationFrame(() => {
            const introStart = Math.max(0, activeIndex - 2);
            el.scrollTop = introStart * ITEM_HEIGHT;
            applyDrumEffect();
            setTimeout(() => {
                el.scrollTo({ top: activeIndex * ITEM_HEIGHT, behavior: "smooth" });
            }, 180);
        });

        return {
            getValue: () => items[activeIndex].value
        };
    }

    const monthWheel = createWheel(
        wheelMonth,
        MONTHS.map((label, i) => ({ label, value: String(i + 1).padStart(2, "0") })),
        0 // starts at Jan
    );
    const dayWheel = createWheel(
        wheelDay,
        DAYS.map((d) => ({ label: String(d).padStart(2, "0"), value: String(d).padStart(2, "0") })),
        0 // starts at 01
    );
    const yearWheel = createWheel(
        wheelYear,
        YEARS.map((y) => ({ label: String(y), value: String(y) })),
        YEARS.indexOf(2026) // starts at 2026
    );

    let revealTimer = null;
    let revealAdvanced = false;

    function advanceFromReveal() {
        if (revealAdvanced || !revealPage || !mainContent) return;
        revealAdvanced = true;
        if (revealTimer) clearTimeout(revealTimer);

        revealPage.classList.add("is-leaving");
        setTimeout(() => {
            revealPage.classList.add("is-hidden");
            mainContent.classList.remove("is-hidden");
            void mainContent.offsetWidth;
            mainContent.classList.add("is-active");
        }, 560);
    }

    if (revealPage) {
        revealPage.addEventListener("click", advanceFromReveal);
    }

    if (dateForm && dateGate && mainContent) {
        dateForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const picked = `${yearWheel.getValue()}-${monthWheel.getValue()}-${dayWheel.getValue()}`;

            if (picked !== getExpectedDateString()) {
                showWrongDate("");
                return;
            }

            // Correct date! Start music (browsers allow audio after user click)
            if (bgMusic) {
                bgMusic.play().catch(() => {});
            }

            dateGate.classList.add("is-leaving");
            setTimeout(() => {
                dateGate.classList.add("is-hidden");

                if (revealPage) {
                    revealPage.classList.remove("is-hidden");
                    void revealPage.offsetWidth;
                    revealPage.classList.add("is-active");
                    setTimeout(() => launchRevealConfetti(), 780);
                    revealTimer = setTimeout(advanceFromReveal, 3600);
                } else {
                    mainContent.classList.remove("is-hidden");
                    void mainContent.offsetWidth;
                    mainContent.classList.add("is-active");
                }
            }, 460);
        });
    }

    function launchRevealConfetti() {
        const canvas = document.getElementById("confettiCanvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;
        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const palette = ["#ff4d79", "#ff85b3", "#ffe680", "#ffffff", "#d63074", "#ffd1e6"];
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight * 0.45;
        let bits = Array.from({ length: 55 }, (_, i) => {
            const angle = Math.random() * Math.PI * 2;
            const speed = 3 + Math.random() * 6.5;
            return {
                x: cx,
                y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2.2,
                size: 4 + Math.random() * 5.5,
                color: palette[i % palette.length],
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.22,
                life: 1
            };
        });

        function tick() {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            bits = bits.filter((b) => b.life > 0 && b.y < window.innerHeight + 30);
            for (const b of bits) {
                b.x += b.vx;
                b.y += b.vy;
                b.vy += 0.14;
                b.vx *= 0.985;
                b.rot += b.vRot;
                b.life -= 0.013;

                ctx.save();
                ctx.globalAlpha = Math.max(0, b.life);
                ctx.translate(b.x, b.y);
                ctx.rotate(b.rot);
                ctx.fillStyle = b.color;
                ctx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.65);
                ctx.restore();
            }
            if (bits.length > 0) {
                requestAnimationFrame(tick);
            } else {
                ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            }
        }
        requestAnimationFrame(tick);
    }

    // --- Second Page -> Third Page (Click Here -> Make Your Wish Cake) ---
    const btnLetter = document.getElementById("btn_letter");
    const cakePage = document.getElementById("cakePage");

    if (btnLetter && mainContent && cakePage) {
        let giftOpened = false;
        btnLetter.addEventListener("click", () => {
            if (giftOpened) return;
            giftOpened = true;
            btnLetter.classList.add("is-opening");

            setTimeout(() => {
                mainContent.classList.add("is-leaving");
                setTimeout(() => {
                    mainContent.classList.add("is-hidden");
                    cakePage.classList.remove("is-hidden");
                }, 460);
            }, 420);
        });
    }

    // --- Interactive 22-Candle Birthday Cake (blow one by one) ---
    const cakeWrapper = document.getElementById("cakeWrapper");
    const cakeSvg = cakeWrapper ? cakeWrapper.querySelector("svg") : null;
    const candlesLayer = document.getElementById("candlesLayer");
    const candleCounter = document.getElementById("candleCounter");
    const candleReminder = document.getElementById("candleReminder");
    const counterReel = document.getElementById("counterReel");
    const ambientGlow = document.querySelector(".cake-ambient-glow");

    // Populate rolling counter reel (0 -> 22)
    const COUNTER_STEP_PX = 36;
    if (counterReel) {
        counterReel.innerHTML = "";
        for (let n = 0; n <= 22; n++) {
            const span = document.createElement("span");
            span.className = "counter-digit";
            span.textContent = String(n);
            counterReel.appendChild(span);
        }
    }
    const windGust = document.getElementById("windGust");
    const letterPage = document.getElementById("letterPage");
    const confettiCanvas = document.getElementById("confettiCanvas");

    // Generate 22 individual candles in 3 well-spaced curved rows (7 back + 8 middle + 7 front = 22)
    if (candlesLayer) {
        const SVG_NS = "http://www.w3.org/2000/svg";
        const candleColors = [
            "#ff8fab", "#ffe66d", "#9bf6ff", "#caffbf",
            "#bdb2ff", "#ffadad", "#ffd6a5", "#ff9ebb"
        ];

        const rows = [
            { count: 7, xStart: 72, xEnd: 208, yBase: 126, yCurve: -5 }, // back row
            { count: 8, xStart: 60, xEnd: 220, yBase: 138, yCurve: 2 },  // middle row
            { count: 7, xStart: 72, xEnd: 208, yBase: 150, yCurve: 7 }   // front row
        ];

        let idx = 0;
        rows.forEach((row) => {
            for (let i = 0; i < row.count; i++) {
                const t = row.count === 1 ? 0.5 : i / (row.count - 1);
                const x = row.xStart + t * (row.xEnd - row.xStart);
                const arch = Math.sin(t * Math.PI);
                const y = row.yBase + arch * row.yCurve;
                const color = candleColors[idx % candleColors.length];
                const delay = (-((idx * 0.23) % 1.1)).toFixed(2);
                const dur = (0.78 + (idx % 4) * 0.08).toFixed(2);

                const g = document.createElementNS(SVG_NS, "g");
                g.setAttribute("class", "candle-group is-lit");
                g.setAttribute("data-candle", String(idx + 1));
                g.setAttribute("data-x", x.toFixed(1));
                g.setAttribute("data-y", (y - 38).toFixed(1)); // flame center for nearest-hit lookup
                g.setAttribute("transform", `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);
                g.innerHTML = `
                    <rect x="-11" y="-58" width="22" height="60" fill="transparent" class="candle-hit"/>
                    <rect x="-3.5" y="-30" width="7" height="30" rx="3" fill="${color}" stroke="#4a2036" stroke-width="2"/>
                    <path d="M -2.5 -23 L 2.5 -19 M -2.5 -14 L 2.5 -10 M -2.5 -5 L 2.5 -1.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
                    <path d="M 0 -30 L 0 -35" stroke="#4a2036" stroke-width="2" stroke-linecap="round"/>
                    <circle class="ember" cx="0" cy="-35" r="2" fill="#ff595e"/>
                    <g class="smoke-group">
                        <path class="smoke-wisp wisp-1" d="M 0 -37 C -5 -45, 5 -53, -1 -63" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
                        <path class="smoke-wisp wisp-2" d="M 1 -38 C 6 -47, -4 -55, 2 -65" fill="none" stroke="#f0dfe8" stroke-width="1.8" stroke-linecap="round"/>
                    </g>
                    <g class="flame-group" transform="translate(0, -35)">
                        <circle class="flame-halo" cx="0" cy="-8" r="12" fill="url(#flameGlow)"/>
                        <g class="flame-flicker" style="animation-delay:${delay}s;animation-duration:${dur}s">
                            <path d="M 0 0 C -5.5 -2, -6 -9.5, 0 -17 C 6 -9.5, 5.5 -2, 0 0 Z"
                                  fill="url(#flameOuter)" stroke="#4a2036" stroke-width="1.6" stroke-linejoin="round"/>
                            <path d="M 0 -2 C -2.5 -3.5, -2.5 -7.5, 0 -11.5 C 2.5 -7.5, 2.5 -3.5, 0 -2 Z"
                                  fill="url(#flameInner)"/>
                        </g>
                    </g>
                `;
                candlesLayer.appendChild(g);
                idx++;
            }
        });
    }

    const candles = Array.from(document.querySelectorAll(".candle-group"));

    if (cakeWrapper && candles.length > 0) {
        let audioCtx = null;
        let hasTransitionedToLetter = false;
        function getAudioContext() {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return null;
            if (!audioCtx) audioCtx = new AudioContextClass();
            if (audioCtx.state === "suspended") audioCtx.resume();
            return audioCtx;
        }

        function playBlowSound() {
            const ctx = getAudioContext();
            if (!ctx) return;

            const duration = 0.35;
            const bufferSize = Math.floor(ctx.sampleRate * duration);
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            const noise = ctx.createBufferSource();
            noise.buffer = buffer;

            const filter = ctx.createBiquadFilter();
            filter.type = "bandpass";
            filter.frequency.setValueAtTime(900, ctx.currentTime);
            filter.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + duration);
            filter.Q.value = 1.4;

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.01, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            noise.start();
            noise.stop(ctx.currentTime + duration);
        }

        function playWishChime() {
            const ctx = getAudioContext();
            if (!ctx) return;

            // Warm acoustic wind-chime / harp swell (soft sine waves with gentle sustain)
            const master = ctx.createGain();
            master.gain.value = 0.7;

            const filter = ctx.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.value = 2400;

            filter.connect(master);
            master.connect(ctx.destination);

            // Dreamy Fmaj9 chord (F4, C5, E5, G5, A5)
            const notes = [349.23, 523.25, 659.25, 783.99, 880.0];
            notes.forEach((freq, idx) => {
                const start = ctx.currentTime + idx * 0.14;
                const duration = 1.6 - idx * 0.1;

                const osc = ctx.createOscillator();
                const overtone = ctx.createOscillator();
                const gain = ctx.createGain();
                const overtoneGain = ctx.createGain();

                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, start);

                overtone.type = "sine";
                overtone.frequency.setValueAtTime(freq * 2, start);

                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(0.085, start + 0.045);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

                overtoneGain.gain.setValueAtTime(0.0001, start);
                overtoneGain.gain.linearRampToValueAtTime(0.015, start + 0.03);
                overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.5);

                osc.connect(gain);
                overtone.connect(overtoneGain);
                gain.connect(filter);
                overtoneGain.connect(filter);

                osc.start(start);
                overtone.start(start);
                osc.stop(start + duration + 0.05);
                overtone.stop(start + duration + 0.05);
            });
        }

        function triggerWindGust() {
            if (!windGust) return;
            windGust.classList.remove("is-blowing");
            void windGust.getBoundingClientRect();
            windGust.classList.add("is-blowing");
        }

        function extinguishCandle(candle) {
            if (!candle.classList.contains("is-lit")) return false;
            candle.classList.remove("is-lit", "just-blown");
            void candle.getBoundingClientRect();
            candle.classList.add("is-blown", "just-blown");
            return true;
        }

        function updateStatus() {
            const litCount = candles.filter((c) => c.classList.contains("is-lit")).length;
            const blownCount = candles.length - litCount;

            if (counterReel) {
                counterReel.style.transform = `translateY(-${blownCount * COUNTER_STEP_PX}px)`;
            }
            if (candleCounter) {
                candleCounter.setAttribute("aria-label", `${blownCount} of ${candles.length} candles blown`);
                candleCounter.classList.remove("is-bumped");
                void candleCounter.offsetWidth;
                candleCounter.classList.add("is-bumped");
                setTimeout(() => candleCounter.classList.remove("is-bumped"), 180);
            }

            // Smoothly dim the warm glow on the cake frosting as each candle goes out
            if (ambientGlow) {
                ambientGlow.style.opacity = String(litCount / candles.length);
            }

            if (litCount === 0 && !hasTransitionedToLetter) {
                hasTransitionedToLetter = true;
                cakeWrapper.classList.add("all-blown", "celebrate");
                playWishChime();
                launchConfetti();
                setTimeout(() => cakeWrapper.classList.remove("celebrate"), 600);

                // Let the smoke & confetti play briefly, then reveal the red birthday envelope
                if (cakePage && letterPage) {
                    setTimeout(() => {
                        cakePage.classList.add("is-leaving");
                        setTimeout(() => {
                            cakePage.classList.add("is-hidden");
                            letterPage.classList.remove("is-hidden");
                        }, 520);
                    }, 1450);
                }
            }
        }

        function blowCandle(targetCandle) {
            if (!extinguishCandle(targetCandle)) return;
            if (candleReminder) candleReminder.classList.add("is-hidden");
            playBlowSound();
            triggerWindGust();
            updateStatus();
        }

        // Instant, zero-miss one-by-one blowing via pointerdown + nearest lit candle fallback
        cakeWrapper.addEventListener("pointerdown", (event) => {
            const directCandle = event.target.closest(".candle-group.is-lit");
            if (directCandle) {
                event.stopPropagation();
                blowCandle(directCandle);
                return;
            }

            // If tap landed just slightly beside a flame, blow the nearest lit candle within 38 SVG units
            if (!cakeSvg) return;
            const rect = cakeSvg.getBoundingClientRect();
            const svgX = ((event.clientX - rect.left) / rect.width) * 280;
            const svgY = ((event.clientY - rect.top) / rect.height) * 265;

            let nearest = null;
            let bestDist = 38;
            for (const c of candles) {
                if (!c.classList.contains("is-lit")) continue;
                const cx = parseFloat(c.dataset.x || "0");
                const cy = parseFloat(c.dataset.y || "0");
                const dist = Math.hypot(svgX - cx, svgY - cy);
                if (dist < bestDist) {
                    bestDist = dist;
                    nearest = c;
                }
            }
            if (nearest) {
                event.stopPropagation();
                blowCandle(nearest);
            }
        });

        // Keyboard fallback blows out one lit candle per press
        cakeWrapper.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                const nextLit = candles.find((c) => c.classList.contains("is-lit"));
                if (nextLit) blowCandle(nextLit);
            }
        });

        // --- Fourth Page: Tap Red Envelope / Peeking Paper to Pull Out Full Paper on the Same Page ---
        const birthdayEnvelope = document.getElementById("birthdayEnvelope");
        const messageModal = document.getElementById("messageModal");
        const letterBody = document.getElementById("letterBody");
        const btnCloseMessage = document.getElementById("btnCloseMessage");
        const diannePhoto = document.getElementById("diannePhoto");

        // Rotating photos of Dianne in the circular portrait (each with custom face-centered framing)
        const diannePhotos = [
            { src: "image/Dianne/0e2e9fe8-596c-4c12-a9e5-0db0caa458e1.jpg", pos: "50% -30%" },
            { src: "image/Dianne/0e3f4129-3313-4ba2-bc2f-6bc5ca4aa6b3.jpg", pos: "120% 100%" },
            { src: "image/Dianne/32b0518b-55e5-43d8-b077-0d64d59b5dca.jpg", pos: "100% -10%" },
            { src: "image/Dianne/5a24c186-3771-4a65-b3bc-b13cedd766b5.jpg", pos: "50% 20%" },
            { src: "image/Dianne/6681700a-26f2-45e6-a4ce-a8fea3b8f6d2.jpg", pos: "100% -30%" },
            { src: "image/Dianne/a40c3f3d-dcdf-43dd-8160-5db89d12d8ce.jpg", pos: "72% 28%" },
            { src: "image/Dianne/a5675433-a5d0-40e5-aff4-0c685447bbb6.jpg", pos: "52% 28%" },
            { src: "image/Dianne/a908ff35-d099-4500-b62c-23467d423b63.jpg", pos: "54% 38%" }
        ];
        let photoIndex = 0;
        let photoInterval = null;

        // Set the first photo immediately in JS so real browsers load it early,
        // while keeping it hidden from link-preview scrapers that only read HTML.
        if (diannePhoto && diannePhotos.length > 0) {
            diannePhoto.src = diannePhotos[0].src;
            diannePhoto.style.objectPosition = diannePhotos[0].pos;
        }

        function preloadPhoto(idx) {
            const img = new Image();
            img.src = diannePhotos[idx % diannePhotos.length].src;
        }

        function startPhotoSlideshow() {
            if (!diannePhoto || diannePhotos.length <= 1 || photoInterval) return;
            diannePhoto.src = diannePhotos[photoIndex].src;
            diannePhoto.style.objectPosition = diannePhotos[photoIndex].pos;
            preloadPhoto(photoIndex + 1);
            photoInterval = setInterval(() => {
                const nextIdx = (photoIndex + 1) % diannePhotos.length;
                const nextItem = diannePhotos[nextIdx];
                const loader = new Image();
                loader.onload = () => {
                    diannePhoto.classList.add("is-fading");
                    setTimeout(() => {
                        photoIndex = nextIdx;
                        diannePhoto.src = nextItem.src;
                        diannePhoto.style.objectPosition = nextItem.pos;
                        diannePhoto.classList.remove("is-fading");
                        preloadPhoto(photoIndex + 1);
                    }, 520);
                };
                loader.src = nextItem.src;
            }, 4000);
        }

        function stopPhotoSlideshow() {
            if (photoInterval) {
                clearInterval(photoInterval);
                photoInterval = null;
            }
        }

        if (birthdayEnvelope && messageModal) {
            let pullTimer = null;

            const openMessageModal = () => {
                if (messageModal.classList.contains("is-visible")) return;
                birthdayEnvelope.setAttribute("aria-expanded", "true");
                birthdayEnvelope.classList.add("is-pulling");

                if (pullTimer) clearTimeout(pullTimer);
                pullTimer = setTimeout(() => {
                    if (letterPage) letterPage.classList.add("is-letter-open");
                    messageModal.classList.remove("is-hidden");
                    if (letterBody) letterBody.scrollTop = 0;
                    void messageModal.offsetWidth;
                    messageModal.classList.add("is-visible");
                    startPhotoSlideshow();
                }, 180);
            };

            const closeMessageModal = () => {
                if (pullTimer) clearTimeout(pullTimer);
                stopPhotoSlideshow();
                birthdayEnvelope.setAttribute("aria-expanded", "false");
                messageModal.classList.remove("is-visible");
                if (letterPage) letterPage.classList.remove("is-letter-open");
                setTimeout(() => {
                    messageModal.classList.add("is-hidden");
                    birthdayEnvelope.classList.remove("is-pulling");
                }, 420);
            };

            birthdayEnvelope.addEventListener("click", openMessageModal);
            birthdayEnvelope.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openMessageModal();
                }
            });

            if (btnCloseMessage) {
                btnCloseMessage.addEventListener("click", closeMessageModal);
            }
        }

        // Confetti burst
        const confettiColors = ["#ff6fa5", "#ff4d79", "#ffe66d", "#9bf6ff", "#ffb3d1", "#ffffff"];
        let particles = [];
        let rafId = null;

        function launchConfetti() {
            if (!confettiCanvas) return;
            const ctx = confettiCanvas.getContext("2d");
            const dpr = window.devicePixelRatio || 1;
            confettiCanvas.width = window.innerWidth * dpr;
            confettiCanvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const rect = cakeWrapper.getBoundingClientRect();
            const originX = rect.left + rect.width / 2;
            const originY = rect.top + rect.height * 0.35;

            for (let i = 0; i < 65; i++) {
                const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
                const speed = 4 + Math.random() * 7;
                particles.push({
                    x: originX + (Math.random() - 0.5) * 40,
                    y: originY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 2,
                    size: 5 + Math.random() * 6,
                    color: confettiColors[i % confettiColors.length],
                    rotation: Math.random() * Math.PI * 2,
                    vRot: (Math.random() - 0.5) * 0.25,
                    life: 1
                });
            }

            if (!rafId) animateConfetti(ctx);
        }

        function animateConfetti(ctx) {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            particles = particles.filter((p) => p.life > 0 && p.y < window.innerHeight + 30);

            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.22;
                p.vx *= 0.99;
                p.rotation += p.vRot;
                p.life -= 0.012;

                ctx.save();
                ctx.globalAlpha = Math.max(0, p.life);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotation);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
                ctx.restore();
            }

            if (particles.length > 0) {
                rafId = requestAnimationFrame(() => animateConfetti(ctx));
            } else {
                ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
                rafId = null;
            }
        }
    }

    // --- Floating Pink & Red Background Elements ---
    const container = document.getElementById("floatingBg");
    if (!container) return;

    const palette = [
        "#ff4d79", // vivid rose red
        "#e63963", // romantic crimson pink
        "#ff6fa5", // bright blossom pink
        "#ff8cb8", // soft candy pink
        "#ff3b6b", // punchy berry red
        "#ffffff"  // luminous white sparkle
    ];

    const shapes = [
        { type: "char", value: "♥", weight: 45 },
        { type: "char", value: "♡", weight: 18 },
        { type: "char", value: "✦", weight: 17 },
        { type: "petal", value: "", weight: 20 }
    ];

    function pickShape() {
        const total = shapes.reduce((sum, s) => sum + s.weight, 0);
        let r = Math.random() * total;
        for (const s of shapes) {
            r -= s.weight;
            if (r <= 0) return s;
        }
        return shapes[0];
    }

    const COUNT = window.innerWidth < 600 ? 10 : 18;

    for (let i = 0; i < COUNT; i++) {
        const shape = pickShape();
        const el = document.createElement("span");
        el.className = "float-item";

        const color = shape.value === "✦" && Math.random() < 0.45
            ? "#ffffff"
            : palette[Math.floor(Math.random() * (palette.length - 1))];

        const left = Math.random() * 100;
        const duration = 7.5 + Math.random() * 8;
        const delay = -(Math.random() * duration); // pre-populate screen immediately
        const sway = (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 34);
        const maxOpacity = 0.45 + Math.random() * 0.45;
        const rotStart = -25 + Math.random() * 50;
        const rotMid = rotStart + (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 25);
        const rotEnd = rotMid + (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 25);

        el.style.left = `${left}%`;
        el.style.setProperty("--duration", `${duration.toFixed(2)}s`);
        el.style.setProperty("--delay", `${delay.toFixed(2)}s`);
        el.style.setProperty("--sway", `${sway.toFixed(1)}px`);
        el.style.setProperty("--max-opacity", maxOpacity.toFixed(2));
        el.style.setProperty("--rot-start", `${rotStart.toFixed(0)}deg`);
        el.style.setProperty("--rot-mid", `${rotMid.toFixed(0)}deg`);
        el.style.setProperty("--rot-end", `${rotEnd.toFixed(0)}deg`);

        if (shape.type === "petal") {
            const size = 10 + Math.random() * 10;
            el.classList.add("is-petal");
            el.style.width = `${size.toFixed(0)}px`;
            el.style.height = `${(size * 0.75).toFixed(0)}px`;
            el.style.background = color;
        } else {
            const fontSize = 13 + Math.random() * 19;
            el.textContent = shape.value;
            el.style.fontSize = `${fontSize.toFixed(0)}px`;
            el.style.color = color;
        }

        container.appendChild(el);
    }

    // Spawn a tiny burst of pink/red hearts on background tap/click
    document.addEventListener("pointerdown", (event) => {
        if (event.target.closest("button, a")) return;
        const burstCount = 4;
        for (let i = 0; i < burstCount; i++) {
            const heart = document.createElement("span");
            heart.className = "pop-heart";
            heart.textContent = i % 2 === 0 ? "♥" : "✦";
            heart.style.left = `${event.clientX}px`;
            heart.style.top = `${event.clientY}px`;
            heart.style.fontSize = `${12 + Math.random() * 10}px`;
            heart.style.color = palette[Math.floor(Math.random() * 5)];
            heart.style.setProperty("--dx", `${(Math.random() - 0.5) * 65}px`);
            heart.style.setProperty("--dy", `${35 + Math.random() * 45}px`);
            heart.style.setProperty("--rot", `${(Math.random() - 0.5) * 50}deg`);
            document.body.appendChild(heart);
            setTimeout(() => heart.remove(), 950);
        }
    });

    // --- Quick Dev Shortcut: jump directly to any page via ?page=... or #... ---
    // Examples: ?page=reveal | ?page=card | ?page=cake | ?page=envelope | ?page=letter
    const params = new URLSearchParams(window.location.search);
    const devTarget = (params.get("page") || window.location.hash.replace("#", "")).toLowerCase();

    if (devTarget && devTarget !== "gate") {
        const allSections = [dateGate, revealPage, mainContent, cakePage, letterPage];
        const hideAll = () => allSections.forEach((s) => s && s.classList.add("is-hidden"));

        if (devTarget === "reveal" && revealPage) {
            hideAll();
            revealPage.classList.remove("is-hidden");
            void revealPage.offsetWidth;
            revealPage.classList.add("is-active");
        } else if (devTarget === "card" && mainContent) {
            hideAll();
            mainContent.classList.remove("is-hidden");
            void mainContent.offsetWidth;
            mainContent.classList.add("is-active");
        } else if (devTarget === "cake" && cakePage) {
            hideAll();
            cakePage.classList.remove("is-hidden");
        } else if ((devTarget === "envelope" || devTarget === "letter") && letterPage) {
            hideAll();
            letterPage.classList.remove("is-hidden");
            if (devTarget === "letter") {
                const envelopeEl = document.getElementById("birthdayEnvelope");
                if (envelopeEl) envelopeEl.click();
            }
        }
    }
})();
